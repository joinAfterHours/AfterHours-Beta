begin;

create table if not exists public.si_dm_photos (
  message_id uuid primary key references public.ah_messages(id) on delete cascade,
  object_path text not null unique,
  caption text not null default '' check (char_length(caption) <= 500)
);
alter table public.si_dm_photos enable row level security;
revoke all on public.si_dm_photos from public, anon, authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('si-dm-photos','si-dm-photos',false,5242880,array['image/jpeg'])
on conflict (id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/jpeg'];

-- Use the same direct membership / block model as ah_get_messages,
-- but allow photos only after both people have accepted the conversation.
create or replace function public.si_dm_photo_member(target uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.ah_conversations c
    join public.ah_conversation_members a on a.conversation_id=c.id
    join public.ah_conversation_members b on b.conversation_id=c.id and b.user_id<>a.user_id
    where c.id=target and c.conversation_type='direct'
      and a.user_id=auth.uid() and a.member_status='accepted' and b.member_status='accepted'
      and not exists (
        select 1 from public.member_blocks x where
        (x.blocker_id=a.user_id and x.blocked_id=b.user_id) or
        (x.blocker_id=b.user_id and x.blocked_id=a.user_id)
      )
  );
$$;

create or replace function public.si_dm_photo_upload_allowed(object_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or object_name is null or
     object_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]jpg$' then
    return false;
  end if;
  return split_part(object_name,'/',1)=auth.uid()::text
    and public.si_dm_photo_member(split_part(object_name,'/',2)::uuid);
end;
$$;

create or replace function public.si_dm_photo_read_allowed(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    exists (
      select 1 from public.si_dm_photos p join public.ah_messages m on m.id=p.message_id
      where p.object_path=object_name and m.deleted_at is null
        and public.si_dm_photo_member(m.conversation_id)
    )
    or (public.si_dm_photo_upload_allowed(object_name)
       and not exists(select 1 from public.si_dm_photos p where p.object_path=object_name))
  );
$$;

create or replace function public.si_dm_photo_delete_allowed(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and public.si_dm_photo_upload_allowed(object_name)
    and not exists(select 1 from public.si_dm_photos p where p.object_path=object_name);
$$;

drop policy if exists si_dm_photo_upload on storage.objects;
create policy si_dm_photo_upload on storage.objects for insert to authenticated
with check (bucket_id='si-dm-photos' and public.si_dm_photo_upload_allowed(name));
drop policy if exists si_dm_photo_read on storage.objects;
create policy si_dm_photo_read on storage.objects for select to authenticated
using (bucket_id='si-dm-photos' and public.si_dm_photo_read_allowed(name));
drop policy if exists si_dm_photo_cleanup on storage.objects;
create policy si_dm_photo_cleanup on storage.objects for delete to authenticated
using (bucket_id='si-dm-photos' and public.si_dm_photo_delete_allowed(name));

-- Restrictive guards also protect this bucket if a broader old storage policy exists.
drop policy if exists si_dm_photo_guard_read on storage.objects;
create policy si_dm_photo_guard_read on storage.objects as restrictive for select to authenticated
using (bucket_id <> 'si-dm-photos' or public.si_dm_photo_read_allowed(name));
drop policy if exists si_dm_photo_guard_insert on storage.objects;
create policy si_dm_photo_guard_insert on storage.objects as restrictive for insert to authenticated
with check (bucket_id <> 'si-dm-photos' or public.si_dm_photo_upload_allowed(name));
drop policy if exists si_dm_photo_guard_delete on storage.objects;
create policy si_dm_photo_guard_delete on storage.objects as restrictive for delete to authenticated
using (bucket_id <> 'si-dm-photos' or public.si_dm_photo_delete_allowed(name));
drop policy if exists si_dm_photo_guard_update on storage.objects;
create policy si_dm_photo_guard_update on storage.objects as restrictive for update to authenticated
using (bucket_id <> 'si-dm-photos') with check (bucket_id <> 'si-dm-photos');
drop policy if exists si_dm_photo_guard_anon on storage.objects;
create policy si_dm_photo_guard_anon on storage.objects as restrictive for all to anon
using (bucket_id <> 'si-dm-photos') with check (bucket_id <> 'si-dm-photos');

-- Reuse the existing send RPC, including its message privacy rules and rate limit.
-- A text fallback in the inbox is deliberate so old clients see "photo.".
create or replace function public.si_send_dm_photo(target_conversation uuid, photo_path text, photo_caption text default '')
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid; clean_caption text := btrim(coalesce(photo_caption,''));
begin
  if not public.si_dm_photo_upload_allowed(photo_path)
    or split_part(photo_path,'/',2) is distinct from target_conversation::text
    or char_length(clean_caption)>500 then
    raise exception 'Photo unavailable.';
  end if;
  if not exists(select 1 from storage.objects o where o.bucket_id='si-dm-photos' and o.name=photo_path) then
    raise exception 'Photo upload not found.';
  end if;
  -- Idempotent retry for a photo already sent from this path.
  select p.message_id into new_id from public.si_dm_photos p join public.ah_messages m on m.id=p.message_id
  where p.object_path=photo_path and m.sender_id=auth.uid() and m.conversation_id=target_conversation;
  if found then return new_id; end if;
  new_id := public.ah_send_message(target_conversation,'photo.');
  insert into public.si_dm_photos(message_id,object_path,caption) values(new_id,photo_path,clean_caption);
  return new_id;
end;
$$;

-- Return the original rows in their existing order, with optional photo metadata.
-- A blocked or unauthorized member cannot bypass ah_get_messages.
create or replace function public.si_get_dm_messages(target_conversation uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(m) || jsonb_build_object(
    'photo_path', p.object_path, 'photo_caption',p.caption
  ) order by m.created_at,m.id),'[]'::jsonb)
  from public.ah_get_messages(target_conversation) m
  left join public.si_dm_photos p on p.message_id=m.id
    and public.si_dm_photo_member(target_conversation);
$$;

revoke all on function public.si_dm_photo_member(uuid) from public, anon;
revoke all on function public.si_dm_photo_upload_allowed(text) from public, anon;
revoke all on function public.si_dm_photo_read_allowed(text) from public, anon;
revoke all on function public.si_dm_photo_delete_allowed(text) from public, anon;
revoke all on function public.si_send_dm_photo(uuid,text,text) from public, anon;
revoke all on function public.si_get_dm_messages(uuid) from public, anon;
grant execute on function public.si_dm_photo_upload_allowed(text), public.si_dm_photo_read_allowed(text), public.si_dm_photo_delete_allowed(text), public.si_send_dm_photo(uuid,text,text), public.si_get_dm_messages(uuid) to authenticated;
commit;
