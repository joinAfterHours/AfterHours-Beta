begin;

-- Only the conversation participant's own sharing choices and ephemeral state.
create table if not exists public.si_dm_privacy (
 user_id uuid primary key references auth.users(id) on delete cascade,
 share_typing boolean not null default true,
 share_read_receipts boolean not null default true
);
create table if not exists public.si_dm_activity (
 conversation_id uuid not null references public.ah_conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 typing_until timestamptz,
 seen_message_id uuid,
 seen_created_at timestamptz,
 primary key(conversation_id,user_id)
);
alter table public.si_dm_privacy enable row level security;
alter table public.si_dm_activity enable row level security;
revoke all on public.si_dm_privacy,public.si_dm_activity from public,anon,authenticated;

create or replace function public.si_get_dm_privacy()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p public.si_dm_privacy%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into p from public.si_dm_privacy where user_id=auth.uid();
 return jsonb_build_object('share_typing',coalesce(p.share_typing,true),'share_read_receipts',coalesce(p.share_read_receipts,true));
end;
$$;

create or replace function public.si_set_dm_privacy(p_share_typing boolean default null,p_share_read_receipts boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare own public.si_dm_privacy%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text,2));
 insert into public.si_dm_privacy(user_id,share_typing,share_read_receipts)
 values(auth.uid(),coalesce(p_share_typing,true),coalesce(p_share_read_receipts,true))
 on conflict(user_id) do update set
 share_typing=coalesce(p_share_typing,si_dm_privacy.share_typing),
 share_read_receipts=coalesce(p_share_read_receipts,si_dm_privacy.share_read_receipts)
 returning * into own;
 if p_share_typing is false then
  update public.si_dm_activity set typing_until=null where user_id=auth.uid();
 end if;
 if p_share_read_receipts is false then
  update public.si_dm_activity set seen_message_id=null,seen_created_at=null where user_id=auth.uid();
 end if;
 return jsonb_build_object('share_typing',own.share_typing,'share_read_receipts',own.share_read_receipts);
end;
$$;

-- The client sends only an optional message UUID and typing boolean, never draft text.
-- This RPC only returns another member's activity for an accepted, unblocked direct conversation.
create or replace function public.si_dm_chat_activity(target_conversation uuid,viewed_message uuid default null,typing_active boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); peer uuid; own_pref public.si_dm_privacy%rowtype; peer_pref public.si_dm_privacy%rowtype;
 peer_activity public.si_dm_activity%rowtype;
 viewed_at timestamptz; latest_id uuid; latest_at timestamptz;
 peer_typing boolean:=false; seen_id uuid;
begin
 if me is null or not coalesce(public.si_dm_photo_member(target_conversation),false) then
  return jsonb_build_object('typing',false,'seen_message_id',null);
 end if;
 select user_id into peer from public.ah_conversation_members
 where conversation_id=target_conversation and user_id<>me and member_status='accepted';
 if peer is null then return jsonb_build_object('typing',false,'seen_message_id',null); end if;

 if viewed_message is not null or typing_active is not null then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(me::text,2));
  select * into own_pref from public.si_dm_privacy where user_id=me;
  if viewed_message is not null and coalesce(own_pref.share_read_receipts,true) then
   select m.created_at into viewed_at from public.ah_messages m
   where m.id=viewed_message and m.conversation_id=target_conversation and m.sender_id=peer and m.deleted_at is null
   and not exists(select 1 from public.si_dm_taps t where t.message_id=m.id);
  end if;
  if viewed_at is not null or typing_active is not null then
   insert into public.si_dm_activity(conversation_id,user_id) values(target_conversation,me)
   on conflict(conversation_id,user_id) do nothing;
  end if;
  if viewed_at is not null then
   update public.si_dm_activity set seen_message_id=viewed_message,seen_created_at=viewed_at
   where conversation_id=target_conversation and user_id=me
   and (seen_created_at is null or (seen_created_at,seen_message_id)<(viewed_at,viewed_message));
  end if;
  if typing_active is not null then
   update public.si_dm_activity set typing_until=case when typing_active and coalesce(own_pref.share_typing,true) then now()+interval '7 seconds' else null end
   where conversation_id=target_conversation and user_id=me
   and (not typing_active or not coalesce(own_pref.share_typing,true) or typing_until is null or typing_until<now()+interval '4 seconds');
  end if;
 end if;
 select * into peer_pref from public.si_dm_privacy where user_id=peer;
 select * into peer_activity from public.si_dm_activity where conversation_id=target_conversation and user_id=peer;
 peer_typing:=coalesce(peer_pref.share_typing,true) and coalesce(peer_activity.typing_until>now(),false);
 if coalesce(peer_pref.share_read_receipts,true) and peer_activity.seen_created_at is not null then
  select m.id,m.created_at into latest_id,latest_at from public.ah_messages m
  where m.conversation_id=target_conversation and m.sender_id=me and m.deleted_at is null
  and not exists(select 1 from public.si_dm_taps t where t.message_id=m.id)
  order by m.created_at desc,m.id desc limit 1;
  if latest_id is not null and (latest_at,latest_id)<=(peer_activity.seen_created_at,peer_activity.seen_message_id) then
   seen_id:=latest_id;
  end if;
 end if;
 return jsonb_build_object('typing',peer_typing,'seen_message_id',seen_id);
end;
$$;

revoke all on function public.si_get_dm_privacy(),public.si_set_dm_privacy(boolean,boolean),public.si_dm_chat_activity(uuid,uuid,boolean) from public,anon;
grant execute on function public.si_get_dm_privacy(),public.si_set_dm_privacy(boolean,boolean),public.si_dm_chat_activity(uuid,uuid,boolean) to authenticated;
commit;
