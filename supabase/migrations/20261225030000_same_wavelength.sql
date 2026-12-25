begin;
create schema if not exists si_wave;
revoke all on schema si_wave from public, anon, authenticated;

create table si_wave.members (
  id uuid primary key references public.profiles(id) on delete cascade,
  mode text not null default 'friendly' check(mode in ('friendly','romantic','both')),
  scope text not null default 'anywhere' check(scope in ('local','international','anywhere')),
  age integer not null check(age between 18 and 120),
  min_age integer not null check(min_age between 18 and 120),
  max_age integer not null check(max_age between min_age and 120),
  languages text[] not null check(cardinality(languages) between 1 and 12),
  country text check(country ~ '^[A-Z]{2}$'),
  lat numeric(4,1) check(lat between -90 and 90),
  lng numeric(4,1) check(lng between -180 and 180),
  radius integer not null check(radius in (25,50,100,150,250)),
  gender text check(gender in ('woman','man','nonbinary','another identity')),
  genders text[] not null check(genders <@ array['woman','man','nonbinary','another identity']),
  paused boolean not null default false,
  complete boolean not null default false,
  match_notices boolean not null default false,
  mutual_notices boolean not null default false,
  check((lat is null)=(lng is null)),
  check(scope<>'international' or country is not null),
  check(scope<>'local' or lat is not null)
);
create index si_wave_active on si_wave.members(mode,age) where complete and not paused;
create table si_wave.questions (
 id text primary key, category text not null, format text not null, options text[] not null
);
create table si_wave.answers (
 member uuid references si_wave.members(id) on delete cascade,
 question text references si_wave.questions(id),
 values text[] not null, labels text[] not null, hidden boolean not null,
 primary key(member,question)
);
create index si_wave_answer_frequency on si_wave.answers(question) where not hidden;
create table si_wave.actions (
 member uuid references si_wave.members(id) on delete cascade,
 target uuid references si_wave.members(id) on delete cascade,
 mode text not null check(mode in ('friendly','romantic')),
 saved boolean not null default false, dismissed boolean not null default false,
 interested boolean not null default false,
 primary key(member,target,mode), check(member<>target)
);
create table si_wave.notices (
 member uuid references si_wave.members(id) on delete cascade,
 target uuid references si_wave.members(id) on delete cascade,
 event text, reference uuid not null default gen_random_uuid(),
 primary key(member,target,event), unique(reference)
);
alter table si_wave.members enable row level security;
alter table si_wave.questions enable row level security;
alter table si_wave.answers enable row level security;
alter table si_wave.actions enable row level security;
alter table si_wave.notices enable row level security;
revoke all on all tables in schema si_wave from public, anon, authenticated;

