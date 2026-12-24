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

CREATE OR REPLACE FUNCTION public.ah_get_notifications()
 RETURNS TABLE(id uuid, event_type text, reference_id uuid, created_at timestamp with time zone, is_read boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT
        n.id,
        n.event_type,
        n.reference_id,
        n.created_at,
        (n.read_at IS NOT NULL)
    FROM public.ah_notifications n
    WHERE n.recipient_id = auth.uid()
      AND auth.uid() IS NOT NULL
      AND (
        (
          n.event_type IN (
              'nf_question',
              'nf_answer',
              'nf_reaction',
              'nf_comment'
          )
          AND EXISTS (
            SELECT 1
            FROM public.nf_questions q
            WHERE (
                q.id = n.reference_id
                OR (
                    n.event_type = 'nf_comment'
                    AND EXISTS (
                        SELECT 1
                        FROM public.nf_comments c
                        WHERE c.id = n.reference_id
                          AND c.question_id = q.id
                          AND NOT EXISTS (
                            SELECT 1
                            FROM public.member_blocks b
                            WHERE
                              (b.blocker_id = auth.uid()
                               AND b.blocked_id = c.user_id)
                              OR
                              (b.blocked_id = auth.uid()
                               AND b.blocker_id = c.user_id)
                          )
                    )
                )
            )
            AND (
                (n.event_type = 'nf_question'
                 AND q.recipient_id = auth.uid()
                 AND q.status = 'pending')
                OR
                (n.event_type = 'nf_answer'
                 AND q.sender_id = auth.uid()
                 AND q.status = 'answered')
                OR
                (n.event_type IN (
                    'nf_reaction', 'nf_comment'
                 )
                 AND q.recipient_id = auth.uid()
                 AND q.status = 'answered'
                 AND q.visibility = 'public')
            )
            AND NOT EXISTS (
                SELECT 1
                FROM public.member_blocks b
                WHERE
                  (b.blocker_id = q.sender_id
                   AND b.blocked_id = q.recipient_id)
                  OR
                  (b.blocked_id = q.sender_id
                   AND b.blocker_id = q.recipient_id)
            )
          )
        )
        OR
        (
          n.event_type IN (
              'friend_request', 'friend_accepted'
          )
          AND EXISTS (
            SELECT 1
            FROM public.friendships f
            WHERE f.id = n.reference_id
              AND (
                (n.event_type = 'friend_request'
                 AND f.recipient_id = auth.uid()
                 AND f.status = 'pending')
                OR
                (n.event_type = 'friend_accepted'
                 AND f.requester_id = auth.uid()
                 AND f.status = 'accepted')
              )
              AND NOT EXISTS (
                SELECT 1
                FROM public.member_blocks b
                WHERE
                  (b.blocker_id = f.requester_id
                   AND b.blocked_id = f.recipient_id)
                  OR
                  (b.blocked_id = f.requester_id
                   AND b.blocker_id = f.recipient_id)
              )
          )
        )
        OR (
          n.event_type IN ('dm_message','dm_request') AND EXISTS (
            SELECT 1 FROM public.ah_conversation_members member
            JOIN public.ah_conversations conversation ON conversation.id=member.conversation_id
            LEFT JOIN public.ah_messages message ON n.event_type='dm_message' AND message.id=n.reference_id
            WHERE member.user_id=auth.uid()
              AND ((n.event_type='dm_message' AND member.member_status='accepted'
                    AND message.conversation_id=conversation.id AND message.deleted_at IS NULL)
                OR (n.event_type='dm_request' AND member.member_status='pending'
                    AND conversation.id=n.reference_id))
              AND NOT EXISTS (
                SELECT 1 FROM public.member_blocks b
                WHERE (b.blocker_id=auth.uid() AND b.blocked_id=coalesce(message.sender_id,conversation.created_by))
                   OR (b.blocked_id=auth.uid() AND b.blocker_id=coalesce(message.sender_id,conversation.created_by))
              )
          )
        )
      )
    ORDER BY n.created_at DESC
    LIMIT 100;
$function$
