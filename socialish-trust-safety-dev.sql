create table si_internal.policy_versions (
 kind text not null check(kind in ('terms','guidelines','privacy')),
 version text not null, approved_at timestamptz not null, primary key(kind,version)
);
create table si_internal.policy_acceptances (
 member_id uuid references auth.users(id) on delete cascade,
 kind text not null, version text not null, accepted_at timestamptz not null default now(),
 primary key(member_id,kind,version), foreign key(kind,version) references si_internal.policy_versions(kind,version)
);
create table si_internal.safety_reports (
 id uuid primary key default gen_random_uuid(), reporter uuid,
 subject uuid, kind text not null, target uuid not null,
 category text not null, details text not null,
 state text not null default 'pending' check(state in ('pending','resolved')),
 created_at timestamptz not null default now(),
 unique(reporter,kind,target)
);
create table si_internal.safety_actions (
 id uuid primary key default gen_random_uuid(), report uuid not null references si_internal.safety_reports(id),
 actor uuid not null, subject uuid, action text not null, note text not null, created_at timestamptz not null default now()
);
create table si_internal.safety_appeals (
 action uuid primary key references si_internal.safety_actions(id), member uuid, reason text not null,
 created_at timestamptz not null default now()
);
alter table si_internal.policy_versions enable row level security;
alter table si_internal.policy_acceptances enable row level security;
alter table si_internal.safety_reports enable row level security;
alter table si_internal.safety_actions enable row level security;
alter table si_internal.safety_appeals enable row level security;
revoke all on si_internal.policy_versions,si_internal.policy_acceptances,si_internal.safety_reports,si_internal.safety_actions,si_internal.safety_appeals from public,anon,authenticated;

create function si_internal.is_safety_owner() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users where id=auth.uid() and raw_app_meta_data->'socialish_safety_owner'='true'::jsonb)
 and exists(select 1 from auth.sessions where user_id=auth.uid() and id::text=auth.jwt()->>'session_id');
$$;
revoke all on function si_internal.is_safety_owner() from public,anon,authenticated;

create function public.si_safety_report(p_kind text,p_target uuid,p_category text,p_details text)
returns void language plpgsql security definer set search_path='' as $$
declare viewer uuid:=auth.uid(); subject_id uuid;
begin
 if viewer is null or not exists(select 1 from auth.sessions where user_id=viewer and id::text=auth.jwt()->>'session_id') then raise exception 'Sign in required'; end if;
 if p_category is null or p_category not in ('explicit imagery','exploitation','harassment','doxxing','underage account','spam','other') or char_length(coalesce(p_details,''))>500 then raise exception 'Invalid report'; end if;
 case p_kind
 when 'profile' then
  select id into subject_id from public.profiles where id=p_target and public.ah_wall_not_blocked(id);
 when 'post' then
  select author_id into subject_id from public.ah_wall_posts where id=p_target and public.ah_wall_can_access(wall_owner_id,false) and public.ah_wall_not_blocked(author_id);
 when 'comment' then
  select c.author_id into subject_id from public.ah_wall_comments c join public.ah_wall_posts p on p.id=c.post_id
  where c.id=p_target and public.ah_wall_can_access(p.wall_owner_id,false) and public.ah_wall_not_blocked(c.author_id) and public.ah_wall_not_blocked(p.author_id);
 when 'message' then
  select m.sender_id into subject_id from public.ah_messages m
  where m.id=p_target and m.deleted_at is null and exists(select 1 from public.ah_get_messages(m.conversation_id) q where q.id=m.id);
 when 'ask me' then
  select sender_id into subject_id from public.nf_questions where id=p_target and recipient_id=viewer;
 else raise exception 'Content unavailable';
 end case;
 if subject_id is null or subject_id=viewer then raise exception 'Content unavailable'; end if;
 insert into si_internal.safety_reports(reporter,subject,kind,target,category,details)
 values(viewer,subject_id,p_kind,p_target,p_category,coalesce(trim(p_details),'')) on conflict do nothing;
end; $$;

create function public.si_safety_review() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not si_internal.is_safety_owner() then raise exception 'Owner access required'; end if;
 return jsonb_build_object(
 'reports', (select coalesce(jsonb_agg(to_jsonb(r)-'reporter'-'subject'),'[]'::jsonb) from (select * from si_internal.safety_reports order by (state='pending') desc,created_at desc limit 100) r),
 'actions',(select coalesce(jsonb_agg(to_jsonb(a)-'actor'-'subject'),'[]'::jsonb) from (select * from si_internal.safety_actions order by created_at desc limit 100) a),
 'appeals',(select coalesce(jsonb_agg(to_jsonb(a)-'member'),'[]'::jsonb) from (select * from si_internal.safety_appeals order by created_at desc limit 100) a));
end; $$;

