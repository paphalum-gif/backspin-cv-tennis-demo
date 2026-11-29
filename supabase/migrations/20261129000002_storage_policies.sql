-- Storage buckets and policies used by the Next.js app.
--
-- payment-slips
--   <registration_id>/<ts>-<file>    payment slip, uploaded by the applicant
--   tournaments/<tournament_id>/...  tournament payment QR, uploaded by Admin
-- profile-photos
--   <player_id>/<ts>-<file>          profile photo, uploaded by the player (upsert)
--
-- Safe to run more than once.

insert into storage.buckets (id, name, public)
values ('payment-slips', 'payment-slips', false), ('profile-photos', 'profile-photos', false)
on conflict (id) do nothing;

-- Folder belongs to one of the signed-in player's registrations.
create or replace function public.owns_registration_folder(p_folder text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from registrations r join players p on p.player_id = r.main_player_id
    where r.registration_id::text = p_folder and p.auth_user_id = auth.uid()
  );
$$;

-- Folder is the signed-in player's own player_id.
create or replace function public.owns_player_folder(p_folder text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from players p where p.player_id::text = p_folder and p.auth_user_id = auth.uid());
$$;

grant execute on function public.owns_registration_folder(text) to authenticated;
grant execute on function public.owns_player_folder(text) to authenticated;

-- payment-slips -------------------------------------------------------------
-- Older policies created in the dashboard compared registration_id with
-- split_part(p.name, '/', 1)::uuid. Inside that subquery `name` resolved to
-- players.name instead of storage.objects.name, so every upload and read failed
-- with: invalid input syntax for type uuid: "<player name>". Replaced below.
drop policy if exists "payment_slips_own_insert" on storage.objects;
drop policy if exists "payment_slips_own_read" on storage.objects;

drop policy if exists "bs slips insert own" on storage.objects;
create policy "bs slips insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-slips' and public.owns_registration_folder((storage.foldername(name))[1]));

drop policy if exists "bs slips read own or qr" on storage.objects;
create policy "bs slips read own or qr" on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-slips'
    and ((storage.foldername(name))[1] = 'tournaments'
         or public.owns_registration_folder((storage.foldername(name))[1])
         or public.is_admin())
  );

drop policy if exists "bs slips admin write" on storage.objects;
create policy "bs slips admin write" on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-slips' and public.is_admin());

drop policy if exists "bs slips admin update" on storage.objects;
create policy "bs slips admin update" on storage.objects for update to authenticated
  using (bucket_id = 'payment-slips' and public.is_admin())
  with check (bucket_id = 'payment-slips' and public.is_admin());

-- profile-photos ------------------------------------------------------------
drop policy if exists "bs photos insert own" on storage.objects;
create policy "bs photos insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-photos' and public.owns_player_folder((storage.foldername(name))[1]));

drop policy if exists "bs photos update own" on storage.objects;
create policy "bs photos update own" on storage.objects for update to authenticated
  using (bucket_id = 'profile-photos' and public.owns_player_folder((storage.foldername(name))[1]))
  with check (bucket_id = 'profile-photos' and public.owns_player_folder((storage.foldername(name))[1]));

drop policy if exists "bs photos read own or admin" on storage.objects;
create policy "bs photos read own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'profile-photos' and (public.owns_player_folder((storage.foldername(name))[1]) or public.is_admin()));
