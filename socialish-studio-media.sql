-- Private studio assets. Owner-only until an explicit publication policy is implemented.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('si-studio-media','si-studio-media',false,20971520,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm'])
on conflict (id) do nothing;
drop policy if exists "studio media owner read" on storage.objects;
create policy "studio media owner read" on storage.objects for select to authenticated using (bucket_id='si-studio-media' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "studio media owner insert" on storage.objects;
create policy "studio media owner insert" on storage.objects for insert to authenticated with check (bucket_id='si-studio-media' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "studio media owner delete" on storage.objects;
create policy "studio media owner delete" on storage.objects for delete to authenticated using (bucket_id='si-studio-media' and (storage.foldername(name))[1]=auth.uid()::text);