-- Question catalog is populated from the same versioned bank as the client.
insert into si_wave.questions values
('lanes','interests','many',array['movies','shows','books','music','games','hobbies']),
('friendship','style','one',array['thrift store and a snack run','co-op on the couch','a long walk and a real talk','a spontaneous day trip','a quiet hang at home']),
('friendcheck','style','scale',array['strongly disagree','disagree','in the middle','agree','strongly agree']),
('humor','humor','many',array['deadpan one-liners','an absurdly specific callback','a terrible pun','a perfectly timed reaction image','silly physical comedy']),
('bits','humor','yes',array['yes','no','sometimes']),
('message','communication','either',array['a long voice note','a wall of texts','both']),
('plans','habits','either',array['a plan by Thursday','decide that morning','both']),
('movies','interests','favorites',array['Coherence (2013)','The Fall (2006)','The Fall (2024)','The Vast of Night (2019)','Jennifer’s Body (2009)','Coraline (2009)','Before Sunrise (1995)','Bottoms (2023)','The Goonies (1985)','Moonlight (2016)']),
('shows','interests','favorites',array['The OA (2016)','Station Eleven (2021)','Derry Girls (2018)','Yellowjackets (2021)','Twin Peaks (1990)','Severance (2022)','Freaks and Geeks (1999)','Abbott Elementary (2021)','Gravity Falls (2012)']),
('books','interests','favorites',array['Pretty Girls — Karin Slaughter','I Who Have Never Known Men — Jacqueline Harpman','The Last House on Needless Street — Catriona Ward','Home Before Dark — Riley Sager','Piranesi — Susanna Clarke','The Secret History — Donna Tartt','Octavia E. Butler','Shirley Jackson','Tana French']),
('music','interests','favorites',array['Ethel Cain','Japanese Breakfast','SZA','Turnstile','Fiona Apple','The Cranberries','Cocteau Twins','Paramore','Solange','Mitski']),
('games','interests','favorites',array['SOMA (2015)','Outer Wilds (2019)','The Outer Worlds (2019)','Night in the Woods (2017)','Stardew Valley (2016)','Portal 2 (2011)','Silent Hill 2 (2001)','Silent Hill 2 (2024)','Hades (2020)']),
('hobbies','interests','favorites',array['35 mm film photography','junk journaling','miniature room kits','mending vintage denim','mushroom photography','geocaching','restoring old handheld consoles','making polymer clay charms','library book sales']),
('odd-rewatch','interests','favorites',array['But I’m a Cheerleader (1999)','House (1977)','Drop Dead Gorgeous (1999)','The Craft (1996)','Perfect Blue (1997)','Velvet Goldmine (1998)']),
('odd-trip','style','one',array['a graveyard history tour','an estate sale with a ten-dollar limit','a map of the best gas station snacks','a tiny museum nobody talks about']),
('odd-collection','habits','yes',array['yes','no','sometimes']),
('odd-crafts','interests','favorites',array['linocut stamps','visible mending','cyanotype prints','needle felting','handmade zines','air-dry clay trinket dishes']),
('tv-hidden','interests','favorites',array['Halt and Catch Fire (2014)','Rectify (2013)','Lodge 49 (2018)','Somebody Somewhere (2022)','Reservation Dogs (2021)','The Leftovers (2014)']),
('tv-habit','habits','either',array['same couch, same time','watch separately and debrief','both']),
('tv-spoil','communication','scale',array['strongly disagree','disagree','in the middle','agree','strongly agree']),
('tv-animation','interests','favorites',array['Over the Garden Wall (2014)','Infinity Train (2019)','Steven Universe (2013)','BoJack Horseman (2014)','Scavengers Reign (2023)']),
('music-deep','interests','favorites',array['Dummy — Portishead','Preacher’s Daughter — Ethel Cain','The Miseducation of Lauryn Hill — Lauryn Hill','Disintegration — The Cure','Titanic Rising — Weyes Blood']),
('music-gigs','interests','favorites',array['Bikini Kill','Slowdive','The Mountain Goats','Caroline Polachek','Noname','Lucy Dacus','Alvvays']),
('music-share','communication','either',array['three specific tracks','a long playlist for later','both']),
('music-ritual','habits','yes',array['yes','no','sometimes']),
('retro-games','interests','favorites',array['The Sims 2 (2004)','SSX Tricky (2001)','Tony Hawk’s Underground (2003)','Katamari Damacy (2004)','Animal Crossing: Wild World (2005)','Pokémon Emerald (2004)']),
('retro-films','interests','favorites',array['Matilda (1996)','Matilda the Musical (2022)','The Pagemaster (1994)','Halloweentown (1998)','A Goofy Movie (1995)','The Princess Diaries (2001)']),
('retro-web','humor','many',array['glitter profile graphics','old forum signatures','the dramatic hamster clip','Badger Badger Badger','Homestar Runner']),
('retro-style','style','yes',array['yes','no','sometimes']),
('book-hidden','interests','favorites',array['We Have Always Lived in the Castle — Shirley Jackson','Fingersmith — Sarah Waters','The Vegetarian — Han Kang','My Sister, the Serial Killer — Oyinkan Braithwaite','The Employees — Olga Ravn','Mexican Gothic — Silvia Moreno-Garcia']),
('book-authors','interests','favorites',array['Tananarive Due','Gillian Flynn','Riley Sager','Carmen Maria Machado','N. K. Jemisin','Helen Oyeyemi']),
('book-hang','style','either',array['swap annotated paperbacks','read quietly together','both']),
('book-end','communication','scale',array['strongly disagree','disagree','in the middle','agree','strongly agree']),
('online-rabbits','interests','favorites',array['lost media archives','restoration videos','theme park history','internet mystery explainers','obsolete tech reviews','Wikipedia talk pages']),
('online-jokes','humor','many',array['an overly specific starter pack','a chaotic cooking clip','a screenshot with zero context','a niche fandom reference','a perfect animal reaction']),
('online-chat','communication','one',array['a steady little trickle','a burst once a week','mostly plans and updates','quiet until someone sends a gem']),
('online-games','interests','favorites',array['GeoGuessr','Connections (NYT)','Semantle','Gartic Phone','A Little to the Left (2022)']),
('little-support','style','many',array['bring food','listen without fixing it','offer a practical favor','send a distraction','check in the next morning']),
('little-reply','communication','scale',array['strongly disagree','disagree','in the middle','agree','strongly agree']),
('little-habit','habits','either',array['an early coffee before anyone’s awake','a late-night drive with the windows cracked','both']),
('little-hobbies','interests','favorites',array['a Sunday library trip','collaborative playlists','making tiny birthday cakes','saving seeds from the garden','a weekly crossword','birdwatching from the porch']);

