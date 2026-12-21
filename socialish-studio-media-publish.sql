-- Only friends authorized by the existing profile access function may read published media.
create or replace function public.si_can_read_published_media(object_name text)
returns boolean language sql stable security definer set search_path = ''
as $$
 select exists (
 select 1 from public.profiles p
 where p.id::text = split_part(object_name,'/',1)
 and auth.uid() is not null
 and public.are_friends(p.id)
 and (
 p.customization->'studioStyle'->>'wallpaperPath'=object_name
 or exists (
 select 1 from jsonb_array_elements(case when jsonb_typeof(p.customization->'studioStyle'->'sections')='array' then p.customization->'studioStyle'->'sections' else '[]'::jsonb end) s
 cross join lateral jsonb_array_elements(case when jsonb_typeof(p.customization->'studioStyle'->'sectionContent'->(s->>'id'))='array' then p.customization->'studioStyle'->'sectionContent'->(s->>'id') else '[]'::jsonb end) b
 where s->>'visible' is distinct from 'false'
 and b->>'type' in ('photos','video')
 and jsonb_typeof(b->'paths')='array'
 and (b->'paths') ? object_name
 )
 ));
$$;
revoke all on function public.si_can_read_published_media(text) from public;
grant execute on function public.si_can_read_published_media(text) to authenticated;
drop policy if exists "studio media published friend read" on storage.objects;
create policy "studio media published friend read" on storage.objects for select to authenticated
using (bucket_id='si-studio-media' and public.si_can_read_published_media(name));
