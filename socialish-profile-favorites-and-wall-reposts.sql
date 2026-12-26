-- Preserve the existing profile access boundary and return only displayable favorites.
create or replace function public.get_friend_profile(target uuid)
returns table(id uuid, username text, display_name text, bio text, customization jsonb)
language sql security definer set search_path to ''
as $$
  select p.id, p.username, p.display_name,
    case when p.customization->>'hideAbout' = 'true' then '' else p.bio end,
    (coalesce(p.customization, '{}'::jsonb) - 'friendOrder' - 'topFriendIds' - 'visibleFavorites') ||
      jsonb_build_object('visibleFavorites', case when p.customization->>'hideFriends' = 'true'
        then '[]'::jsonb else coalesce((
          select jsonb_agg(jsonb_build_object('id', member.id, 'display_name', member.display_name)
                           order by choice.first_position)
          from (
            select item.value, min(item.position) as first_position
            from jsonb_array_elements_text(case when jsonb_typeof(p.customization->'friendOrder') = 'array'
              then p.customization->'friendOrder' else '[]'::jsonb end)
              with ordinality as item(value, position)
            where item.position <= 4
            group by item.value
          ) choice
          join public.profiles member on member.id::text = choice.value
          where (member.id = auth.uid() or public.are_friends(member.id))
            and exists (
              select 1 from public.friendships f
              where f.status = 'accepted' and
                ((f.requester_id = p.id and f.recipient_id = member.id) or
                 (f.recipient_id = p.id and f.requester_id = member.id))
            )
            and not exists (
              select 1 from public.member_blocks b
              where (b.blocker_id = p.id and b.blocked_id = member.id) or
                    (b.blocker_id = member.id and b.blocked_id = p.id)
            )
        ), '[]'::jsonb) end)
  from public.profiles p
  where p.id = target and public.are_friends(target);
$$;

-- Keep the original reference private. The wall row holds only the new commentary.
create table if not exists public.si_wall_reposts (
  repost_id uuid primary key references public.ah_wall_posts(id) on delete cascade,
  original_id uuid references public.ah_wall_posts(id) on delete set null
);
create index if not exists si_wall_reposts_original_idx on public.si_wall_reposts(original_id);
alter table public.si_wall_reposts enable row level security;
revoke all on table public.si_wall_reposts from public, anon, authenticated;

create or replace function public.si_repost_to_profile(original_post uuid, commentary text default '')
returns uuid
language plpgsql security definer set search_path to ''
as $$
declare
  caller uuid := auth.uid();
  source public.ah_wall_posts%rowtype;
  source_id uuid;
  repost uuid;
  note text := btrim(coalesce(commentary, ''));
begin
  if caller is null or not public.ah_wall_can_access(caller, true) then
    raise exception 'Sign in to repost.';
  end if;
  if char_length(note) > 5000 then
    raise exception 'Commentary is too long.';
  end if;
  select * into source from public.ah_wall_posts where id = original_post;
  if not found or not coalesce(public.ah_wall_can_access(source.wall_owner_id, false)
    and public.ah_wall_not_blocked(source.author_id), false) then
    raise exception 'This post is unavailable or private.';
  end if;

  select original_id into source_id from public.si_wall_reposts where repost_id = original_post;
  if not found then source_id := original_post; end if;

  select * into source from public.ah_wall_posts where id = source_id for key share;
  if not found or not coalesce(public.ah_wall_can_access(source.wall_owner_id, false)
    and public.ah_wall_not_blocked(source.author_id), false) then
    raise exception 'The original post is unavailable or private.';
  end if;

  insert into public.ah_wall_posts (author_id, wall_owner_id, body, media_layout)
  values (caller, caller, note, 'collage') returning id into repost;
  insert into public.si_wall_reposts (repost_id, original_id) values (repost, source_id);
  return repost;
end;
$$;

create or replace function public.si_read_wall_reposts(post_ids uuid[])
returns table(repost_id uuid, original_id uuid, original_author text, original_username text,
              original_body text, original_layout text)
language sql stable security definer set search_path to ''
as $$
  select r.repost_id, source.id, author.display_name, author.username, source.body, source.media_layout
  from public.si_wall_reposts r
  join public.ah_wall_posts repost on repost.id = r.repost_id
  left join public.ah_wall_posts source on source.id = r.original_id
    and public.ah_wall_can_access(source.wall_owner_id, false)
    and public.ah_wall_not_blocked(source.author_id)
  left join public.profiles author on author.id = source.author_id
  where r.repost_id = any((post_ids)[1:50])
    and public.ah_wall_can_access(repost.wall_owner_id, false)
    and public.ah_wall_not_blocked(repost.author_id);
$$;

revoke execute on function public.si_repost_to_profile(uuid, text) from public, anon;
revoke execute on function public.si_read_wall_reposts(uuid[]) from public, anon;
grant execute on function public.si_repost_to_profile(uuid, text) to authenticated;
grant execute on function public.si_read_wall_reposts(uuid[]) to authenticated;
