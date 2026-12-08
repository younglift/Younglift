-- 0008: stop anyone from listing every file in the public "media" bucket.
-- The bucket is public, so photos still open by their URL without any SELECT policy.
-- The old "public read" policy also let any visitor list all files (Supabase security advisor warning),
-- which would show photos of shops still under review. Owners may still list their own folder.
drop policy if exists "media bucket: public read" on storage.objects;
drop policy if exists "media bucket: read own folder" on storage.objects;
create policy "media bucket: read own folder" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
