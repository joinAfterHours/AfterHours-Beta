create table if not exists public.ah_local_settings (
  member_id uuid primary key references auth.users(id) on delete cascade,
  state text not null default 'Nationwide' check (char_length(trim(state)) between 1 and 40),
  city text not null default '' check (char_length(city) <= 120),
  updated_at timestamptz not null default now()
);
alter table public.ah_local_settings enable row level security;
revoke all on public.ah_local_settings from public, anon, authenticated;
grant select, insert, update on public.ah_local_settings to authenticated;
create policy ah_local_settings_owner on public.ah_local_settings
  for all to authenticated using ((select auth.uid()) = member_id)
  with check ((select auth.uid()) = member_id);
