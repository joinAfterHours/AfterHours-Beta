-- Fonts stay in the private Studio bucket and follow the profile's existing friend access.
update storage.buckets
set allowed_mime_types = array_append(allowed_mime_types, 'font/woff2')
where id = 'si-studio-media' and not ('font/woff2' = any(allowed_mime_types));

create schema if not exists si_studio_private;
revoke all on schema si_studio_private from public;
grant usage on schema si_studio_private to authenticated;

create or replace function si_studio_private.si_can_read_published_font(object_name text)
returns boolean
language sql stable security definer
set search_path to ''
as $$
  select auth.uid() is not null
    and object_name ~ '^[a-f0-9-]+/[a-f0-9-]+\.woff2$'
    and exists (
      select 1 from public.profiles p
      where p.id::text = split_part(object_name, '/', 1)
        and public.are_friends(p.id)
        and object_name in (
          p.customization->'studioStyle'->'uploadedFonts'->>'nameFont',
          p.customization->'studioStyle'->'uploadedFonts'->>'headingFont',
          p.customization->'studioStyle'->'uploadedFonts'->>'bodyFont'
        )
    );
$$;
revoke all on function si_studio_private.si_can_read_published_font(text) from public;
grant execute on function si_studio_private.si_can_read_published_font(text) to authenticated;
create policy "studio font published friend read"
on storage.objects for select to authenticated
using (bucket_id = 'si-studio-media' and si_studio_private.si_can_read_published_font(name));
