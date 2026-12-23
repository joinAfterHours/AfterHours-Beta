begin;
create table if not exists public.si_push_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 enabled boolean not null default false,
 messages boolean not null default true,
 message_requests boolean not null default true,
 friend_requests boolean not null default true,
 accepted_requests boolean not null default true,
 reactions boolean not null default true,
 comments boolean not null default true,
 mentions boolean not null default true,
 ask_questions boolean not null default true,
 ask_answers boolean not null default true,
 local_tea boolean not null default false
);
alter table public.si_push_preferences enable row level security;
create policy si_push_preferences_own on public.si_push_preferences for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
create table if not exists public.si_push_subscriptions (
 endpoint text primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 p256dh text not null,
 auth_secret text not null,
 created_at timestamptz not null default now()
);
alter table public.si_push_subscriptions enable row level security;
revoke all on public.si_push_subscriptions from anon, authenticated;
-- Subscription writes must use an authenticated, server-side endpoint.
commit;
