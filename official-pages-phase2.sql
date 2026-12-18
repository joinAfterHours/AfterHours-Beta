-- After Hours: Content Studio (phase 2). Requires official-pages-phase1.sql.
begin;
create table if not exists public.ah_official_admins (
 member_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.ah_official_admins enable row level security;
revoke all on public.ah_official_admins from public,anon,authenticated;
create or replace function public.ah_official_is_admin()
returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.ah_official_admins where member_id=auth.uid()) $$;
revoke all on function public.ah_official_is_admin() from public,anon;
grant execute on function public.ah_official_is_admin() to authenticated;
alter table public.ah_official_posts add column if not exists media_path text;
alter table public.ah_official_posts add column if not exists media_kind text;

-- Only the private studio RPCs can read or write drafts. The phase 1 feed RLS remains unchanged.
create or replace function public.ah_official_studio_list()
returns table(id uuid,page_slug text,body text,format text,published_at timestamptz,created_at timestamptz,media_path text,media_kind text,reaction_count bigint,comment_count bigint)
language plpgsql stable security definer set search_path=''
as $$
begin
 if not public.ah_official_is_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 return query select p.id,p.page_slug,p.body,p.format,p.published_at,p.created_at,p.media_path,p.media_kind,
 (select count(*) from public.ah_official_reactions r where r.post_id=p.id),
 (select count(*) from public.ah_official_comments c where c.post_id=p.id)
 from public.ah_official_posts p order by p.created_at desc,p.id;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('ah-official-media','ah-official-media',false,26214400,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict(id) do nothing;
drop policy if exists ah_official_media_read on storage.objects;
create policy ah_official_media_read on storage.objects for select to authenticated using (
 bucket_id='ah-official-media' and (public.ah_official_is_admin() or exists(select 1 from public.ah_official_posts p where p.media_path=objects.name and p.published_at<=now()))
);
drop policy if exists ah_official_media_upload on storage.objects;
create policy ah_official_media_upload on storage.objects for insert to authenticated with check (
 bucket_id='ah-official-media' and public.ah_official_is_admin() and (storage.foldername(name))[1]=auth.uid()::text
);

create or replace function public.ah_official_studio_save(post_id uuid,target_page text,post_body text,post_format text,publish_time timestamptz,asset_path text,asset_kind text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare result_id uuid;
begin
 if not public.ah_official_is_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 if not exists(select 1 from public.ah_official_pages where slug=target_page and enabled) then raise exception 'Page unavailable'; end if;
 if post_format is null or post_format not in ('text','meme','prompt') or post_body is null or char_length(btrim(post_body)) not between 1 and 5000 then raise exception 'Invalid post'; end if;
 if (asset_path is null) <> (asset_kind is null) then raise exception 'Invalid media'; end if;
 if asset_path is not null and (asset_kind not in ('image','video') or not exists(select 1 from storage.objects o where o.bucket_id='ah-official-media' and o.name=asset_path and ((asset_kind='image' and o.metadata->>'mimetype' in ('image/jpeg','image/png','image/webp','image/gif')) or (asset_kind='video' and o.metadata->>'mimetype' in ('video/mp4','video/webm','video/quicktime'))))) then raise exception 'Invalid media'; end if;
 if post_id is null then
 insert into public.ah_official_posts(page_slug,body,format,published_at,media_path,media_kind)
 values(target_page,btrim(post_body),post_format,publish_time,asset_path,asset_kind) returning id into result_id;
 else
 update public.ah_official_posts p set page_slug=target_page,body=btrim(post_body),format=post_format,published_at=publish_time,media_path=asset_path,media_kind=asset_kind where p.id=post_id returning p.id into result_id;
 if result_id is null then raise exception 'Post not found'; end if;
 end if;
 return result_id;
end $$;
create or replace function public.ah_official_studio_remove(post_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
 if not public.ah_official_is_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 delete from public.ah_official_posts p where p.id=post_id;
 return found;
end $$;
revoke all on function public.ah_official_studio_list(),public.ah_official_studio_save(uuid,text,text,text,timestamptz,text,text),public.ah_official_studio_remove(uuid) from public,anon;
grant execute on function public.ah_official_studio_list(),public.ah_official_studio_save(uuid,text,text,text,timestamptz,text,text),public.ah_official_studio_remove(uuid) to authenticated;
insert into public.ah_official_pages(slug,display_name,description)
values('the-scoop','the scoop.','Entertainment, reality TV and trending conversations.')
on conflict(slug) do nothing;

-- Original content library. Drafts only until owner approval.
insert into public.ah_official_posts(page_slug,seed_key,body,format,published_at) values
 ('unhinged','studio-01','my social battery be at 2% before i even leave the house 😭','meme',null),
 ('unhinged','studio-02','bought my kids all these presents just for them to fight over the same one.','text',null),
 ('unhinged','studio-03','i answer the phone with an attitude like somebody forced me to pick up 😂','text',null),
 ('unhinged','studio-04','i need a vacation from the amount of stuff i said i''d do.','meme',null),
 ('red-flag-diaries','studio-05','i want matching christmas pajamas but i also want to pick what we argue about in them.','meme',null),
 ('red-flag-diaries','studio-06','flirting with your own man is so underrated.','text',null),
 ('red-flag-diaries','studio-07','communication is attractive until you gotta communicate why you''re mad for the third time.','text',null),
 ('red-flag-diaries','studio-08','what''s something your partner does that annoys you but you''d secretly miss?','prompt',null),
 ('the-group-chat','studio-09','you get $50,000 but you can only rewatch ONE show for the next year. what are we watching?','prompt',null),
 ('the-group-chat','studio-10','explain your job terribly and let everybody guess what you do.','prompt',null),
 ('the-group-chat','studio-11','what''s one thing you accomplished this year that deserves more credit?','prompt',null),
 ('the-group-chat','studio-12','parents, be honest. how much wrapping do y''all still have left? 😭','prompt',null),
 ('late-night-thoughts','studio-13','some friendships ended because you stopped being the only one trying.','meme',null),
 ('late-night-thoughts','studio-14','this year taught me that choosing peace doesn''t always feel peaceful at first.','text',null),
 ('late-night-thoughts','studio-15','i hope there''s something in your life right now that younger you would''ve been proud of.','text',null),
 ('the-scoop','studio-16','what reality show had you yelling at the television like they could hear you?','prompt',null),
 ('the-scoop','studio-17','which celebrity''s old reality show deserves a reboot?','prompt',null),
 ('the-scoop','studio-18','a reunion episode without the receipts is just a staff meeting.','text',null),
 ('unhinged','studio-19','mentally i''ve been on airplane mode since thanksgiving.','meme',null),
 ('red-flag-diaries','studio-20','some of y''all don''t want a relationship, you just don''t wanna be single.','text',null),
 ('unhinged','studio-21','my camera roll is basically a landfill of information i swore i''d need later.','text',null),
 ('unhinged','studio-22','i don''t even procrastinate anymore. i just reschedule my expectations.','meme',null),
 ('unhinged','studio-23','why my kids wait until i sit down to suddenly need a full-time employee 😭','text',null),
 ('red-flag-diaries','studio-24','if i gotta investigate every weekend, we''re not dating. i''m employed.','meme',null),
 ('red-flag-diaries','studio-25','the little things tell you more than the big promises ever will.','text',null),
 ('red-flag-diaries','studio-26','could you genuinely be friends with an ex while in a new relationship?','prompt',null),
 ('the-group-chat','studio-27','name a childhood computer game that nobody seems to remember but you.','prompt',null),
 ('the-group-chat','studio-28','what toy did your kid randomly decide they NEED after you finished christmas shopping?','prompt',null),
 ('the-group-chat','studio-29','what''s something everybody loves that you secretly can''t stand?','prompt',null),
 ('the-group-chat','studio-30','what''s a completely ridiculous hill you''re willing to die on?','prompt',null),
 ('late-night-thoughts','studio-31','being alone and being lonely are two very different things.','text',null),
 ('late-night-thoughts','studio-32','sometimes the closure is realizing you would''ve never done them like that.','meme',null),
 ('late-night-thoughts','studio-33','i stopped explaining myself to people who already decided what they wanted to believe.','text',null),
 ('the-scoop','studio-34','what celebrity interview lives rent-free in your head?','prompt',null),
 ('the-scoop','studio-35','what show did everybody else love that you just could not get into?','prompt',null),
 ('the-scoop','studio-36','which fictional TV couple had absolutely no business getting back together?','prompt',null)
on conflict(seed_key) do nothing;
commit;
-- Assign owner privately in SQL Editor using a verified auth user UUID:
-- insert into public.ah_official_admins(member_id) values ('OWNER-USER-UUID'::uuid) on conflict do nothing;
select page_slug,count(*) filter(where published_at is null) as drafts,count(*) filter(where published_at<=now()) as published from public.ah_official_posts group by page_slug order by page_slug;
