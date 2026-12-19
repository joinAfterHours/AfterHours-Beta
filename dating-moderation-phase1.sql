-- Moderated, anonymous dating advice discussions. Requires official-pages-phase2.sql.
begin;
create table if not exists public.ah_dating_entries (
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null references auth.users(id) on delete cascade,
 room text not null check(room in ('m','w')),
 region text not null check(char_length(region) between 1 and 40),
 city text not null default '',
 anonymous boolean not null default true,
 media text[] not null default '{}',
 parent_id uuid references public.ah_dating_entries(id) on delete cascade,
 body text not null check(char_length(btrim(body)) between 1 and 1500),
 status text not null default 'pending' check(status in ('pending','approved','rejected','removed','withdrawn')),
 created_at timestamptz not null default now(),
 reviewed_at timestamptz,
 published_at timestamptz
);
alter table public.ah_dating_entries add column if not exists city text not null default '';
alter table public.ah_dating_entries add column if not exists anonymous boolean not null default true;
alter table public.ah_dating_entries add column if not exists media text[] not null default '{}';
create index if not exists ah_dating_entries_feed on public.ah_dating_entries(room,region,status,published_at desc);
create index if not exists ah_dating_entries_member on public.ah_dating_entries(member_id,created_at desc);
create index if not exists ah_dating_entries_parent on public.ah_dating_entries(parent_id);
create table if not exists public.ah_dating_reports (
 entry_id uuid not null references public.ah_dating_entries(id) on delete cascade,
 member_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 resolved_at timestamptz,
 primary key(entry_id,member_id)
);
alter table public.ah_dating_entries enable row level security;
alter table public.ah_dating_reports enable row level security;
revoke all on public.ah_dating_entries,public.ah_dating_reports from public,anon,authenticated;

drop function if exists public.ah_dating_submit(text,text,text,uuid,boolean);
drop function if exists public.ah_dating_feed(text,text);
drop function if exists public.ah_dating_mine();
drop function if exists public.ah_dating_queue();
create or replace function public.ah_dating_submit(target_room text,target_region text,post_body text,reply_to uuid,agreed boolean,target_city text,hide_name boolean,photos text[])
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); target public.ah_dating_entries%rowtype; result_id uuid;
begin
 if uid is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if agreed is distinct from true or post_body is null or char_length(btrim(post_body)) not between 1 and 1500 then raise exception 'Invalid submission'; end if;
 if target_room is null or target_room not in ('m','w') or target_region is null or target_region not in ('Nationwide','Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania','Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont','Virginia','Washington','West Virginia','Wisconsin','Wyoming','Washington DC','District of Columbia','Washington, DC','Washington, D.C.') then raise exception 'Invalid group or region'; end if;
 if target_city is null or char_length(target_city)>70 or target_city ~ '[0-9@<>/]' or (target_region='Nationwide' and target_city<>'') or hide_name is null or photos is null or cardinality(photos)>3 then raise exception 'Invalid city or attachment'; end if;
 if exists(select 1 from unnest(photos) as p(img) where img is null or char_length(img)>240000 or img !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$') then raise exception 'Invalid image'; end if;
 if reply_to is not null and cardinality(photos)>0 then raise exception 'Replies are text only'; end if;
 if post_body ~* '(https?://|www\.|[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}|[0-9][0-9 ().+-]{7,}[0-9])' then raise exception 'Remove links, email addresses and phone numbers'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,0));
 if (select count(*) from public.ah_dating_entries e where e.member_id=uid and e.created_at>now()-interval '24 hours')>=15 then raise exception 'Daily submission limit reached'; end if;
 if reply_to is not null then
 select * into target from public.ah_dating_entries e where e.id=reply_to and e.parent_id is null and e.status='approved' for share;
 if not found then raise exception 'Discussion unavailable'; end if;
 target_room:=target.room; target_region:=target.region; target_city:=target.city;
 end if;
 insert into public.ah_dating_entries(member_id,room,region,city,parent_id,body,anonymous,media) values(uid,target_room,target_region,btrim(target_city),reply_to,btrim(post_body),hide_name,photos) returning id into result_id;
 return result_id;
end $$;

create or replace function public.ah_dating_feed(target_room text,target_region text,target_city text)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'region',p.region,'city',p.city,'author',case when p.anonymous then 'Anonymous' else coalesce((select nullif(pr.display_name,'') from public.profiles pr where pr.id=p.member_id),'Member') end,'media_count',cardinality(p.media),'body',p.body,'published_at',p.published_at,'mine',p.member_id=auth.uid(),'replies',
 (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'author',case when c.anonymous then 'Anonymous' else coalesce((select nullif(pr.display_name,'') from public.profiles pr where pr.id=c.member_id),'Member') end,'body',c.body,'published_at',c.published_at,'mine',c.member_id=auth.uid()) order by c.published_at,c.id),'[]'::jsonb)
 from (select * from public.ah_dating_entries e where e.parent_id=p.id and e.status='approved' order by e.published_at desc,e.id desc limit 100)c),
 'reply_count',(select count(*) from public.ah_dating_entries e where e.parent_id=p.id and e.status='approved')) order by p.published_at desc,p.id),'[]'::jsonb)
 from (select * from public.ah_dating_entries e where auth.uid() is not null and e.room=target_room and e.parent_id is null and e.status='approved' and (target_region='Nationwide' or e.region=target_region) and (target_city='' or lower(e.city)=lower(target_city)) order by e.published_at desc,e.id limit 50)p
