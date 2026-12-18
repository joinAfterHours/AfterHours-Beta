-- After Hours: official content pages, phase 1.
-- Run in the project's Supabase SQL Editor as the project owner.
-- Creates only new ah_official_* tables; no changes to member profiles or existing posts.
begin;

create table if not exists public.ah_official_pages (
  slug text primary key check (slug ~ '^[a-z0-9-]{3,40}$'),
  display_name text not null check (char_length(display_name) between 1 and 60),
  description text not null default '' check (char_length(description)<=300),
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.ah_official_posts (
  id uuid primary key default gen_random_uuid(),
  page_slug text not null references public.ah_official_pages(slug) on delete cascade,
  seed_key text unique,
  body text not null check (char_length(body) between 1 and 5000),
  format text not null default 'text' check (format in ('text','meme','prompt')),
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.ah_official_follows (
  member_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  page_slug text not null references public.ah_official_pages(slug) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (member_id,page_slug)
);

create table if not exists public.ah_official_reactions (
  member_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  post_id uuid not null references public.ah_official_posts(id) on delete cascade,
  reaction text not null check (reaction in ('like','love','laugh','wow','sad','angry')),
  created_at timestamptz not null default now(),
  primary key (member_id,post_id)
);

create table if not exists public.ah_official_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.ah_official_posts(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.ah_official_saves (
  member_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  post_id uuid not null references public.ah_official_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (member_id,post_id)
);

create index if not exists ah_official_posts_feed_idx on public.ah_official_posts(published_at desc);
create index if not exists ah_official_reactions_post_idx on public.ah_official_reactions(post_id);
create index if not exists ah_official_comments_post_idx on public.ah_official_comments(post_id,created_at);

alter table public.ah_official_pages enable row level security;
alter table public.ah_official_posts enable row level security;
alter table public.ah_official_follows enable row level security;
alter table public.ah_official_reactions enable row level security;
alter table public.ah_official_comments enable row level security;
alter table public.ah_official_saves enable row level security;

-- No client may impersonate a page, publish drafts or modify official content.
revoke all on public.ah_official_pages,public.ah_official_posts,public.ah_official_follows,public.ah_official_reactions,public.ah_official_comments,public.ah_official_saves from public,anon,authenticated;
grant select on public.ah_official_pages,public.ah_official_posts to authenticated;
grant select,insert,delete on public.ah_official_follows,public.ah_official_saves to authenticated;
grant select,insert,delete on public.ah_official_reactions to authenticated;
grant update (reaction) on public.ah_official_reactions to authenticated;
grant select,insert,delete on public.ah_official_comments to authenticated;

drop policy if exists official_enabled_pages on public.ah_official_pages;
create policy official_enabled_pages on public.ah_official_pages for select to authenticated using (enabled);
drop policy if exists official_published_posts on public.ah_official_posts;
create policy official_published_posts on public.ah_official_posts for select to authenticated using (
  published_at is not null and published_at <= now()
  and exists(select 1 from public.ah_official_pages p where p.slug=page_slug and p.enabled)
);

-- Follows and saves are private to the signed-in account.
drop policy if exists official_follows_read on public.ah_official_follows;
create policy official_follows_read on public.ah_official_follows for select to authenticated using (member_id=auth.uid());
drop policy if exists official_follows_add on public.ah_official_follows;
create policy official_follows_add on public.ah_official_follows for insert to authenticated with check (
  member_id=auth.uid() and exists(select 1 from public.ah_official_pages p where p.slug=page_slug and p.enabled)
);
drop policy if exists official_follows_remove on public.ah_official_follows;
create policy official_follows_remove on public.ah_official_follows for delete to authenticated using (member_id=auth.uid());

drop policy if exists official_reactions_read on public.ah_official_reactions;
create policy official_reactions_read on public.ah_official_reactions for select to authenticated using (member_id=auth.uid());
drop policy if exists official_reactions_add on public.ah_official_reactions;
create policy official_reactions_add on public.ah_official_reactions for insert to authenticated with check (
  member_id=auth.uid() and exists(select 1 from public.ah_official_posts p where p.id=post_id)
);
drop policy if exists official_reactions_change on public.ah_official_reactions;
create policy official_reactions_change on public.ah_official_reactions for update to authenticated using (member_id=auth.uid()) with check (
  member_id=auth.uid() and exists(select 1 from public.ah_official_posts p where p.id=post_id)
);
drop policy if exists official_reactions_remove on public.ah_official_reactions;
create policy official_reactions_remove on public.ah_official_reactions for delete to authenticated using (member_id=auth.uid());

drop policy if exists official_comments_read on public.ah_official_comments;
create policy official_comments_read on public.ah_official_comments for select to authenticated using (
  exists(select 1 from public.ah_official_posts p where p.id=post_id)
);
drop policy if exists official_comments_add on public.ah_official_comments;
create policy official_comments_add on public.ah_official_comments for insert to authenticated with check (
  member_id=auth.uid() and exists(select 1 from public.ah_official_posts p where p.id=post_id)
);
drop policy if exists official_comments_remove on public.ah_official_comments;
create policy official_comments_remove on public.ah_official_comments for delete to authenticated using (member_id=auth.uid());

drop policy if exists official_saves_read on public.ah_official_saves;
create policy official_saves_read on public.ah_official_saves for select to authenticated using (member_id=auth.uid());
drop policy if exists official_saves_add on public.ah_official_saves;
create policy official_saves_add on public.ah_official_saves for insert to authenticated with check (
  member_id=auth.uid() and exists(select 1 from public.ah_official_posts p where p.id=post_id)
);
drop policy if exists official_saves_remove on public.ah_official_saves;
create policy official_saves_remove on public.ah_official_saves for delete to authenticated using (member_id=auth.uid());

-- Aggregate counts exclude drafts, scheduled and disabled content; no private
-- reaction identities are returned. Executes as owner only to count rows.
create or replace function public.ah_official_counts(post_ids uuid[])
returns table(post_id uuid, reaction_count bigint, comment_count bigint)
language sql stable security definer set search_path = ''
as $$
  select p.id,
    (select count(*) from public.ah_official_reactions r where r.post_id=p.id),
    (select count(*) from public.ah_official_comments c where c.post_id=p.id)
  from public.ah_official_posts p
  join public.ah_official_pages g on g.slug=p.page_slug
  where auth.uid() is not null and g.enabled
    and p.published_at is not null and p.published_at<=now()
    and p.id=any(post_ids)
$$;
revoke all on function public.ah_official_counts(uuid[]) from public,anon;
grant execute on function public.ah_official_counts(uuid[]) to authenticated;

-- First four page identities. All starter copy is original.
insert into public.ah_official_pages(slug,display_name,description) values
 ('unhinged','unhinged.','Relatable memes and everyday chaos.'),
 ('red-flag-diaries','red flag diaries.','Dating humor and relationship conversations.'),
 ('late-night-thoughts','late night thoughts.','Things we think about when the world gets quiet.'),
 ('the-group-chat','the group chat.','Conversation starters and spontaneous opinions.')
on conflict (slug) do nothing;

insert into public.ah_official_posts(page_slug,seed_key,body,format,published_at) values
 ('unhinged','starter-01','I have two moods: I need a whole new life, and please do not make me leave this couch.','meme',now()),
 ('unhinged','starter-02','I was going to be productive today, but then somebody asked me a question and my schedule never recovered.','meme',now()),
 ('red-flag-diaries','starter-03','What is a surprisingly small green flag that makes you like someone more?','prompt',now()),
 ('red-flag-diaries','starter-04','Plot twist: consistently showing up is more attractive than a perfectly timed good morning text.','meme',now()),
 ('late-night-thoughts','starter-05','Sometimes the version of yourself you miss is the one who had less to carry.','text',now()),
 ('late-night-thoughts','starter-06','What is one thing you wish you could tell your younger self?','prompt',now()),
 ('the-group-chat','starter-07','Be honest: what is a totally harmless opinion you will defend forever?','prompt',now()),
 ('the-group-chat','starter-08','If your week had a movie title, what would it be?','prompt',now())
on conflict (seed_key) do nothing;

commit;

-- Verification after a successful run:
select slug,display_name,enabled from public.ah_official_pages order by slug;
select page_slug,count(*) as starter_posts from public.ah_official_posts group by page_slug order by page_slug;
