-- Per-tournament banner assets.
-- Banner is optional; the player UI falls back to no-tournament/global assets when absent.
alter table public.tournaments
  add column if not exists banner_path text;

insert into storage.buckets (id, name, public)
values ('tournament-banners', 'tournament-banners', false)
on conflict (id) do nothing;

drop policy if exists "bs tournament banners read" on storage.objects;
create policy "bs tournament banners read"
on storage.objects
for select to authenticated
using (bucket_id = 'tournament-banners');

drop policy if exists "bs tournament banners admin insert" on storage.objects;
create policy "bs tournament banners admin insert"
on storage.objects
for insert to authenticated
with check (bucket_id = 'tournament-banners' and public.is_admin());

drop policy if exists "bs tournament banners admin update" on storage.objects;
create policy "bs tournament banners admin update"
on storage.objects
for update to authenticated
using (bucket_id = 'tournament-banners' and public.is_admin())
with check (bucket_id = 'tournament-banners' and public.is_admin());

drop policy if exists "bs tournament banners admin delete" on storage.objects;
create policy "bs tournament banners admin delete"
on storage.objects
for delete to authenticated
using (bucket_id = 'tournament-banners' and public.is_admin());

notify pgrst, 'reload schema';
