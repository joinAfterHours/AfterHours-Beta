create or replace function public.si_push_unread_count()
returns integer language sql stable security definer set search_path = '' as $$
 select count(*)::integer from public.ah_notifications
 where recipient_id=auth.uid() and read_at is null;
$$;
revoke all on function public.si_push_unread_count() from public, anon;
grant execute on function public.si_push_unread_count() to authenticated;

create or replace function public.si_notification_parent(notification_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
 select case n.event_type when 'dm_message' then m.conversation_id when 'nf_comment' then q.id end
 from public.ah_notifications n
 left join public.ah_messages m on n.event_type='dm_message' and m.id=n.reference_id and m.deleted_at is null
 left join public.ah_conversation_members member on member.conversation_id=m.conversation_id
  and member.user_id=auth.uid() and member.member_status='accepted'
 left join public.nf_comments c on n.event_type='nf_comment' and c.id=n.reference_id
 left join public.nf_questions q on q.id=c.question_id and q.recipient_id=auth.uid()
  and q.status='answered' and q.visibility='public'
 where n.id=notification_id and n.recipient_id=auth.uid()
  and ((n.event_type='dm_message' and member.user_id is not null)
    or (n.event_type='nf_comment' and q.id is not null))
  and not exists (select 1 from public.member_blocks b
   where (b.blocker_id=auth.uid() and b.blocked_id=coalesce(m.sender_id,c.user_id))
      or (b.blocked_id=auth.uid() and b.blocker_id=coalesce(m.sender_id,c.user_id)));
$$;
revoke all on function public.si_notification_parent(uuid) from public, anon;
grant execute on function public.si_notification_parent(uuid) to authenticated;
