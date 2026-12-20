begin;

create table if not exists public.si_dm_music (
  message_id uuid primary key references public.ah_messages(id) on delete cascade,
  request_id uuid not null unique,
  album_id text not null check (album_id ~ '^[0-9]{1,20}$'),
  track_id text not null check (track_id ~ '^[0-9]{1,20}$'),
  album_slug text not null default 'album' check (album_slug ~ '^[A-Za-z0-9%_~.-]{1,250}$' and album_slug not in ('.','..')),
  title text not null check (char_length(title) between 1 and 180),
  artist text not null check (char_length(artist) between 1 and 180)
);
alter table public.si_dm_music enable row level security;
revoke all on public.si_dm_music from public, anon, authenticated;

create or replace function public.si_send_dm_music(target_conversation uuid, request_key uuid, music_album_id text, music_track_id text, music_album_slug text, music_title text, music_artist text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if not public.si_dm_photo_member(target_conversation) then
    raise exception 'Conversation unavailable.';
  end if;
  if request_key is null or music_album_id is null or music_album_id !~ '^[0-9]{1,20}$'
    or music_track_id is null or music_track_id !~ '^[0-9]{1,20}$'
    or music_album_slug is null or music_album_slug !~ '^[A-Za-z0-9%_~.-]{1,250}$'
    or music_album_slug in ('.','..') or char_length(btrim(coalesce(music_title,''))) not between 1 and 180
    or char_length(btrim(coalesce(music_artist,''))) not between 1 and 180 then
    raise exception 'Invalid song.';
  end if;
  -- Existing send RPC enforces the recipient's privacy settings, rate limit and block rules.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text,1));
  select p.message_id into new_id from public.si_dm_music p join public.ah_messages m on m.id=p.message_id
    where p.request_id=request_key and m.sender_id=auth.uid() and m.conversation_id=target_conversation;
  if found then return new_id; end if;
  new_id := public.ah_send_message(target_conversation,'vibing. · ' || btrim(music_title));
  insert into public.si_dm_music(message_id,request_id,album_id,track_id,album_slug,title,artist)
    values(new_id,request_key,music_album_id,music_track_id,music_album_slug,btrim(music_title),btrim(music_artist));
  return new_id;
end;
$$;

-- Maintain text, photo and voice data; add optional music card metadata.
create or replace function public.si_get_dm_messages(target_conversation uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(m) || jsonb_build_object(
    'photo_path',p.object_path,'photo_caption',p.caption,
    'voice_path',v.object_path,'voice_duration_ms',v.duration_ms,
    'music_track',case when s.message_id is not null then jsonb_build_object(
      'album_id',s.album_id,'track_id',s.track_id,'album_slug',s.album_slug,'title',s.title,'artist',s.artist
    ) else null end
  ) order by m.created_at,m.id),'[]'::jsonb)
  from public.ah_get_messages(target_conversation) m
  left join public.si_dm_photos p on p.message_id=m.id and public.si_dm_photo_member(target_conversation)
  left join public.si_dm_voice v on v.message_id=m.id and public.si_dm_photo_member(target_conversation)
  left join public.si_dm_music s on s.message_id=m.id and public.si_dm_photo_member(target_conversation);
$$;
revoke all on function public.si_send_dm_music(uuid,uuid,text,text,text,text,text) from public, anon;
revoke all on function public.si_get_dm_messages(uuid) from public, anon;
grant execute on function public.si_send_dm_music(uuid,uuid,text,text,text,text,text), public.si_get_dm_messages(uuid) to authenticated;
commit;
