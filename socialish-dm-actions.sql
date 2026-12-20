begin;

create table if not exists public.si_dm_replies (
 message_id uuid primary key references public.ah_messages(id) on delete cascade,
 reply_to uuid references public.ah_messages(id) on delete set null,
 request_id uuid not null unique
);
create table if not exists public.si_dm_reactions (
 message_id uuid not null references public.ah_messages(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 emoji text not null check(emoji in ('❤️','😂','😮','😢','🔥','👍')),
 primary key(message_id,user_id)
);
alter table public.si_dm_replies enable row level security;
alter table public.si_dm_reactions enable row level security;
revoke all on public.si_dm_replies,public.si_dm_reactions from public,anon,authenticated;

create or replace function public.si_send_dm_reply(target_conversation uuid,reply_message uuid,message_text text,request_key uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare new_id uuid; me uuid:=auth.uid();
begin
 if me is null or not coalesce(public.si_dm_photo_member(target_conversation),false) or request_key is null then raise exception 'Conversation unavailable'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(me::text,1));
 select r.message_id into new_id from public.si_dm_replies r join public.ah_messages m on m.id=r.message_id
 where r.request_id=request_key and m.sender_id=me and m.conversation_id=target_conversation;
 if found then return new_id; end if;
 if not exists(select 1 from public.ah_messages m where m.id=reply_message and m.conversation_id=target_conversation and m.deleted_at is null
 and not exists(select 1 from public.si_dm_taps t where t.message_id=m.id)) then raise exception 'Message unavailable'; end if;
 new_id:=public.ah_send_message(target_conversation,message_text);
 insert into public.si_dm_replies(message_id,reply_to,request_id) values(new_id,reply_message,request_key);
 return new_id;
end;
$$;

create or replace function public.si_dm_message_action(target_conversation uuid,target_message uuid,action_name text,action_value text default null)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); own public.ah_messages%rowtype; new_body text;
begin
 if me is null or not coalesce(public.si_dm_photo_member(target_conversation),false) then raise exception 'Conversation unavailable'; end if;
 select * into own from public.ah_messages m where m.id=target_message and m.conversation_id=target_conversation and m.deleted_at is null for update;
 if not found or exists(select 1 from public.si_dm_taps t where t.message_id=target_message) then raise exception 'Message unavailable'; end if;
 if action_name in ('react','unreact') then
  if action_value is null or action_value not in ('❤️','😂','😮','😢','🔥','👍') then raise exception 'Invalid reaction'; end if;
  if action_name='unreact' then
   delete from public.si_dm_reactions where message_id=target_message and user_id=me and emoji=action_value;
  else
   insert into public.si_dm_reactions(message_id,user_id,emoji) values(target_message,me,action_value)
   on conflict(message_id,user_id) do update set emoji=excluded.emoji;
  end if;
 elsif action_name='edit' then
  if own.sender_id<>me or own.message_type::text<>'text'
   or exists(select 1 from public.si_dm_photos where message_id=target_message)
   or exists(select 1 from public.si_dm_voice where message_id=target_message)
   or exists(select 1 from public.si_dm_music where message_id=target_message) then raise exception 'Only your text messages can be edited'; end if;
  new_body:=btrim(coalesce(action_value,''));
  if char_length(new_body) not between 1 and 5000 then raise exception 'Enter a valid message'; end if;
  update public.ah_messages set body=new_body,edited_at=now() where id=target_message and body is distinct from new_body;
 elsif action_name='delete' then
  if own.sender_id<>me then raise exception 'Only your messages can be deleted'; end if;
  -- Soft delete: the chat and fresh media-access requests no longer expose the message.
  update public.ah_messages set deleted_at=now(),body='message deleted.' where id=target_message;
  delete from public.si_dm_reactions where message_id=target_message;
 else raise exception 'Unknown action';
 end if;
end;
$$;

create or replace function public.si_get_dm_messages(target_conversation uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(m) || jsonb_build_object(
 'photo_path',p.object_path,'photo_caption',p.caption,
 'voice_path',v.object_path,'voice_duration_ms',v.duration_ms,
 'music_track',case when s.message_id is not null then jsonb_build_object(
 'album_id',s.album_id,'track_id',s.track_id,'album_slug',s.album_slug,'title',s.title,'artist',s.artist) else null end,
 'is_tap',t.message_id is not null,
 'reply',case when r.message_id is not null then jsonb_build_object(
 'id',r.reply_to,
 'name',case when parent.id is null then null else coalesce(pr.display_name,'member') end,
 'body',case when parent.id is null then 'message unavailable.' when pp.message_id is not null then 'photo.' when pv.message_id is not null then 'voice message.' when pm.message_id is not null then 'vibing. · '||pm.title else left(parent.body,180) end
 ) else null end,
 'reactions',coalesce(reactions.items,'[]'::jsonb)
 ) order by m.created_at,m.id),'[]'::jsonb)
 from public.ah_get_messages(target_conversation) m
 join public.ah_messages raw on raw.id=m.id and raw.deleted_at is null
 left join public.si_dm_photos p on p.message_id=m.id and public.si_dm_photo_member(target_conversation)
 left join public.si_dm_voice v on v.message_id=m.id and public.si_dm_photo_member(target_conversation)
 left join public.si_dm_music s on s.message_id=m.id and public.si_dm_photo_member(target_conversation)
 left join public.si_dm_taps t on t.message_id=m.id and public.si_dm_photo_member(target_conversation)
 left join public.si_dm_replies r on r.message_id=m.id and public.si_dm_photo_member(target_conversation)
 left join public.ah_messages parent on parent.id=r.reply_to and parent.conversation_id=target_conversation and parent.deleted_at is null
 left join public.profiles pr on pr.id=parent.sender_id
 left join public.si_dm_photos pp on pp.message_id=parent.id
 left join public.si_dm_voice pv on pv.message_id=parent.id
 left join public.si_dm_music pm on pm.message_id=parent.id
 left join lateral (
  select jsonb_agg(jsonb_build_object('emoji',x.emoji,'count',x.n,'mine',x.mine) order by x.emoji) items
  from (select a.emoji,count(*) n,bool_or(a.user_id=auth.uid()) mine from public.si_dm_reactions a
   where a.message_id=m.id and public.si_dm_photo_member(target_conversation) group by a.emoji) x
 ) reactions on true;
$$;

revoke all on function public.si_send_dm_reply(uuid,uuid,text,uuid),public.si_dm_message_action(uuid,uuid,text,text),public.si_get_dm_messages(uuid) from public,anon;
grant execute on function public.si_send_dm_reply(uuid,uuid,text,uuid),public.si_dm_message_action(uuid,uuid,text,text),public.si_get_dm_messages(uuid) to authenticated;
commit;