create function si_wave.available(a uuid,b uuid) returns boolean
language sql stable set search_path='' as $$
  select a<>b and exists (
    select 1 from auth.users u
    where u.id=b and u.deleted_at is null and coalesce(u.banned_until,'-infinity')<=now()
  ) and not exists (
    select 1 from public.member_blocks where (blocker_id=a and blocked_id=b) or (blocker_id=b and blocked_id=a)
  ) and not exists (
    select 1 from public.nf_blocks where (blocker_id=a and blocked_id=b) or (blocker_id=b and blocked_id=a)
  )
$$;

create function si_wave.viewer() returns uuid language plpgsql stable set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null or not exists(select 1 from public.profiles p join auth.users u on u.id=p.id
   where p.id=uid and not u.is_anonymous and u.deleted_at is null and coalesce(u.banned_until,'-infinity')<=now())
 then raise exception 'Member sign-in required'; end if;
 return uid;
end $$;

create function si_wave.eligible(a si_wave.members,b si_wave.members,kind text) returns boolean
language sql stable set search_path='' as $$
 select a.complete and b.complete and not a.paused and not b.paused
  and ((kind='friendly' and a.mode in ('friendly','both') and b.mode in ('friendly','both'))
    or (kind='romantic' and a.mode in ('romantic','both') and b.mode in ('romantic','both')
      and (cardinality(a.genders)=0 or coalesce(b.gender=any(a.genders),false))
      and (cardinality(b.genders)=0 or coalesce(a.gender=any(b.genders),false))))
  and b.age between a.min_age and a.max_age and a.age between b.min_age and b.max_age
  and a.languages && b.languages
  and (a.scope<>'international' and b.scope<>'international' or
       a.country is not null and b.country is not null and a.country<>b.country)
  and (a.scope<>'local' and b.scope<>'local' or
       a.lat is not null and b.lat is not null and
       6371 * acos(least(1.0,greatest(-1.0,
         sin(radians(a.lat::double precision))*sin(radians(b.lat::double precision)) +
         cos(radians(a.lat::double precision))*cos(radians(b.lat::double precision))*
         cos(radians((b.lng-a.lng)::double precision))))) <=
       least(case when a.scope='local' then a.radius else 250 end, case when b.scope='local' then b.radius else 250 end))
  and si_wave.available(a.id,b.id)
$$;

create function public.si_wave_state() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('preferences',(select to_jsonb(m)-'id' from si_wave.members m where m.id=v.id),
  'answers',coalesce((select jsonb_object_agg(question,jsonb_build_object('values', labels,'hidden',hidden))
                      from si_wave.answers where member=v.id),'{}'::jsonb))
 from (select si_wave.viewer() id) v
$$;

