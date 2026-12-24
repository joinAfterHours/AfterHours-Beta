alter table public.ah_notifications drop constraint if exists ah_notifications_event_type_check;
alter table public.ah_notifications add constraint ah_notifications_event_type_check check (
 event_type in ('nf_question','nf_answer','nf_reaction','nf_comment','friend_request','friend_accepted',
 'wall_post','wall_reaction','wall_comment','wall_reply','dm_message','dm_request')
);

create or replace function si_internal.enqueue_message_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if new.sender_id is null or new.message_type in ('system','nudge') then
  return new;
 end if;
 insert into public.ah_notifications (recipient_id,event_type,reference_id)
 select member.user_id,
  case when member.member_status='pending' then 'dm_request' else 'dm_message' end,
  case when member.member_status='pending' then new.conversation_id else new.id end
 from public.ah_conversation_members member
 where member.conversation_id=new.conversation_id
   and member.user_id<>new.sender_id and member.member_status in ('accepted','pending')
   and not member.is_muted
   and not exists (
    select 1 from public.member_blocks b
    where (b.blocker_id=new.sender_id and b.blocked_id=member.user_id)
       or (b.blocker_id=member.user_id and b.blocked_id=new.sender_id)
   )
 on conflict do nothing;
 return new;
end;
$$;

drop trigger if exists si_notify_push_message on public.ah_messages;
create trigger si_notify_push_message after insert on public.ah_messages
for each row execute function si_internal.enqueue_message_notification();
