begin;
-- Reuse the existing per-member flags. No conversation-wide preference changes.
create or replace function public.si_set_conversation_preference(target_conversation uuid,preference text,enabled boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare own public.ah_conversation_members%rowtype;
begin
 if auth.uid() is null or enabled is null or preference is null or preference not in ('pin','mute','archive')
 or not coalesce(public.si_dm_photo_member(target_conversation),false) then
  raise exception 'Conversation unavailable';
 end if;
 update public.ah_conversation_members
 set is_pinned=case when preference='pin' then enabled else is_pinned end,
 is_muted=case when preference='mute' then enabled else is_muted end,
 is_archived=case when preference='archive' then enabled else is_archived end
 where conversation_id=target_conversation and user_id=auth.uid() and member_status='accepted'
 returning * into own;
 if not found then raise exception 'Conversation unavailable'; end if;
 return jsonb_build_object('is_pinned',own.is_pinned,'is_muted',own.is_muted,'is_archived',own.is_archived);
end;
$$;

-- Preserve the existing inbox RPC's visibility and ordering. Include archived
-- accepted direct chats even if that RPC filters them out.
create or replace function public.si_get_inbox_rows()
returns jsonb language sql stable security definer set search_path='' as $$
 with current_rows as (
  select q.id,q.last_message_at,
   to_jsonb(q)||jsonb_build_object('is_pinned',coalesce(a.is_pinned,false),'is_muted',coalesce(a.is_muted,false),'is_archived',coalesce(a.is_archived,false)) as item
  from public.ah_get_conversations() q
  join public.ah_conversation_members a on a.conversation_id=q.id and a.user_id=auth.uid()
 ), archived_rows as (
  select a.conversation_id as id,coalesce(last_msg.created_at,c.updated_at) as last_message_at,
   jsonb_build_object('id',a.conversation_id,'display_name',coalesce(p.display_name,'member'),
   'username',p.username,'member_status',a.member_status,'recipient_status',b.member_status,
   'is_pinned',coalesce(a.is_pinned,false),'is_muted',coalesce(a.is_muted,false),'is_archived',true,
   'last_message',coalesce(last_msg.body,''),'last_message_at',coalesce(last_msg.created_at,c.updated_at),
   'unread_count',(select count(*) from public.ah_messages m where m.conversation_id=a.conversation_id
     and m.sender_id<>auth.uid() and m.deleted_at is null and (a.last_read_at is null or m.created_at>a.last_read_at))) as item
  from public.ah_conversation_members a
  join public.ah_conversations c on c.id=a.conversation_id
  join public.ah_conversation_members b on b.conversation_id=a.conversation_id and b.user_id<>a.user_id
  join public.profiles p on p.id=b.user_id
  left join lateral (select m.body,m.created_at from public.ah_messages m
   where m.conversation_id=a.conversation_id and m.deleted_at is null
   order by m.created_at desc,m.id desc limit 1) last_msg on true
  where a.user_id=auth.uid() and a.is_archived and public.si_dm_photo_member(a.conversation_id)
  and not exists(select 1 from current_rows q where q.id=a.conversation_id)
 ), combined as (
  select * from current_rows union all select * from archived_rows
 )
 select coalesce(jsonb_agg(item order by last_message_at desc nulls last,id),'[]'::jsonb) from combined;
$$;

revoke all on function public.si_set_conversation_preference(uuid,text,boolean),public.si_get_inbox_rows() from public,anon;
grant execute on function public.si_set_conversation_preference(uuid,text,boolean),public.si_get_inbox_rows() to authenticated;
commit;