create function public.si_wave_preferences(p jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare uid uuid:=si_wave.viewer();
begin
 if length(p::text)>3000 or p->>'mode' in ('romantic','both') and p->>'romantic_consent' is distinct from 'true'
 then raise exception 'Confirm romantic opt-in'; end if;
 insert into si_wave.members(id,mode,scope,age,min_age,max_age,languages,country,lat,lng,radius,gender,genders,paused,match_notices,mutual_notices)
 values(uid,p->>'mode',p->>'scope',(p->>'age')::int,(p->>'min_age')::int,(p->>'max_age')::int,
 array(select distinct lower(trim(x)) from jsonb_array_elements_text(p->'languages') x where x ~ '^[a-zA-Z]{2,3}$'),
 nullif(upper(p->>'country'),''),round((p->>'lat')::numeric,1),round((p->>'lng')::numeric,1),(p->>'radius')::int,
 nullif(p->>'gender',''),array(select distinct x from jsonb_array_elements_text(p->'genders') x),
 coalesce((p->>'paused')::boolean,false),coalesce((p->>'match_notices')::boolean,false),coalesce((p->>'mutual_notices')::boolean,false))
 on conflict(id) do update set mode=excluded.mode,scope=excluded.scope,age=excluded.age,min_age=excluded.min_age,max_age=excluded.max_age,
 languages=excluded.languages,country=excluded.country,lat=excluded.lat,lng=excluded.lng,radius=excluded.radius,
 gender=excluded.gender,genders=excluded.genders,paused=excluded.paused,match_notices=excluded.match_notices,mutual_notices=excluded.mutual_notices;
 -- Withdraw romantic interest when romantic participation is switched off.
 if p->>'mode'='friendly' then
   update si_wave.actions set interested=false where member=uid and mode='romantic' and interested;
 end if;
 delete from public.ah_notifications n using si_wave.notices w
 where w.reference=n.reference_id and w.member=uid and
 ((p->>'paused')::boolean or (w.event='wave_mutual' and not (p->>'mutual_notices')::boolean)
   or (w.event<>'wave_mutual' and not (p->>'match_notices')::boolean));
end $$;

create function si_wave.normalize(label text) returns text language sql immutable set search_path='' as $$
 select trim(regexp_replace(lower(translate(normalize(label,NFKC),'’‘“”‐‑–—', '''''""----')),
    '[[:space:]]+', ' ', 'g'))
$$;

create function public.si_wave_answer(p_question text,p_values text[],p_hidden boolean) returns void
language plpgsql security definer set search_path='' as $$
declare uid uuid:=si_wave.viewer(); q si_wave.questions; keys text[]; titles text[];
begin
 select * into strict q from si_wave.questions where id=p_question;
 if p_values is null or cardinality(p_values)>(case when q.format in ('many','favorites') then 8 else 1 end)
 or exists(select 1 from unnest(p_values) x where x is null or length(trim(x)) not between 1 and 100
   or x ~ '[[:cntrl:]]' or q.format<>'favorites' and not(x=any(q.options)))
 then raise exception 'Invalid answer'; end if;
 select array_agg(k order by k),array_agg(label order by k) into keys,titles from (
   select si_wave.normalize(x) k, min(trim(x)) label from unnest(p_values) x group by 1
 ) cleaned;
 insert into si_wave.answers values(uid,p_question,coalesce(keys,'{}'),coalesce(titles,'{}'),coalesce(p_hidden,false))
 on conflict(member,question) do update set values=excluded.values,labels=excluded.labels,hidden=excluded.hidden;
end $$;

create function public.si_wave_finish() returns void
language plpgsql security definer set search_path='' as $$
declare uid uuid:=si_wave.viewer();
begin
 if (select count(*) from si_wave.answers where member=uid and question in ('lanes','friendship','friendcheck','humor','bits','message','plans'))<7
 then raise exception 'Finish or skip the baseline questions first'; end if;
 update si_wave.members set complete=true where id=uid;
end $$;

create function si_wave.score(a uuid,b uuid) returns table(similarity integer, shared text[], uncommon text[])
language sql stable set search_path='' as $$
 with pairs as (
  select l.question, q.category,q.format,l.values lv,r.values rv,l.labels,q.options
   from si_wave.answers l join si_wave.answers r using(question) join si_wave.questions q on q.id=l.question
   where l.member=a and r.member=b and not l.hidden and not r.hidden
     and cardinality(l.values)>0 and cardinality(r.values)>0
 ), titles as (
  select distinct on (p.question,t.key) p.question, p.labels[t.ord::int] label,
   (select count(*) from si_wave.answers s join si_wave.members m on m.id=s.member
    where s.question=p.question and not s.hidden and m.complete and not m.paused and t.key=any(s.values)) frequency
  from pairs p cross join lateral unnest(p.lv) with ordinality t(key,ord)
  where p.format='favorites' and t.key=any(p.rv)
 ), ratings as (
  select category,
   case when format='scale' then 1-abs(array_position(options,labels[1])-
    (select ord from unnest(options) with ordinality o(value,ord) where si_wave.normalize(o.value)=rv[1]))/4.0
   when format='either' and ('both'=any(lv) or 'both'=any(rv)) then case when lv=rv then 1 else .5 end
   else coalesce((select sum(case when format='favorites' and exists(select 1 from titles t where t.question=p.question and
    si_wave.normalize(t.label)=v and t.frequency<=3) then 1.25 else 1 end) from unnest(lv) v where v=any(rv)),0)
    / greatest(1,(select count(*) from (select unnest(lv) union select unnest(rv)) u)) end value
   from pairs p
 ), groups as (
  select category, avg(least(1,value)) value,
  case category when 'interests' then 40 when 'style' then 25 when 'humor' then 15
   when 'communication' then 15 else 5 end weight from ratings group by category
 )
 select round(100*(sum(value*weight)+(100-sum(weight))*.4)/100)::int,
  array(select label from titles order by frequency,label limit 8),
  array(select label from titles where frequency<=3 order by frequency,label limit 4)
 from groups having count(*)>=3 and (select count(*) from pairs)>=4
$$;

create function si_wave.results(uid uuid, kind text, only_target uuid default null)
returns table(id uuid,username text,avatar text,similarity int,shared text[],uncommon text[],saved boolean,interested boolean,mutual boolean)
language sql stable set search_path='' as $$
 select b.id,p.username,p.avatar_url,s.similarity,s.shared,s.uncommon,coalesce(m.saved,false),
   coalesce(m.interested,false),coalesce(m.interested and other.interested and not other.dismissed,false)
 from si_wave.members a join si_wave.members b on b.id<>a.id
 join public.profiles p on p.id=b.id
 left join si_wave.actions m on m.member=a.id and m.target=b.id and m.mode=kind
 left join si_wave.actions other on other.member=b.id and other.target=a.id and other.mode=kind
 cross join lateral si_wave.score(a.id,b.id) s
 where a.id=uid and (only_target is null or b.id=only_target) and not coalesce(m.dismissed,false)
 and si_wave.eligible(a,b,kind) and s.similarity>=45
 order by coalesce(m.saved,false) desc,s.similarity desc,b.id
 limit 40
$$;

create function si_wave.notice(a uuid,b uuid,event_name text) returns void
language plpgsql set search_path='' as $$
declare ref uuid;
begin
 insert into si_wave.notices(member,target,event) values(a,b,event_name) on conflict do nothing returning reference into ref;
 if ref is not null then
   insert into public.ah_notifications(recipient_id,event_type,reference_id) values(a,event_name,ref);
 end if;
end $$;

create function public.si_wave_matches(p_mode text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=si_wave.viewer(); output jsonb;
begin
 with ranked as (select * from si_wave.results(uid,p_mode))
 select coalesce(jsonb_agg(to_jsonb(ranked)),'[]'::jsonb) into output from ranked;
 -- Refresh notices for both opted-in sides when results are calculated.
 perform si_wave.notice(recipient,peer,case p_mode when 'friendly' then 'wave_friendly' else 'wave_romantic' end)
 from jsonb_array_elements(output) item cross join lateral (
   values(uid,(item->>'id')::uuid),((item->>'id')::uuid,uid)
 ) pair(recipient,peer) join si_wave.members m on m.id=pair.recipient
 where m.match_notices and not exists(select 1 from si_wave.actions x where x.member=recipient and x.target=peer and x.mode=p_mode and x.dismissed)
 order by recipient,peer;
 return output;
end $$;

create function public.si_wave_action(p_target uuid,p_mode text,p_action text,p_value boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare uid uuid:=si_wave.viewer(); mutual boolean;
begin
 if p_action is null or p_action not in ('saved','dismissed','interested') or p_value is null
 then raise exception 'Invalid action'; end if;
 if not exists(select 1 from si_wave.results(uid,p_mode,p_target)) then raise exception 'Match unavailable'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(least(uid,p_target)::text||':'||greatest(uid,p_target)::text||':'||p_mode,0));
 insert into si_wave.actions(member,target,mode) values(uid,p_target,p_mode) on conflict do nothing;
 update si_wave.actions set saved=case when p_action='saved' then p_value else saved end,
 dismissed=case when p_action='dismissed' then p_value else dismissed end,
 interested=case when p_action='interested' then p_value when p_action='dismissed' and p_value then false else interested end
 where member=uid and target=p_target and mode=p_mode;
 select coalesce((select r.mutual from si_wave.results(uid,p_mode,p_target) r),false) into mutual;
 if mutual and p_action='interested' then
  perform si_wave.notice(m.id,case when m.id=uid then p_target else uid end,'wave_mutual')
  from si_wave.members m where m.id in(uid,p_target) and m.mutual_notices order by m.id;
 end if;
 return mutual;
end $$;

create function public.si_wave_disable() returns void
language sql security definer set search_path='' as $$
 delete from si_wave.members where id=si_wave.viewer()
$$;

create function si_wave.cleanup_notice() returns trigger language plpgsql set search_path='' as $$
begin
 delete from public.ah_notifications where recipient_id=old.member and reference_id=old.reference and event_type=old.event;
 return old;
end $$;
create trigger si_wave_clean_notice after delete on si_wave.notices for each row execute function si_wave.cleanup_notice();

create function public.si_wave_discover(p_tab text,p_query text,p_offset integer) returns table(id uuid,username text,avatar text)
language sql stable security definer set search_path='' as $$
 select p.id,p.username,p.avatar_url from public.profiles p cross join (select si_wave.viewer() id) v
 where si_wave.available(v.id,p.id)
 and (p_tab<>'new' or p.created_at>now()-interval '30 days')
 and (p_tab<>'suggested' or not exists(select 1 from public.friendships f where
      (f.requester_id=v.id and f.recipient_id=p.id) or (f.requester_id=p.id and f.recipient_id=v.id)))
 and (p_query='' or position(lower(left(p_query,40)) in lower(p.username))>0)
 order by case when p_tab='suggested' then (
  select count(*) from public.friendships mine join public.friendships theirs
  on (case when mine.requester_id=v.id then mine.recipient_id else mine.requester_id end)=
     (case when theirs.requester_id=p.id then theirs.recipient_id else theirs.requester_id end)
  where mine.status='accepted' and theirs.status='accepted' and v.id in(mine.requester_id,mine.recipient_id)
  and p.id in(theirs.requester_id,theirs.recipient_id)) end desc nulls last,
 case when p_tab in ('suggested','new') then p.created_at end desc,p.username,p.id
 limit 25 offset greatest(0,least(1000,p_offset))
$$;

-- Preserve the already-deployed activity event types while adding three rows to its event vocabulary.
do $$
declare expr text;
begin
 select pg_get_expr(conbin,conrelid) into strict expr from pg_constraint
 where conrelid='public.ah_notifications'::regclass and conname='ah_notifications_event_type_check';
 alter table public.ah_notifications drop constraint ah_notifications_event_type_check;
 execute 'alter table public.ah_notifications add constraint ah_notifications_event_type_check check (('||expr||
  ') or event_type in (''wave_friendly'',''wave_romantic'',''wave_mutual''))';
end $$;

revoke all on all functions in schema si_wave from public, anon, authenticated;
revoke all on function public.si_wave_state(), public.si_wave_preferences(jsonb),
 public.si_wave_answer(text,text[],boolean), public.si_wave_finish(), public.si_wave_matches(text),
 public.si_wave_action(uuid,text,text,boolean), public.si_wave_disable(),public.si_wave_discover(text,text,integer)
 from public, anon, authenticated;
grant execute on function public.si_wave_state(), public.si_wave_preferences(jsonb),
 public.si_wave_answer(text,text[],boolean), public.si_wave_finish(), public.si_wave_matches(text),
 public.si_wave_action(uuid,text,text,boolean), public.si_wave_disable(),public.si_wave_discover(text,text,integer)
 to authenticated;
commit;
