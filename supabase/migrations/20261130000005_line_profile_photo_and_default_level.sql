-- LINE profile photo fallback + default level for legacy players.
alter table public.players add column if not exists line_profile_photo_url text;

update public.players
set level = 3.0,
    level_method = coalesce(level_method, 'ADMIN'),
    level_assessed_at = coalesce(level_assessed_at, now()),
    updated_at = now()
where level is null;

notify pgrst, 'reload schema';
