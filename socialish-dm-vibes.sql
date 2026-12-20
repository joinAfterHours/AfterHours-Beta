begin;
create table if not exists public.si_dm_vibes (
 conversation_id uuid not null references public.ah_conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 color text not null default '#e98269' check(color ~ '^#[0-9a-fA-F]{6}$'),
 bg text not null default 'plain' check(bg in ('plain','glow','stars','grid')),
 bubble text not null default 'soft' check(bubble in ('soft','round','classic')),
 nickname text not null default '' check(char_length(nickname)<=40),
 updated_at timestamptz not null default now(),
 primary key(conversation_id,user_id)
);
alter table public.si_dm_vibes enable row level security;
revoke all on public.si_dm_vibes from public,anon,authenticated;

-- Initial local preferences can seed the account once, never overwrite a saved theme.
create or replace function public.si_get_dm_vibe(target_conversation uuid,initial_vibe jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare own public.si_dm_vibes%rowtype;
begin
 if auth.uid() is null or not coalesce(public.si_dm_photo_member(target_conversation),false) then raise exception 'Conversation unavailable'; end if;
 if initial_vibe is not null then
  insert into public.si_dm_vibes(conversation_id,user_id,color,bg,bubble,nickname)
  values(target_conversation,auth.uid(),
   case when (initial_vibe->>'color') ~ '^#[0-9a-fA-F]{6}$' then lower(initial_vibe->>'color') else '#e98269' end,
   case when (initial_vibe->>'bg') in ('plain','glow','stars','grid') then initial_vibe->>'bg' else 'plain' end,
   case when (initial_vibe->>'bubble') in ('soft','round','classic') then initial_vibe->>'bubble' else 'soft' end,
   left(btrim(coalesce(initial_vibe->>'nickname','')),40))
  on conflict(conversation_id,user_id) do nothing;
 end if;
 select * into own from public.si_dm_vibes where conversation_id=target_conversation and user_id=auth.uid();
 return jsonb_build_object('color',coalesce(own.color,'#e98269'),'bg',coalesce(own.bg,'plain'),
 'bubble',coalesce(own.bubble,'soft'),'nickname',coalesce(own.nickname,''),'saved',own.user_id is not null);
end;
$$;

create or replace function public.si_set_dm_vibe(target_conversation uuid,p_color text,p_bg text,p_bubble text,p_nickname text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare own public.si_dm_vibes%rowtype;
begin
 if auth.uid() is null or not coalesce(public.si_dm_photo_member(target_conversation),false) then raise exception 'Conversation unavailable'; end if;
 if p_color is null or p_color !~ '^#[0-9a-fA-F]{6}$' or p_bg is null or p_bg not in ('plain','glow','stars','grid')
 or p_bubble is null or p_bubble not in ('soft','round','classic') or char_length(btrim(coalesce(p_nickname,'')))>40 then raise exception 'Invalid customization'; end if;
 insert into public.si_dm_vibes(conversation_id,user_id,color,bg,bubble,nickname)
 values(target_conversation,auth.uid(),lower(p_color),p_bg,p_bubble,btrim(coalesce(p_nickname,'')))
 on conflict(conversation_id,user_id) do update set color=excluded.color,bg=excluded.bg,bubble=excluded.bubble,nickname=excluded.nickname,updated_at=now()
 returning * into own;
 return jsonb_build_object('color',own.color,'bg',own.bg,'bubble',own.bubble,'nickname',own.nickname);
end;
$$;

revoke all on function public.si_get_dm_vibe(uuid,jsonb),public.si_set_dm_vibe(uuid,text,text,text,text) from public,anon;
grant execute on function public.si_get_dm_vibe(uuid,jsonb),public.si_set_dm_vibe(uuid,text,text,text,text) to authenticated;
commit;
