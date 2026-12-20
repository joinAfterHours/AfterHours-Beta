begin;
create table if not exists public.si_dm_voice (
  message_id uuid primary key references public.ah_messages(id) on delete cascade,
  object_path text not null unique,
  duration_ms integer not null check (duration_ms between 1 and 60000)
);
alter table public.si_dm_voice enable row level security;
revoke all on public.si_dm_voice from public, anon, authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('si-dm-voice','si-dm-voice',false,5242880,array['audio/mp4','audio/webm','audio/ogg'])
on conflict (id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['audio/mp4','audio/webm','audio/ogg'];

-- Reuse the private accepted-conversation membership and block check from photo messaging.
create or replace function public.si_dm_voice_upload_allowed(object_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or object_name is null or
     object_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](m4a|webm|ogg)$' then
    return false;
  end if;
  return split_part(object_name,'/',1)=auth.uid()::text
    and public.si_dm_photo_member(split_part(object_name,'/',2)::uuid);
end;
$$;

create or replace function public.si_dm_voice_read_allowed(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    exists (
      select 1 from public.si_dm_voice p join public.ah_messages m on m.id=p.message_id
      where p.object_path=object_name and m.deleted_at is null
        and public.si_dm_photo_member(m.conversation_id)
    )
    or (public.si_dm_voice_upload_allowed(object_name)
       and not exists(select 1 from public.si_dm_voice p where p.object_path=object_name))
  );
$$;
create or replace function public.si_dm_voice_delete_allowed(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and public.si_dm_voice_upload_allowed(object_name)
    and not exists(select 1 from public.si_dm_voice p where p.object_path=object_name);
$$;

drop policy if exists si_dm_voice_upload on storage.objects;
create policy si_dm_voice_upload on storage.objects for insert to authenticated
with check (bucket_id='si-dm-voice' and public.si_dm_voice_upload_allowed(name));
drop policy if exists si_dm_voice_read on storage.objects;
create policy si_dm_voice_read on storage.objects for select to authenticated
using (bucket_id='si-dm-voice' and public.si_dm_voice_read_allowed(name));
drop policy if exists si_dm_voice_cleanup on storage.objects;
create policy si_dm_voice_cleanup on storage.objects for delete to authenticated
using (bucket_id='si-dm-voice' and public.si_dm_voice_delete_allowed(name));

drop policy if exists si_dm_voice_guard_read on storage.objects;
create policy si_dm_voice_guard_read on storage.objects as restrictive for select to authenticated
using (bucket_id <> 'si-dm-voice' or public.si_dm_voice_read_allowed(name));
drop policy if exists si_dm_voice_guard_insert on storage.objects;
create policy si_dm_voice_guard_insert on storage.objects as restrictive for insert to authenticated
with check (bucket_id <> 'si-dm-voice' or public.si_dm_voice_upload_allowed(name));
drop policy if exists si_dm_voice_guard_delete on storage.objects;
create policy si_dm_voice_guard_delete on storage.objects as restrictive for delete to authenticated
using (bucket_id <> 'si-dm-voice' or public.si_dm_voice_delete_allowed(name));
drop policy if exists si_dm_voice_guard_update on storage.objects;
create policy si_dm_voice_guard_update on storage.objects as restrictive for update to authenticated
using (bucket_id <> 'si-dm-voice') with check (bucket_id <> 'si-dm-voice');
drop policy if exists si_dm_voice_guard_anon on storage.objects;
create policy si_dm_voice_guard_anon on storage.objects as restrictive for all to anon
using (bucket_id <> 'si-dm-voice') with check (bucket_id <> 'si-dm-voice');

create or replace function public.si_send_dm_voice(target_conversation uuid, voice_path text, voice_duration_ms integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if not public.si_dm_voice_upload_allowed(voice_path)
    or split_part(voice_path,'/',2) is distinct from target_conversation::text
    or voice_duration_ms is null or voice_duration_ms not between 1 and 60000 then
    raise exception 'Voice message unavailable.';
  end if;
  if not exists(select 1 from storage.objects o where o.bucket_id='si-dm-voice' and o.name=voice_path) then
    raise exception 'Voice upload not found.';
  end if;
  select p.message_id into new_id from public.si_dm_voice p join public.ah_messages m on m.id=p.message_id
  where p.object_path=voice_path and m.sender_id=auth.uid() and m.conversation_id=target_conversation;
  if found then return new_id; end if;
  new_id := public.ah_send_message(target_conversation,'voice message.');
  insert into public.si_dm_voice(message_id,object_path,duration_ms) values(new_id,voice_path,voice_duration_ms);
  return new_id;
end;
$$;

-- Preserve original text and photo responses; add voice metadata only for accepted conversations.
create or replace function public.si_get_dm_messages(target_conversation uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(m) || jsonb_build_object(
    'photo_path',p.object_path,'photo_caption',p.caption,
    'voice_path',v.object_path,'voice_duration_ms',v.duration_ms
  ) order by m.created_at,m.id),'[]'::jsonb)
  from public.ah_get_messages(target_conversation) m
  left join public.si_dm_photos p on p.message_id=m.id and public.si_dm_photo_member(target_conversation)
  left join public.si_dm_voice v on v.message_id=m.id and public.si_dm_photo_member(target_conversation);
$$;

revoke all on function public.si_dm_voice_upload_allowed(text) from public, anon;
revoke all on function public.si_dm_voice_read_allowed(text) from public, anon;
revoke all on function public.si_dm_voice_delete_allowed(text) from public, anon;
revoke all on function public.si_send_dm_voice(uuid,text,integer) from public, anon;
revoke all on function public.si_get_dm_messages(uuid) from public, anon;
grant execute on function public.si_dm_voice_upload_allowed(text), public.si_dm_voice_read_allowed(text), public.si_dm_voice_delete_allowed(text), public.si_send_dm_voice(uuid,text,integer), public.si_get_dm_messages(uuid) to authenticated;
commit;
