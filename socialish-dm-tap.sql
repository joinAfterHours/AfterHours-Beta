begin;

create table if not exists public.si_tap_settings (
 user_id uuid primary key references auth.users(id) on delete cascade,
 allow_taps boolean not null default true,
 tap_notifications boolean not null default true
);
create table if not exists public.si_dm_taps (
 message_id uuid primary key references public.ah_messages(id) on delete cascade,
 request_id uuid not null unique,
 conversation_id uuid not null references public.ah_conversations(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 notify boolean not null default true,
 read_at timestamptz
);
create index if not exists si_dm_taps_sender_time on public.si_dm_taps(sender_id,created_at desc);
create index if not exists si_dm_taps_recipient_time on public.si_dm_taps(recipient_id,created_at desc);
alter table public.si_tap_settings enable row level security;
alter table public.si_dm_taps enable row level security;
revoke all on public.si_tap_settings, public.si_dm_taps from public, anon, authenticated;

create or replace function public.si_get_tap_settings()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare own public.si_tap_settings%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into own from public.si_tap_settings where user_id=auth.uid();
 return jsonb_build_object('allow_taps',coalesce(own.allow_taps,true),'tap_notifications',coalesce(own.tap_notifications,true));
end;
$$;
create or replace function public.si_set_tap_settings(p_allow_taps boolean default null,p_tap_notifications boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 insert into public.si_tap_settings(user_id,allow_taps,tap_notifications)
 values(auth.uid(),coalesce(p_allow_taps,true),coalesce(p_tap_notifications,true))
 on conflict(user_id) do update set
 allow_taps=coalesce(p_allow_taps,si_tap_settings.allow_taps),
 tap_notifications=coalesce(p_tap_notifications,si_tap_settings.tap_notifications);
 return public.si_get_tap_settings();
end;
$$;

create or replace function public.si_send_dm_tap(target_conversation uuid,request_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); recipient uuid; muted boolean; prefs public.si_tap_settings%rowtype;
 new_id uuid; last_tap timestamptz; oldest timestamptz; tap_count bigint; should_notify boolean;
begin
 if me is null or request_key is null or not coalesce(public.si_dm_photo_member(target_conversation),false) then
  return jsonb_build_object('sent',false,'reason','unavailable');
 end if;
 select user_id,is_muted into recipient,muted from public.ah_conversation_members
 where conversation_id=target_conversation and user_id<>me and member_status='accepted';
 if recipient is null then return jsonb_build_object('sent',false,'reason','unavailable'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(me::text,1));
 select message_id into new_id from public.si_dm_taps
 where request_id=request_key and sender_id=me and conversation_id=target_conversation;
 if found then return jsonb_build_object('sent',true,'message_id',new_id,'retry_after',30); end if;
 select * into prefs from public.si_tap_settings where user_id=recipient;
 if prefs.allow_taps is false then return jsonb_build_object('sent',false,'reason','unavailable'); end if;
 select max(created_at) into last_tap from public.si_dm_taps
 where sender_id=me and recipient_id=recipient and created_at>now()-interval '30 seconds';
 if last_tap is not null then
  return jsonb_build_object('sent',false,'reason','cooldown','retry_after',greatest(1,ceil(extract(epoch from last_tap+interval '30 seconds'-now()))));
 end if;
 select count(*),min(created_at) into tap_count,oldest from public.si_dm_taps where sender_id=me and created_at>now()-interval '10 minutes';
 if tap_count>=10 then
  return jsonb_build_object('sent',false,'reason','cooldown','retry_after',greatest(1,ceil(extract(epoch from oldest+interval '10 minutes'-now()))));
 end if;
 should_notify:=coalesce(prefs.tap_notifications,true) and not coalesce(muted,false)
 and not exists(select 1 from public.si_member_presence where user_id=recipient and status='Do not disturb');
 -- Standard messaging permissions, blocking, accepted status and rate limits still apply.
 new_id:=public.ah_send_message(target_conversation,'tap.');
 insert into public.si_dm_taps(message_id,request_id,conversation_id,sender_id,recipient_id,notify)
 values(new_id,request_key,target_conversation,me,recipient,should_notify);
 return jsonb_build_object('sent',true,'message_id',new_id,'retry_after',30);
end;
$$;

create or replace function public.si_get_tap_notifications()
returns table(id uuid,event_type text,reference_id uuid,created_at timestamptz,is_read boolean,actor_name text)
language sql stable security definer set search_path='' as $$
 select t.message_id,'dm_tap'::text,t.conversation_id,t.created_at,t.read_at is not null,coalesce(p.display_name,'Someone')::text
 from public.si_dm_taps t
 join public.ah_messages m on m.id=t.message_id and m.deleted_at is null
 left join public.profiles p on p.id=t.sender_id
 where t.recipient_id=auth.uid() and t.notify and public.si_dm_photo_member(t.conversation_id)
 order by t.created_at desc limit 100;
$$;
create or replace function public.si_mark_tap_read(notification_id uuid)
returns void language sql security definer set search_path='' as $$
 update public.si_dm_taps set read_at=coalesce(read_at,now())
 where message_id=notification_id and recipient_id=auth.uid() and notify;
$$;
create or replace function public.si_mark_all_taps_read()
returns void language sql security definer set search_path='' as $$
 update public.si_dm_taps set read_at=now() where recipient_id=auth.uid() and notify and read_at is null;
$$;

create or replace function public.si_get_dm_messages(target_conversation uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(m) || jsonb_build_object(
 'photo_path',p.object_path,'photo_caption',p.caption,
 'voice_path',v.object_path,'voice_duration_ms',v.duration_ms,
 'music_track',case when s.message_id is not null then jsonb_build_object(
 'album_id',s.album_id,'track_id',s.track_id,'album_slug',s.album_slug,'title',s.title,'artist',s.artist) else null end,
 'is_tap',t.message_id is not null
 ) order by m.created_at,m.id),'[]'::jsonb)
 from public.ah_get_messages(target_conversation) m
 left join public.si_dm_photos p on p.message_id=m.id and public.si_dm_photo_member(target_conversation)
 left join public.si_dm_voice v on v.message_id=m.id and public.si_dm_photo_member(target_conversation)
 left join public.si_dm_music s on s.message_id=m.id and public.si_dm_photo_member(target_conversation)
 left join public.si_dm_taps t on t.message_id=m.id and public.si_dm_photo_member(target_conversation);
$$;

revoke all on function public.si_get_tap_settings(),public.si_set_tap_settings(boolean,boolean),public.si_send_dm_tap(uuid,uuid),public.si_get_tap_notifications(),public.si_mark_tap_read(uuid),public.si_mark_all_taps_read(),public.si_get_dm_messages(uuid) from public,anon;
grant execute on function public.si_get_tap_settings(),public.si_set_tap_settings(boolean,boolean),public.si_send_dm_tap(uuid,uuid),public.si_get_tap_notifications(),public.si_mark_tap_read(uuid),public.si_mark_all_taps_read(),public.si_get_dm_messages(uuid) to authenticated;
commit;
