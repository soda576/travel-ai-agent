insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'visit-photos',
  'visit-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "visit_photos_public_read" on storage.objects;
create policy "visit_photos_public_read"
on storage.objects for select
using (bucket_id = 'visit-photos');

drop policy if exists "visit_photos_insert_own_folder" on storage.objects;
create policy "visit_photos_insert_own_folder"
on storage.objects for insert
with check (
  bucket_id = 'visit-photos'
  and auth.uid()::text = (storage.foldername(name))[1]
);

drop policy if exists "visit_photos_update_own_folder" on storage.objects;
create policy "visit_photos_update_own_folder"
on storage.objects for update
using (
  bucket_id = 'visit-photos'
  and auth.uid()::text = (storage.foldername(name))[1]
);

drop policy if exists "visit_photos_delete_own_folder" on storage.objects;
create policy "visit_photos_delete_own_folder"
on storage.objects for delete
using (
  bucket_id = 'visit-photos'
  and auth.uid()::text = (storage.foldername(name))[1]
);
