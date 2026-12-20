begin;

-- Private, account-level presence. No direct client access to this table.
create table if not exists public.si_member_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'Online' check (status in ('Online','Away','Do not disturb','Custom','Invisible')),
  message text not null default '' check (char_length(message) <= 160),
  last_seen timestamptz not null default now()
);
alter table public.si_member_presence enable row level security;
revoke all on public.si_member_presence from public, anon, authenticated;

-- Explicit status changes update the account; a heartbeat never overwrites it.
-- The local selection seeds the account only if it has no existing record.
create or replace function public.si_sync_presence(
  p_status text default null,
  p_message text default null,
  p_initial_status text default 'Online',
  p_initial_message text default ''
) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  own public.si_member_presence%rowtype;
  friends jsonb;
begin
  if me is null then raise exception 'Authentication required'; end if;
  if p_status is not null and p_status not in ('Online','Away','Do not disturb','Custom','Invisible') then
    raise exception 'Invalid status';
  end if;
  if p_status = 'Custom' and btrim(coalesce(p_message,'')) = '' then
    raise exception 'Enter a custom status message';
  end if;
  if p_initial_status is null or p_initial_status not in ('Online','Away','Do not disturb','Custom','Invisible')
      or (p_initial_status = 'Custom' and btrim(coalesce(p_initial_message,'')) = '') then
    p_initial_status := 'Online';
  end if;
  insert into public.si_member_presence(user_id,status,message,last_seen)
  values(me,coalesce(p_status,p_initial_status),left(coalesce(p_message,p_initial_message,''),160),now())
  on conflict (user_id) do update set
    status = coalesce(p_status,si_member_presence.status),
    message = case when p_status is null then si_member_presence.message else left(coalesce(p_message,''),160) end,
    last_seen = now()
  returning * into own;

  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', pr.id,
    'username', pr.username,
    'status', case when mp.status = 'Online' and mp.last_seen < now() - interval '2 minutes' then 'Offline' else mp.status end,
    'message', case when mp.status in ('Away','Custom') then mp.message else '' end
  )), '[]'::jsonb) into friends
  from public.si_member_presence mp
  join public.profiles pr on pr.id = mp.user_id
  where mp.status <> 'Invisible' and mp.user_id <> me and exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = me and f.recipient_id = mp.user_id)
        or (f.recipient_id = me and f.requester_id = mp.user_id))
  );
  return jsonb_build_object('own',jsonb_build_object('status',own.status,'away',own.message),'friends',friends);
end;
$$;
revoke all on function public.si_sync_presence(text,text,text,text) from public, anon;
grant execute on function public.si_sync_presence(text,text,text,text) to authenticated;
commit;
