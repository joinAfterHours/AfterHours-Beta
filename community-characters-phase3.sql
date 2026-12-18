-- After Hours: clearly labeled fictional discussion characters. Requires phase 2.
begin;
create table if not exists public.ah_community_characters (
 id text primary key check(id ~ '^c[0-9]{2,4}$'),
 display_name text not null check(char_length(btrim(display_name)) between 1 and 60),
 handle text not null unique check(handle ~ '^[a-z0-9][a-z0-9._]{1,30}$'),
 voice text not null default '',
 color text not null default '#bda68b' check(color ~ '^#[0-9a-fA-F]{6}$')
);
create table if not exists public.ah_character_comments (
 id text primary key default gen_random_uuid()::text,
 post_id uuid not null references public.ah_official_posts(id) on delete cascade,
 character_id text not null references public.ah_community_characters(id),
 body text not null check(char_length(btrim(body)) between 1 and 1000),
 reply_to text,
 published_at timestamptz,
 created_at timestamptz not null default now(),
 unique(id,post_id),
 foreign key(reply_to,post_id) references public.ah_character_comments(id,post_id) on delete cascade
);
create index if not exists ah_character_comments_post_idx on public.ah_character_comments(post_id,published_at);
alter table public.ah_community_characters enable row level security;
alter table public.ah_character_comments enable row level security;
revoke all on public.ah_community_characters,public.ah_character_comments from public,anon,authenticated;
grant select on public.ah_community_characters,public.ah_character_comments to authenticated;
drop policy if exists ah_character_identity_read on public.ah_community_characters;
create policy ah_character_identity_read on public.ah_community_characters for select to authenticated using(true);
drop policy if exists ah_character_comments_read on public.ah_character_comments;
create policy ah_character_comments_read on public.ah_character_comments for select to authenticated using (
 published_at<=now() and exists(select 1 from public.ah_official_posts p where p.id=post_id)
);
-- Admin reads and mutations go through server-side role checks. No members, reactions, or actual comment counts are fabricated.
create or replace function public.ah_character_studio_list()
returns table(id text,post_id uuid,character_id text,body text,reply_to text,published_at timestamptz,created_at timestamptz)
language plpgsql stable security definer set search_path=''
as $$
begin
 if not public.ah_official_is_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 return query select c.id,c.post_id,c.character_id,c.body,c.reply_to,c.published_at,c.created_at from public.ah_character_comments c order by c.created_at,c.id;
end $$;
create or replace function public.ah_character_studio_save(comment_id text,target_post uuid,target_character text,comment_body text,parent_id text,publish_time timestamptz)
returns text language plpgsql security definer set search_path=''
as $$
declare result_id text; parent_time timestamptz;
begin
 if not public.ah_official_is_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 if not exists(select 1 from public.ah_official_posts where id=target_post) then raise exception 'Post unavailable'; end if;
 if publish_time is not null and not exists(select 1 from public.ah_official_posts where id=target_post and published_at is not null and published_at<=publish_time) then raise exception 'Publish or schedule the official post first'; end if;
 if not exists(select 1 from public.ah_community_characters where id=target_character) then raise exception 'Character unavailable'; end if;
 if comment_body is null or char_length(btrim(comment_body)) not between 1 and 1000 then raise exception 'Invalid comment'; end if;
 -- Existing threads cannot be moved/reparented, preventing cycles or orphaned replies.
 if comment_id is not null and not exists(select 1 from public.ah_character_comments c where c.id=comment_id and c.post_id=target_post and c.reply_to is not distinct from parent_id) then raise exception 'Cannot move a thread'; end if;
 if parent_id is not null then
  select c.published_at into parent_time from public.ah_character_comments c where c.id=parent_id and c.post_id=target_post;
  if not found then raise exception 'Reply target unavailable'; end if;
  if publish_time is not null and (parent_time is null or parent_time>publish_time) then raise exception 'Publish the parent comment first'; end if;
 end if;
 if comment_id is not null and exists(select 1 from public.ah_character_comments c where c.reply_to=comment_id and c.published_at is not null and (publish_time is null or c.published_at<publish_time)) then raise exception 'Update scheduled or published replies first'; end if;
 if comment_id is null then
  insert into public.ah_character_comments(post_id,character_id,body,reply_to,published_at) values(target_post,target_character,btrim(comment_body),parent_id,publish_time) returning id into result_id;
 else
  update public.ah_character_comments c set character_id=target_character,body=btrim(comment_body),published_at=publish_time where c.id=comment_id returning c.id into result_id;
 end if;
 return result_id;
