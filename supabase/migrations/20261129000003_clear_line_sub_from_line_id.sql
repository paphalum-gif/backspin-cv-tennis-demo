-- players.line_id is the LINE ID the player types in (used to add them as a friend).
-- Earlier code filled it with the LINE user ID (OIDC "sub", "U" + 32 hex chars),
-- which is not a searchable LINE ID. The sub is kept in player_identities.
--
-- Run only after the Next.js app is live in production: the legacy site writes
-- the sub back into players.line_id on every login.
--
-- Safe to run more than once.

-- Keep the sub as an identity before clearing it.
insert into player_identities (player_id, provider, provider_subject)
select p.player_id, 'line', p.line_id
from players p
where p.line_id ~ '^U[0-9a-f]{32}$'
on conflict (provider, provider_subject) do nothing;

-- Clear it; the profile page then asks the player for their real LINE ID.
update players
set line_id = null, updated_at = now()
where line_id ~ '^U[0-9a-f]{32}$';
