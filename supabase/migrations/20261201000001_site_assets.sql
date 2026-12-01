-- Site-managed assets for Backspin.
-- Keeps content changes out of the application code/deploy cycle.
create table if not exists public.site_settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

alter table public.site_settings enable row level security;

insert into public.site_settings(key, value)
values ('no_tournament_image_path', null)
on conflict (key) do nothing;

drop policy if exists "site settings authenticated read" on public.site_settings;
create policy "site settings authenticated read"
on public.site_settings
for select to authenticated
using (true);

drop policy if exists "site settings admin insert" on public.site_settings;
create policy "site settings admin insert"
on public.site_settings
for insert to authenticated
with check (public.is_admin());

drop policy if exists "site settings admin update" on public.site_settings;
create policy "site settings admin update"
on public.site_settings
for update to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "site settings admin delete" on public.site_settings;
create policy "site settings admin delete"
on public.site_settings
for delete to authenticated
using (public.is_admin());

insert into storage.buckets (id, name, public)
values ('site-assets', 'site-assets', false)
on conflict (id) do nothing;

drop policy if exists "bs site assets read" on storage.objects;
create policy "bs site assets read"
on storage.objects
for select to authenticated
using (bucket_id = 'site-assets');

drop policy if exists "bs site assets admin insert" on storage.objects;
create policy "bs site assets admin insert"
on storage.objects
for insert to authenticated
with check (bucket_id = 'site-assets' and public.is_admin());

drop policy if exists "bs site assets admin update" on storage.objects;
create policy "bs site assets admin update"
on storage.objects
for update to authenticated
using (bucket_id = 'site-assets' and public.is_admin())
with check (bucket_id = 'site-assets' and public.is_admin());

drop policy if exists "bs site assets admin delete" on storage.objects;
create policy "bs site assets admin delete"
on storage.objects
for delete to authenticated
using (bucket_id = 'site-assets' and public.is_admin());

notify pgrst, 'reload schema';
