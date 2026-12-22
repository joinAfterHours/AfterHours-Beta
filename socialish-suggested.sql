-- Socialish member recommendations. Eligibility remains controlled by the
-- existing member-search RPC; no contact details, private settings or names of mutuals are returned.
begin;
create or replace function public.si_suggested_members()
returns table(id uuid, username text, display_name text)
language sql stable security definer set search_path = ''
as $$
with me as (select auth.uid() as uid where auth.uid() is not null),
friends as (
 select case when f.requester_id=m.uid then f.recipient_id else f.requester_id end as friend_id
 from public.friendships f cross join me m
 where f.status='accepted' and (f.requester_id=m.uid or f.recipient_id=m.uid)
),
mutuals as (
 select case when f.requester_id=fr.friend_id then f.recipient_id else f.requester_id end as candidate_id,
 count(distinct fr.friend_id) as mutual_count
 from friends fr join public.friendships f on f.requester_id=fr.friend_id or f.recipient_id=fr.friend_id
 where f.status='accepted' group by 1
),
candidates as (
 select p.id,p.username::text as username,coalesce(p.display_name,p.username)::text as display_name,coalesce(mu.mutual_count,0) as score
 from public.profiles p cross join me m left join mutuals mu on mu.candidate_id=p.id
 where p.id<>m.uid and char_length(btrim(coalesce(p.username,'')))>=2
 and not exists(select 1 from public.friendships f where (f.requester_id=m.uid and f.recipient_id=p.id) or (f.requester_id=p.id and f.recipient_id=m.uid))
 and not exists(select 1 from public.member_blocks b where (b.blocker_id=m.uid and b.blocked_id=p.id) or (b.blocker_id=p.id and b.blocked_id=m.uid))
 order by score desc,p.id limit 60
)
select c.id,c.username,c.display_name
from candidates c
where exists(select 1 from public.search_members(c.username) sm where sm.id=c.id)
order by c.score desc,c.id limit 24;
$$;
revoke all on function public.si_suggested_members() from public,anon;
grant execute on function public.si_suggested_members() to authenticated;
notify pgrst, 'reload schema';
commit;