end $$;
create or replace function public.ah_character_studio_remove(comment_id text)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
 if not public.ah_official_is_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 if exists(select 1 from public.ah_character_comments where reply_to=comment_id) then raise exception 'Remove replies first'; end if;
 delete from public.ah_character_comments where id=comment_id;
 return found;
end $$;
create or replace function public.ah_character_identity_save(character_key text,character_name text,character_handle text,character_voice text,avatar_color text)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
 if not public.ah_official_is_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 update public.ah_community_characters c set display_name=btrim(character_name),handle=lower(btrim(character_handle)),voice=left(coalesce(character_voice,''),300),color=avatar_color where c.id=character_key;
 return found;
end $$;
revoke all on function public.ah_character_studio_list(),public.ah_character_studio_save(text,uuid,text,text,text,timestamptz),public.ah_character_studio_remove(text),public.ah_character_identity_save(text,text,text,text,text) from public,anon;
grant execute on function public.ah_character_studio_list(),public.ah_character_studio_save(text,uuid,text,text,text,timestamptz),public.ah_character_studio_remove(text),public.ah_character_identity_save(text,text,text,text,text) to authenticated;
-- Seed original fictional identities. All discussion drafts start unpublished.
insert into public.ah_community_characters(id,display_name,handle,voice,color) values
 ('c01','Brianna K.','brianna.k','dry humor, introvert, keeps it short','#bda68b'),
 ('c02','Kayla M.','kayla.m','playful, direct, frequent lowercase','#c18b88'),
 ('c03','Jordyn Nicole','jordyn.n','observant, sarcastic, TV fan','#9794a9'),
 ('c04','Marcus J.','marcus.j','laid-back, dry one-liners','#879987'),
 ('c05','Tiana Marie','tiana.m','candid, thoughtful, relationship takes','#d2b8a2'),
 ('c06','Ash','ashh.r','chaotic humor, short reactions','#8ca7a9'),
 ('c07','Devin R.','devin.r','gaming, practical jokes','#a89a8d'),
 ('c08','Kelsey M.','kelsey.m','parenting humor, animated','#a8a4bb'),
 ('c09','Jada Renee','jada.r','reflective, warm, blunt when needed','#bda68b'),
 ('c10','Anthony B.','ant.b','confident, playful debate','#c18b88'),
 ('c11','Maya L.','maya.l','warm, nostalgic, uses punctuation','#9794a9'),
 ('c12','Tyler C.','tyler.c','sports and comfort shows, deadpan','#879987'),
 ('c13','Morgan S.','morgan.s','overbooked, self-deprecating','#d2b8a2'),
 ('c14','Nia W.','nia.w','straightforward, friendship opinions','#8ca7a9'),
 ('c15','Chris D.','chris.d','dad jokes, practical','#a89a8d'),
 ('c16','Lexi P.','lexi.p','loud laughter, casual slang','#a8a4bb'),
 ('c17','Jordan V.','jordan.v','creative, low-key','#bda68b'),
 ('c18','Renee A.','renee.a','parenting, realistic, caring','#c18b88'),
 ('c19','Dylan F.','dylan.f','wry, skeptical, concise','#9794a9'),
 ('c20','Alyssa G.','alyssa.g','holiday chaos, affectionate','#879987'),
 ('c21','Malik T.','malik.t','dry, confident, conversational','#d2b8a2'),
 ('c22','Nikki H.','nikki.h','reality television, playful commentary','#8ca7a9'),
 ('c23','Sam R.','sam.r','balanced, thoughtful, understated','#a89a8d'),
 ('c24','Cam J.','cam.j','friendly, silly, occasional emojis','#a8a4bb'),
 ('c25','Kaylee S.','kaylee.s','dating humor, expressive','#bda68b'),
 ('c26','Isaiah M.','isaiah.m','self-aware, jokes at own expense','#c18b88'),
 ('c27','Tasha L.','tasha.l','candid mom, tired but funny','#9794a9'),
 ('c28','Noah P.','noah.p','nostalgia and games, concise','#879987'),
 ('c29','Monica B.','monica.b','measured, reflective, punctuated','#d2b8a2'),
 ('c30','Austin K.','austin.k','casual, straightforward','#8ca7a9'),
 ('c31','Ari D.','ari.d','pop culture, clever comments','#a89a8d'),
 ('c32','Jasmine R.','jasmine.r','direct, thoughtful, teasing','#a8a4bb'),
 ('c33','Trey W.','trey.w','sarcastic, loves debate','#bda68b'),
 ('c34','Cassie N.','cassie.n','relatable, chaotic, emojis','#c18b88'),
 ('c35','Eli C.','eli.c','quiet, witty, concise','#9794a9'),
 ('c36','Bri S.','bri.s','supportive, honest, casual','#879987'),
 ('c37','Jo M.','jo.m','eclectic, nostalgic, blunt','#d2b8a2'),
 ('c38','Nate L.','nate.l','low-key dad humor','#8ca7a9'),
 ('c39','Sierra V.','sierra.v','warm, self-aware, reality TV','#a89a8d'),
 ('c40','Dre H.','dre.h','playful, blunt, lowercase','#a8a4bb')
