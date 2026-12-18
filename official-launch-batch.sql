-- After Hours launch batch. Run once in the Supabase SQL editor.
-- Only existing selected drafts are published; existing published/scheduled dates are preserved.
-- No member accounts, reactions, comments, or share counts are manufactured.
begin;

alter table public.ah_official_posts
  add column if not exists repost_of uuid references public.ah_official_posts(id) on delete set null;
create index if not exists ah_official_repost_source_idx on public.ah_official_posts(repost_of);

update public.ah_official_posts p
set published_at=now()
where p.seed_key in ('studio-01', 'studio-02', 'studio-03', 'studio-04', 'studio-05', 'studio-07', 'studio-08', 'studio-09', 'studio-10', 'studio-11', 'studio-13', 'studio-14', 'studio-15', 'studio-16', 'studio-17', 'studio-18')
  and p.published_at is null
  and exists(select 1 from public.ah_official_pages g where g.slug=p.page_slug and g.enabled);

-- Publish the selected, explicitly fictional draft threads only when their post is live.
-- Recursive eligibility prevents a reply from appearing ahead of a future-scheduled parent.
with recursive eligible as (
  select c.id,c.post_id,c.reply_to,c.published_at
  from public.ah_character_comments c
  join public.ah_official_posts p on p.id=c.post_id
  join public.ah_official_pages g on g.slug=p.page_slug
  where p.seed_key in ('studio-01', 'studio-02', 'studio-03', 'studio-04', 'studio-05', 'studio-07', 'studio-08', 'studio-09', 'studio-10', 'studio-11', 'studio-13', 'studio-14', 'studio-15', 'studio-16', 'studio-17', 'studio-18', 'starter-01', 'starter-02', 'starter-03', 'starter-04', 'starter-05', 'starter-06', 'starter-07', 'starter-08')
    and g.enabled and p.published_at<=now()
    and (c.published_at<=now() or (c.published_at is null and c.id in ('d01-1', 'd01-2', 'd01-3', 'd01-4', 'd02-1', 'd02-2', 'd02-3', 'd02-4', 'd03-1', 'd03-2', 'd03-3', 'd03-4', 'd04-1', 'd04-2', 'd04-3', 'd04-4', 'd05-1', 'd05-2', 'd05-3', 'd05-4', 'd07-1', 'd07-2', 'd07-3', 'd07-4', 'd08-1', 'd08-2', 'd08-3', 'd08-4', 'd09-1', 'd09-2', 'd09-3', 'd09-4', 'd10-1', 'd10-2', 'd10-3', 'd10-4', 'd11-1', 'd11-2', 'd11-3', 'd11-4', 'd13-1', 'd13-2', 'd13-3', 'd13-4', 'd14-1', 'd14-2', 'd14-3', 'd14-4', 'd15-1', 'd15-2', 'd15-3', 'd15-4', 'd16-1', 'd16-2', 'd16-3', 'd16-4', 'd17-1', 'd17-2', 'd17-3', 'd17-4', 'd18-1', 'd18-2', 'd18-3', 'd18-4', 's01-1', 's01-2', 's02-1', 's02-2', 's03-1', 's03-2', 's04-1', 's04-2', 's05-1', 's05-2', 's06-1', 's06-2', 's07-1', 's07-2', 's08-1', 's08-2')))
), visible_threads as (
  select id,post_id,published_at from eligible where reply_to is null
  union
  select c.id,c.post_id,c.published_at from eligible c
  join visible_threads parent on parent.id=c.reply_to and parent.post_id=c.post_id
)
update public.ah_character_comments c set published_at=now()
from visible_threads v where c.id=v.id and c.post_id=v.post_id
  and c.published_at is null;

-- Actual editorial reposts by official pages, not simulated member shares.
insert into public.ah_official_posts(page_slug,seed_key,body,format,published_at,repost_of)
select v.destination,v.seed_key,v.caption,'text',now(),p.id
from (values
  ('the-group-chat','launch-repost-01','Who else is running on empty? 😭','studio-01'),
  ('red-flag-diaries','launch-repost-02','Friendship red flags count too.','studio-13'),
  ('the-scoop','launch-repost-03','Okay, but we need to see everyone’s TV picks.','studio-09')
) as v(destination,seed_key,caption,source_key)
join public.ah_official_posts p on p.seed_key=v.source_key and p.published_at<=now()
join public.ah_official_pages src on src.slug=p.page_slug and src.enabled
join public.ah_official_pages dest on dest.slug=v.destination and dest.enabled
on conflict(seed_key) do nothing;

commit;

select
  (select count(*) from public.ah_official_posts p join public.ah_official_pages g on g.slug=p.page_slug where g.enabled and p.published_at<=now()) as live_official_posts,
  (select count(*) from public.ah_official_posts where published_at is null) as remaining_post_drafts,
  (select count(*) from public.ah_character_comments c join public.ah_official_posts p on p.id=c.post_id join public.ah_official_pages g on g.slug=p.page_slug where g.enabled and c.published_at<=now() and p.published_at<=now()) as live_fictional_comments,
  (select count(*) from public.ah_character_comments where published_at is null) as remaining_fictional_drafts,
  (select count(*) from public.ah_official_posts where seed_key like 'launch-repost-%' and published_at<=now() and repost_of is not null) as official_reposts;
