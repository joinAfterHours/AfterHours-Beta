-- Profile studio phase 1. Additive migration; existing profiles.customization remains unchanged.
begin;
create table if not exists public.si_profile_studio_drafts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version integer not null default 1 check (schema_version > 0),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object' and octet_length(settings::text) <= 262144),
  updated_at timestamptz not null default now()
);
create table if not exists public.si_profile_studio_layouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  schema_version integer not null default 1 check (schema_version > 0),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object' and octet_length(settings::text) <= 262144),
  updated_at timestamptz not null default now()
);
create index if not exists si_profile_studio_layouts_owner_idx on public.si_profile_studio_layouts(user_id);
alter table public.si_profile_studio_drafts enable row level security;
alter table public.si_profile_studio_layouts enable row level security;
revoke all on public.si_profile_studio_drafts, public.si_profile_studio_layouts from public, anon, authenticated;
grant select, insert, update, delete on public.si_profile_studio_drafts, public.si_profile_studio_layouts to authenticated;
drop policy if exists si_drafts_owner on public.si_profile_studio_drafts;
create policy si_drafts_owner on public.si_profile_studio_drafts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists si_layouts_owner on public.si_profile_studio_layouts;
create policy si_layouts_owner on public.si_profile_studio_layouts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- Clients must set updated_at when updating. Store validated styling only, not
-- account details, private messages, signed media URLs or inline image bytes.
commit;