on conflict(id) do nothing;
-- Individual statements keep reply targets in seed order.
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd01-1',p.id,'c01','mine died while we were making the plans tbh',null,null from public.ah_official_posts p where p.seed_key='studio-01' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd01-2',p.id,'c02','@brianna.k you literally ask when we''re leaving before we even get there 😂','d01-1',null from public.ah_official_posts p where p.seed_key='studio-01' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd01-3',p.id,'c04','i need to know the parking situation before i agree to anything',null,null from public.ah_official_posts p where p.seed_key='studio-01' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd01-4',p.id,'c16','the way i immediately regret saying yes to shit 😭',null,null from public.ah_official_posts p where p.seed_key='studio-01' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd02-1',p.id,'c08','bought all this stuff just for a cardboard box to be the favorite',null,null from public.ah_official_posts p where p.seed_key='studio-02' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd02-2',p.id,'c18','and now nobody remembers whose toy it was first.',null,null from public.ah_official_posts p where p.seed_key='studio-02' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd02-3',p.id,'c27','the one thing they both want is ALWAYS the one they ignored yesterday',null,null from public.ah_official_posts p where p.seed_key='studio-02' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd02-4',p.id,'c38','the box has better replay value apparently',null,null from public.ah_official_posts p where p.seed_key='studio-02' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd03-1',p.id,'c06','me answering like hello???? knowing damn well i could''ve let it ring',null,null from public.ah_official_posts p where p.seed_key='studio-03' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd03-2',p.id,'c13','i hate when the phone is suddenly a phone',null,null from public.ah_official_posts p where p.seed_key='studio-03' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd03-3',p.id,'c35','text me the question first',null,null from public.ah_official_posts p where p.seed_key='studio-03' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd03-4',p.id,'c24','@eli.c i need a written agenda before answering','d03-3',null from public.ah_official_posts p where p.seed_key='studio-03' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd04-1',p.id,'c13','a vacation from my own calendar sounds incredible',null,null from public.ah_official_posts p where p.seed_key='studio-04' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd04-2',p.id,'c19','the consequences of being too optimistic on monday',null,null from public.ah_official_posts p where p.seed_key='studio-04' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd04-3',p.id,'c36','why did i tell everybody yes in the first place 😭',null,null from public.ah_official_posts p where p.seed_key='studio-04' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd04-4',p.id,'c04','i''ll be out of office from myself this weekend',null,null from public.ah_official_posts p where p.seed_key='studio-04' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd05-1',p.id,'c25','matching pajamas and a disagreement over who was supposed to order them',null,null from public.ah_official_posts p where p.seed_key='studio-05' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd05-2',p.id,'c10','not the annual festive argument 😂',null,null from public.ah_official_posts p where p.seed_key='studio-05' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd05-3',p.id,'c05','the important part is that nobody starts assembling furniture at midnight',null,null from public.ah_official_posts p where p.seed_key='studio-05' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd05-4',p.id,'c20','@tiana.m this is so specific and so accurate','d05-3',null from public.ah_official_posts p where p.seed_key='studio-05' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd06-1',p.id,'c09','the random flirting in the kitchen is elite',null,null from public.ah_official_posts p where p.seed_key='studio-06' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd06-2',p.id,'c21','still gotta be funny after the honeymoon phase',null,null from public.ah_official_posts p where p.seed_key='studio-06' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd06-3',p.id,'c32','i like when it doesn''t feel like a performance.',null,null from public.ah_official_posts p where p.seed_key='studio-06' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd06-4',p.id,'c25','exactly. flirt with me while we''re doing absolutely nothing',null,null from public.ah_official_posts p where p.seed_key='studio-06' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd07-1',p.id,'c05','sometimes it''s not about explaining it better. they just gotta listen.',null,null from public.ah_official_posts p where p.seed_key='studio-07' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd07-2',p.id,'c10','three times is a lot if we''re being honest',null,null from public.ah_official_posts p where p.seed_key='studio-07' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd07-3',p.id,'c14','if i have to make a powerpoint i''m done talking',null,null from public.ah_official_posts p where p.seed_key='studio-07' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd07-4',p.id,'c33','the powerpoint got a slide titled ''as previously discussed'' 😂','d07-3',null from public.ah_official_posts p where p.seed_key='studio-07' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd08-1',p.id,'c18','the ridiculous little songs he makes up about everything',null,null from public.ah_official_posts p where p.seed_key='studio-08' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd08-2',p.id,'c30','stealing fries after saying she didn''t want any',null,null from public.ah_official_posts p where p.seed_key='studio-08' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd08-3',p.id,'c02','@austin.k that''s a relationship tax actually','d08-2',null from public.ah_official_posts p where p.seed_key='studio-08' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd08-4',p.id,'c29','The way they tell the same story every time. I would miss it.',null,null from public.ah_official_posts p where p.seed_key='studio-08' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd09-1',p.id,'c12','The Office. Don''t make me defend myself.',null,null from public.ah_official_posts p where p.seed_key='studio-09' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd09-2',p.id,'c07','Breaking Bad but i need snacks and a very good chair',null,null from public.ah_official_posts p where p.seed_key='studio-09' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd09-3',p.id,'c22','Real Housewives. there is literally no shortage of problems',null,null from public.ah_official_posts p where p.seed_key='studio-09' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd09-4',p.id,'c28','@tyler.c you knew there would be somebody who picked that','d09-1',null from public.ah_official_posts p where p.seed_key='studio-09' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd10-1',p.id,'c15','i fix the things people swear they didn''t break',null,null from public.ah_official_posts p where p.seed_key='studio-10' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd10-2',p.id,'c17','i move pixels around until somebody says make it pop',null,null from public.ah_official_posts p where p.seed_key='studio-10' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd10-3',p.id,'c26','i send emails about emails',null,null from public.ah_official_posts p where p.seed_key='studio-10' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd10-4',p.id,'c16','@isaiah.m this is the whole economy right here 😭','d10-3',null from public.ah_official_posts p where p.seed_key='studio-10' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd11-1',p.id,'c36','i finally stopped feeling guilty about saying no.',null,null from public.ah_official_posts p where p.seed_key='studio-11' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd11-2',p.id,'c11','I kept showing up for myself even on the messy days.',null,null from public.ah_official_posts p where p.seed_key='studio-11' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd11-3',p.id,'c23','Finished something I kept putting off for years.',null,null from public.ah_official_posts p where p.seed_key='studio-11' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd11-4',p.id,'c32','we should be talking about these little wins more often',null,null from public.ah_official_posts p where p.seed_key='studio-11' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd12-1',p.id,'c20','i got the paper out. that''s progress right',null,null from public.ah_official_posts p where p.seed_key='studio-12' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd12-2',p.id,'c27','if i don''t wrap them tonight i''m gonna be mad as hell christmas eve',null,null from public.ah_official_posts p where p.seed_key='studio-12' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd12-3',p.id,'c08','@alyssa.g the paper isn''t gonna wrap itself though 😭','d12-1',null from public.ah_official_posts p where p.seed_key='studio-12' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd12-4',p.id,'c38','i have tape and optimism. dangerous combination',null,null from public.ah_official_posts p where p.seed_key='studio-12' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd13-1',p.id,'c14','when you stop being the planner the whole friendship goes quiet.',null,null from public.ah_official_posts p where p.seed_key='studio-13' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd13-2',p.id,'c09','i used to take that personally but not anymore.',null,null from public.ah_official_posts p where p.seed_key='studio-13' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd13-3',p.id,'c29','Reciprocity isn''t asking for too much.',null,null from public.ah_official_posts p where p.seed_key='studio-13' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd13-4',p.id,'c05','sometimes people drift apart and that''s okay too',null,null from public.ah_official_posts p where p.seed_key='studio-13' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd14-1',p.id,'c23','peace felt boring until i realized i could finally breathe.',null,null from public.ah_official_posts p where p.seed_key='studio-14' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd14-2',p.id,'c36','this one is making me put my phone down for a minute',null,null from public.ah_official_posts p where p.seed_key='studio-14' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd14-3',p.id,'c26','learning to not respond to everything is a skill',null,null from public.ah_official_posts p where p.seed_key='studio-14' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd14-4',p.id,'c31','i wish somebody had told me this earlier',null,null from public.ah_official_posts p where p.seed_key='studio-14' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd15-1',p.id,'c11','little me would think my bookshelf was the coolest thing ever.',null,null from public.ah_official_posts p where p.seed_key='studio-15' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd15-2',p.id,'c32','she would be proud that i didn''t give up.',null,null from public.ah_official_posts p where p.seed_key='studio-15' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd15-3',p.id,'c29','Being able to set boundaries without apologizing for them.',null,null from public.ah_official_posts p where p.seed_key='studio-15' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd15-4',p.id,'c20','my younger self would be shocked i willingly go to bed early 😂',null,null from public.ah_official_posts p where p.seed_key='studio-15' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd16-1',p.id,'c22','every single season of love is blind has me pacing',null,null from public.ah_official_posts p where p.seed_key='studio-16' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd16-2',p.id,'c39','i yell like i am actually part of the reunion',null,null from public.ah_official_posts p where p.seed_key='studio-16' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd16-3',p.id,'c03','@nikki.h the reunion is a whole separate sport','d16-1',null from public.ah_official_posts p where p.seed_key='studio-16' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd16-4',p.id,'c31','the producers know exactly what they''re doing lol',null,null from public.ah_official_posts p where p.seed_key='studio-16' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd17-1',p.id,'c31','I''d watch an updated version of MTV Cribs in a heartbeat.',null,null from public.ah_official_posts p where p.seed_key='studio-17' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd17-2',p.id,'c37','i miss when shows were just somebody doing the most in their own house',null,null from public.ah_official_posts p where p.seed_key='studio-17' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd17-3',p.id,'c39','a real behind the scenes tour, not an ad for six products',null,null from public.ah_official_posts p where p.seed_key='studio-17' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd17-4',p.id,'c12','bring back the ridiculous game shows while we''re at it',null,null from public.ah_official_posts p where p.seed_key='studio-17' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd18-1',p.id,'c22','if nobody has screenshots i''m changing the channel',null,null from public.ah_official_posts p where p.seed_key='studio-18' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd18-2',p.id,'c03','not a staff meeting 💀',null,null from public.ah_official_posts p where p.seed_key='studio-18' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd18-3',p.id,'c40','then they all act like they forgot what they said on camera',null,null from public.ah_official_posts p where p.seed_key='studio-18' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd18-4',p.id,'c16','@dre.h THE CAMERAS ARE RIGHT THERE','d18-3',null from public.ah_official_posts p where p.seed_key='studio-18' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd19-1',p.id,'c06','please leave a message after the beep',null,null from public.ah_official_posts p where p.seed_key='studio-19' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd19-2',p.id,'c19','airplane mode with the wifi mysteriously back on',null,null from public.ah_official_posts p where p.seed_key='studio-19' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd19-3',p.id,'c13','@dylan.f that''s the only mode i have left','d19-2',null from public.ah_official_posts p where p.seed_key='studio-19' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd19-4',p.id,'c34','i''ve been on do not disturb emotionally since october honestly',null,null from public.ah_official_posts p where p.seed_key='studio-19' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd20-1',p.id,'c21','being single is not a medical emergency',null,null from public.ah_official_posts p where p.seed_key='studio-20' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd20-2',p.id,'c25','some people just want somebody there regardless of who it is',null,null from public.ah_official_posts p where p.seed_key='studio-20' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd20-3',p.id,'c32','I''d rather take my time and actually like the person.',null,null from public.ah_official_posts p where p.seed_key='studio-20' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd20-4',p.id,'c10','dating out of boredom gets expensive real quick',null,null from public.ah_official_posts p where p.seed_key='studio-20' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd21-1',p.id,'c02','i have screenshots of screenshots. send help',null,null from public.ah_official_posts p where p.seed_key='studio-21' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd21-2',p.id,'c17','a whole collection of recipes i''ve never once cooked',null,null from public.ah_official_posts p where p.seed_key='studio-21' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd21-3',p.id,'c35','my camera roll is a search history',null,null from public.ah_official_posts p where p.seed_key='studio-21' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd21-4',p.id,'c34','@jordan.v mine too and don''t ask me to find a damn thing','d21-2',null from public.ah_official_posts p where p.seed_key='studio-21' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd22-1',p.id,'c26','new year new me has been rescheduled again',null,null from public.ah_official_posts p where p.seed_key='studio-22' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd22-2',p.id,'c13','i put it on my to do list so technically it''s acknowledged',null,null from public.ah_official_posts p where p.seed_key='studio-22' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd22-3',p.id,'c24','@morgan.s that''s basically step one 😂','d22-2',null from public.ah_official_posts p where p.seed_key='studio-22' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd22-4',p.id,'c04','i''m a professional at moving things to tomorrow',null,null from public.ah_official_posts p where p.seed_key='studio-22' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd23-1',p.id,'c27','everybody''s perfectly capable of surviving until i sit down',null,null from public.ah_official_posts p where p.seed_key='studio-23' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd23-2',p.id,'c08','mom can you get me water from the cup i''m holding',null,null from public.ah_official_posts p where p.seed_key='studio-23' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd23-3',p.id,'c15','as soon as the food gets warm somebody needs something',null,null from public.ah_official_posts p where p.seed_key='studio-23' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd23-4',p.id,'c38','sometimes i eat standing up just to avoid the meeting',null,null from public.ah_official_posts p where p.seed_key='studio-23' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd24-1',p.id,'c25','i do NOT want a second job where the paycheck is stress',null,null from public.ah_official_posts p where p.seed_key='studio-24' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd24-2',p.id,'c33','a detective with no benefits',null,null from public.ah_official_posts p where p.seed_key='studio-24' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd24-3',p.id,'c09','trust is supposed to make your life easier not harder.',null,null from public.ah_official_posts p where p.seed_key='studio-24' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd24-4',p.id,'c21','if we''re doing all that we''re better off not doing this',null,null from public.ah_official_posts p where p.seed_key='studio-24' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd25-1',p.id,'c14','how people act when it''s inconvenient tells me everything',null,null from public.ah_official_posts p where p.seed_key='studio-25' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd25-2',p.id,'c29','Consistency matters more than grand gestures.',null,null from public.ah_official_posts p where p.seed_key='studio-25' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd25-3',p.id,'c30','calling when you said you would is not complicated',null,null from public.ah_official_posts p where p.seed_key='studio-25' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd25-4',p.id,'c05','especially when nobody else is watching',null,null from public.ah_official_posts p where p.seed_key='studio-25' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd26-1',p.id,'c23','depends on the situation. boundaries and transparency matter.',null,null from public.ah_official_posts p where p.seed_key='studio-26' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd26-2',p.id,'c02','being friendly in public is different from hanging out every weekend',null,null from public.ah_official_posts p where p.seed_key='studio-26' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd26-3',p.id,'c10','i''d want to know about it upfront, not find out later',null,null from public.ah_official_posts p where p.seed_key='studio-26' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd26-4',p.id,'c32','@kayla.m exactly. that''s the distinction for me','d26-2',null from public.ah_official_posts p where p.seed_key='studio-26' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd27-1',p.id,'c28','Kid Pix. the sound effects were unmatched',null,null from public.ah_official_posts p where p.seed_key='studio-27' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd27-2',p.id,'c37','the little games on the cereal websites 😭',null,null from public.ah_official_posts p where p.seed_key='studio-27' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd27-3',p.id,'c07','RollerCoaster Tycoon on the family computer',null,null from public.ah_official_posts p where p.seed_key='studio-27' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd27-4',p.id,'c11','@devin.r and spending 45 minutes naming the park','d27-3',null from public.ah_official_posts p where p.seed_key='studio-27' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd28-1',p.id,'c20','a squishy. a SQUISHY. after i begged for a list',null,null from public.ah_official_posts p where p.seed_key='studio-28' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd28-2',p.id,'c08','a toy that hasn''t been stocked since november apparently',null,null from public.ah_official_posts p where p.seed_key='studio-28' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd28-3',p.id,'c18','They watched one video and suddenly it''s the only thing they want.',null,null from public.ah_official_posts p where p.seed_key='studio-28' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd28-4',p.id,'c27','@kelsey.m the way these kids think i know the inventory at every store','d28-2',null from public.ah_official_posts p where p.seed_key='studio-28' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd29-1',p.id,'c19','those decorative pillows that you have to move before sitting down',null,null from public.ah_official_posts p where p.seed_key='studio-29' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd29-2',p.id,'c31','overly elaborate coffee orders with no coffee flavor',null,null from public.ah_official_posts p where p.seed_key='studio-29' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd29-3',p.id,'c30','voice notes longer than two minutes',null,null from public.ah_official_posts p where p.seed_key='studio-29' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd29-4',p.id,'c06','@austin.k that''s a podcast at that point lmao','d29-3',null from public.ah_official_posts p where p.seed_key='studio-29' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd30-1',p.id,'c01','sleeping with the fan on no matter what',null,null from public.ah_official_posts p where p.seed_key='studio-30' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd30-2',p.id,'c02','@brianna.k and then complain about being cold all night 😂','d30-1',null from public.ah_official_posts p where p.seed_key='studio-30' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd30-3',p.id,'c01','LET ME LIVE','d30-2',null from public.ah_official_posts p where p.seed_key='studio-30' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd30-4',p.id,'c33','the corner brownie is superior and i''m done discussing it',null,null from public.ah_official_posts p where p.seed_key='studio-30' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd31-1',p.id,'c23','Learning to enjoy my own company changed a lot.',null,null from public.ah_official_posts p where p.seed_key='studio-31' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd31-2',p.id,'c36','i actually look forward to a quiet night now',null,null from public.ah_official_posts p where p.seed_key='studio-31' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd31-3',p.id,'c14','you can be surrounded by people and still feel lonely.',null,null from public.ah_official_posts p where p.seed_key='studio-31' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd31-4',p.id,'c29','That distinction is important.',null,null from public.ah_official_posts p where p.seed_key='studio-31' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd32-1',p.id,'c09','sometimes that''s enough to stop asking why.',null,null from public.ah_official_posts p where p.seed_key='studio-32' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd32-2',p.id,'c05','it took me a minute to accept this.',null,null from public.ah_official_posts p where p.seed_key='studio-32' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd32-3',p.id,'c32','not everybody shares your values and that''s a lesson itself',null,null from public.ah_official_posts p where p.seed_key='studio-32' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd32-4',p.id,'c26','trying to understand everything gets exhausting',null,null from public.ah_official_posts p where p.seed_key='studio-32' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd33-1',p.id,'c14','it''s not my job to make everybody understand me',null,null from public.ah_official_posts p where p.seed_key='studio-33' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd33-2',p.id,'c35','some conversations don''t need a sequel',null,null from public.ah_official_posts p where p.seed_key='studio-33' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd33-3',p.id,'c23','I can be accountable without arguing about my entire character.',null,null from public.ah_official_posts p where p.seed_key='studio-33' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd33-4',p.id,'c36','@sam.r that''s a really good way to put it','d33-3',null from public.ah_official_posts p where p.seed_key='studio-33' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd34-1',p.id,'c31','the awkward award show interviews are the ones i remember',null,null from public.ah_official_posts p where p.seed_key='studio-34' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd34-2',p.id,'c22','any interview where somebody gets asked a question they absolutely weren''t ready for 😂',null,null from public.ah_official_posts p where p.seed_key='studio-34' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd34-3',p.id,'c03','the ones with a completely silent interviewer are always gold',null,null from public.ah_official_posts p where p.seed_key='studio-34' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd34-4',p.id,'c39','i always watch the reaction clips before the actual interview',null,null from public.ah_official_posts p where p.seed_key='studio-34' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd35-1',p.id,'c12','Game of Thrones. i tried twice',null,null from public.ah_official_posts p where p.seed_key='studio-35' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd35-2',p.id,'c39','i never made it past episode two of the walking dead',null,null from public.ah_official_posts p where p.seed_key='studio-35' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd35-3',p.id,'c28','@tyler.c i respect the attempt 😂','d35-1',null from public.ah_official_posts p where p.seed_key='studio-35' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd35-4',p.id,'c17','sometimes a show just isn''t your thing and that''s alright',null,null from public.ah_official_posts p where p.seed_key='studio-35' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd36-1',p.id,'c03','Ross and Rachel. there i said it',null,null from public.ah_official_posts p where p.seed_key='studio-36' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd36-2',p.id,'c22','some couples need to stay broken up for the sake of the plot',null,null from public.ah_official_posts p where p.seed_key='studio-36' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd36-3',p.id,'c31','@jordyn.n we are not starting this argument again','d36-1',null from public.ah_official_posts p where p.seed_key='studio-36' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 'd36-4',p.id,'c40','half these reunions are just a convenient plot device',null,null from public.ah_official_posts p where p.seed_key='studio-36' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's01-1',p.id,'c01','the couch and i have a very serious commitment',null,null from public.ah_official_posts p where p.seed_key='starter-01' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's01-2',p.id,'c13','i can relate to both moods before noon',null,null from public.ah_official_posts p where p.seed_key='starter-01' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's02-1',p.id,'c26','one quick question somehow turns into a whole new assignment',null,null from public.ah_official_posts p where p.seed_key='starter-02' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's02-2',p.id,'c35','i was productive in theory',null,null from public.ah_official_posts p where p.seed_key='starter-02' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's03-1',p.id,'c05','when they remember the little things you mentioned once.',null,null from public.ah_official_posts p where p.seed_key='starter-03' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's03-2',p.id,'c30','being nice to people who can''t do anything for them',null,null from public.ah_official_posts p where p.seed_key='starter-03' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's04-1',p.id,'c32','consistency over excitement every time.',null,null from public.ah_official_posts p where p.seed_key='starter-04' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's04-2',p.id,'c25','don''t text me good morning and then disappear until next thursday 😭',null,null from public.ah_official_posts p where p.seed_key='starter-04' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's05-1',p.id,'c29','Having fewer responsibilities changes so much.',null,null from public.ah_official_posts p where p.seed_key='starter-05' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's05-2',p.id,'c36','sometimes i miss having a whole weekend with nothing planned',null,null from public.ah_official_posts p where p.seed_key='starter-05' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's06-1',p.id,'c11','You don''t have to have it all figured out by 25.',null,null from public.ah_official_posts p where p.seed_key='starter-06' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's06-2',p.id,'c23','Don''t confuse being needed with being loved.',null,null from public.ah_official_posts p where p.seed_key='starter-06' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's07-1',p.id,'c33','fries are better when you steal them off somebody else''s plate',null,null from public.ah_official_posts p where p.seed_key='starter-07' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's07-2',p.id,'c02','i will defend a good nap with my entire chest',null,null from public.ah_official_posts p where p.seed_key='starter-07' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's08-1',p.id,'c34','everything everywhere all at once and i still have laundry',null,null from public.ah_official_posts p where p.seed_key='starter-08' on conflict(id) do nothing;
insert into public.ah_character_comments(id,post_id,character_id,body,reply_to,published_at) select 's08-2',p.id,'c04','the sequel to last week''s problems',null,null from public.ah_official_posts p where p.seed_key='starter-08' on conflict(id) do nothing;
commit;
select count(*) as characters from public.ah_community_characters;
select count(*) filter(where published_at is null) as drafts,count(*) filter(where published_at is not null) as scheduled_or_published from public.ah_character_comments;