create function public.si_safety_resolve(p_report uuid,p_action text,p_note text) returns void
language plpgsql security definer set search_path='' as $$
declare r si_internal.safety_reports;
begin
 if not si_internal.is_safety_owner() then raise exception 'Owner access required'; end if;
 if p_action is null or p_action not in ('dismiss','warning','remove content') or char_length(coalesce(trim(p_note),'')) not between 1 and 500 then raise exception 'Invalid resolution'; end if;
 select * into r from si_internal.safety_reports where id=p_report and state='pending' for update;
 if not found then raise exception 'Report unavailable'; end if;
 if p_action='remove content' then
  case r.kind
   when 'post' then delete from public.ah_wall_posts where id=r.target and author_id=r.subject;
   when 'comment' then delete from public.ah_wall_comments where id=r.target and author_id=r.subject;
   when 'message' then update public.ah_messages set body='',attachment_path=null,deleted_at=now() where id=r.target and sender_id=r.subject;
   when 'ask me' then update public.nf_questions set status='dismissed',answer=null where id=r.target and sender_id=r.subject;
   else raise exception 'Removal unavailable for this report type';
  end case;
  if not found then raise exception 'Content unavailable'; end if;
 end if;
 insert into si_internal.safety_actions(report,actor,subject,action,note) values(r.id,auth.uid(),r.subject,p_action,trim(p_note));
 update si_internal.safety_reports set state='resolved' where id=r.id;
end; $$;

create function public.si_safety_my_actions() returns table(id uuid,action text,note text,created_at timestamptz,appealed boolean)
language sql stable security definer set search_path='' as $$
 select a.id,a.action,a.note,a.created_at,(p.action is not null) from si_internal.safety_actions a
 left join si_internal.safety_appeals p on p.action=a.id
 where a.subject=auth.uid() and a.action<>'dismiss'
 and exists(select 1 from auth.sessions where user_id=auth.uid() and id::text=auth.jwt()->>'session_id')
 order by a.created_at desc limit 100;
$$;
create function public.si_safety_appeal(p_action uuid,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if char_length(coalesce(trim(p_reason),'')) not between 1 and 500 or
 not exists(select 1 from public.si_safety_my_actions() a where a.id=p_action and not a.appealed)
 then raise exception 'Appeal unavailable'; end if;
 insert into si_internal.safety_appeals(action,member,reason) values(p_action,auth.uid(),trim(p_reason)) on conflict do nothing;
end; $$;

revoke all on function public.si_safety_report(text,uuid,text,text),public.si_safety_review(),public.si_safety_resolve(uuid,text,text),public.si_safety_my_actions(),public.si_safety_appeal(uuid,text) from public,anon;
grant execute on function public.si_safety_report(text,uuid,text,text),public.si_safety_review(),public.si_safety_resolve(uuid,text,text),public.si_safety_my_actions(),public.si_safety_appeal(uuid,text) to authenticated;

create function public.si_dev_delete_objects(p_member uuid) returns table(bucket text,path text)
language sql stable security definer set search_path='' as $$
 select o.bucket_id,o.name from storage.objects o
 where exists(select 1 from auth.users where id=p_member and raw_app_meta_data->'socialish_disposable'='true'::jsonb)
 and (o.owner_id=p_member::text or o.owner=p_member or
 (o.bucket_id in ('profile-images','ah-wall-media') and split_part(o.name,'/',1)=p_member::text))
 order by o.bucket_id,o.name limit 1000;
$$;
create function public.si_dev_delete_account(p_member uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from auth.users where id=p_member and raw_app_meta_data->'socialish_disposable'='true'::jsonb for update;
 if not found then raise exception 'Disposable account required'; end if;
 if exists(select 1 from public.si_dev_delete_objects(p_member)) then raise exception 'Storage cleanup incomplete'; end if;
 delete from public.nf_reports where reporter_id=p_member or question_id in
 (select id from public.nf_questions where sender_id=p_member or recipient_id=p_member);
 update public.ah_messages set attachment_path=null where sender_id=p_member;
 update si_internal.safety_reports set reporter=null,details='' where reporter=p_member;
 update si_internal.safety_reports set subject=null,details='' where subject=p_member;
 update si_internal.safety_actions set subject=null,note='' where subject=p_member;
 update si_internal.safety_appeals set member=null,reason='' where member=p_member;
 delete from auth.users where id=p_member;
end; $$;
revoke all on function public.si_dev_delete_objects(uuid),public.si_dev_delete_account(uuid) from public,anon,authenticated;
grant execute on function public.si_dev_delete_objects(uuid),public.si_dev_delete_account(uuid) to service_role;

create function public.si_accept_current_policies(p_terms text,p_guidelines text,p_adult boolean)
returns void language plpgsql security definer set search_path='' as $$
declare viewer uuid:=auth.uid();
begin
 if p_adult is distinct from true or not exists(select 1 from auth.sessions where user_id=viewer and id::text=auth.jwt()->>'session_id') then raise exception 'Adult attestation and sign-in required'; end if;
 if p_terms is null or p_guidelines is null or
 p_terms is distinct from (select version from si_internal.policy_versions where kind='terms' and approved_at<=now() order by approved_at desc,version desc limit 1) or
 p_guidelines is distinct from (select version from si_internal.policy_versions where kind='guidelines' and approved_at<=now() order by approved_at desc,version desc limit 1)
 then raise exception 'Approved policies unavailable or changed'; end if;
 insert into si_internal.policy_acceptances(member_id,kind,version)
 values(viewer,'terms',p_terms),(viewer,'guidelines',p_guidelines) on conflict do nothing;
end; $$;
revoke all on function public.si_accept_current_policies(text,text,boolean) from public,anon;
grant execute on function public.si_accept_current_policies(text,text,boolean) to authenticated;