$$;
create or replace function public.ah_dating_mine()
returns table(id uuid,room text,region text,city text,parent_id uuid,body text,status text,created_at timestamptz,media_count integer)
language sql stable security definer set search_path='' as $$
 select e.id,e.room,e.region,e.city,e.parent_id,e.body,e.status,e.created_at,cardinality(e.media) from public.ah_dating_entries e where e.member_id=auth.uid() order by e.created_at desc limit 100
$$;
create or replace function public.ah_dating_withdraw(entry_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.ah_dating_entries e set status='withdrawn',reviewed_at=now() where e.id=entry_id and e.member_id=auth.uid() and e.status in ('pending','approved');
 return found;
end $$;
create or replace function public.ah_dating_report(entry_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if not exists(select 1 from public.ah_dating_entries e where e.id=entry_id and e.status='approved' and (e.parent_id is null or exists(select 1 from public.ah_dating_entries p where p.id=e.parent_id and p.status='approved'))) then raise exception 'Discussion unavailable'; end if;
 insert into public.ah_dating_reports(entry_id,member_id) values($1,auth.uid()) on conflict do nothing;
 return true;
end $$;
create or replace function public.ah_dating_queue()
returns table(id uuid,room text,region text,city text,parent_id uuid,parent_body text,body text,status text,created_at timestamptz,report_count bigint,media_count integer)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.ah_official_is_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 return query select e.id,e.room,e.region,e.city,e.parent_id,p.body,e.body,e.status,e.created_at,
 (select count(*) from public.ah_dating_reports r where r.entry_id=e.id and r.resolved_at is null),cardinality(e.media)
 from public.ah_dating_entries e left join public.ah_dating_entries p on p.id=e.parent_id
 where (e.status='pending' or (e.status='approved' and exists(select 1 from public.ah_dating_reports r where r.entry_id=e.id and r.resolved_at is null)))
 and (e.parent_id is null or p.status='approved')
 order by (e.status='approved') desc,e.created_at limit 100;
end $$;
create or replace function public.ah_dating_decide(entry_id uuid,decision text)
returns boolean language plpgsql security definer set search_path='' as $$
declare target public.ah_dating_entries%rowtype;
begin
 if not public.ah_official_is_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 select * into target from public.ah_dating_entries e where e.id=entry_id for update;
 if not found then return false; end if;
 if decision='approve' and target.status='pending' then
 if target.parent_id is not null and not exists(select 1 from public.ah_dating_entries p where p.id=target.parent_id and p.status='approved') then return false; end if;
 update public.ah_dating_entries e set status='approved',published_at=now(),reviewed_at=now() where e.id=entry_id;
 elsif decision='reject' and target.status='pending' then
 update public.ah_dating_entries e set status='rejected',reviewed_at=now() where e.id=entry_id;
 elsif decision='remove' and target.status='approved' then
 update public.ah_dating_entries e set status='removed',reviewed_at=now() where e.id=entry_id;
 elsif decision='keep' and target.status='approved' then null;
 else return false;
 end if;
 update public.ah_dating_reports r set resolved_at=now() where r.entry_id=$1 and r.resolved_at is null;
 return true;
end $$;
revoke all on function public.ah_dating_submit(text,text,text,uuid,boolean,text,boolean,text[]),public.ah_dating_feed(text,text,text),public.ah_dating_mine(),public.ah_dating_withdraw(uuid),public.ah_dating_report(uuid),public.ah_dating_queue(),public.ah_dating_decide(uuid,text) from public,anon,authenticated;
grant execute on function public.ah_dating_submit(text,text,text,uuid,boolean,text,boolean,text[]),public.ah_dating_feed(text,text,text),public.ah_dating_mine(),public.ah_dating_withdraw(uuid),public.ah_dating_report(uuid),public.ah_dating_queue(),public.ah_dating_decide(uuid,text) to authenticated;
create or replace function public.ah_dating_media(entry_id uuid)
returns text[] language sql stable security definer set search_path='' as $$
 select e.media from public.ah_dating_entries e where e.id=entry_id and auth.uid() is not null and
 (e.member_id=auth.uid() or public.ah_official_is_admin() or (e.status='approved' and e.parent_id is null))
$$;
revoke all on function public.ah_dating_media(uuid) from public,anon,authenticated;
grant execute on function public.ah_dating_media(uuid) to authenticated;
commit;