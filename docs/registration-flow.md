# Player Registration Flow (Next.js)

## Pages

| Path | Purpose |
| --- | --- |
| `/tournaments` | Open tournaments (redirects straight to the tournament when only one is open) |
| `/tournaments/[id]` | Tournament details, rules, categories with live capacity |
| `/tournaments/[id]/register/[divisionId]` | Wizard: details & acknowledgements → partner (doubles) → eligibility → external history → skills → review & consent |
| `/applications` | My applications |
| `/applications/[id]` | Status page; payment QR + slip upload when `PAYMENT_REQUIRED` |
| `/history` | Backspin applications and external tournament history |

## Database functions

Submit and payment run in Postgres (`supabase/migrations/20261126000001_registration_rpc.sql`):

- `division_availability(tournament_id)` — seat-holding registration counts per category. Players cannot read other players' registrations, so counts must come from here.
- `submit_registration(...)` — checks profile, tournament window, category open, consents, duplicate application; locks the category row, evaluates eligibility (Backspin + external champion history, doubles partner change), decides `PAYMENT_REQUIRED` / `WAITING_LIST` / `REJECTED`, stores snapshots, consents, waiting-list entry and timeline.
- `submit_payment_slip(registration_id, path, reference)` — only for the owner's `PAYMENT_REQUIRED` application; records the slip and moves it to `PAYMENT_SUBMITTED`.

## Eligibility rules

- Champion (Backspin or external) in the same discipline at the **same or higher** level: **RED**. The player cannot register; no application is stored.
- Champion in the other discipline, or a doubles partner change: **YELLOW** (registration allowed, Admin validates).
- Singles and Doubles are separate disciplines; Mixed Doubles counts as Doubles.
- `my_eligibility(tournament_id)` returns the signed-in player's result per category. The tournament page shows "Not eligible" with the reason, the register page refuses to start, and the wizard re-checks after championship titles are added.

## Applying the migrations

1. Run `20261126000001_registration_rpc.sql` in the Supabase SQL editor. It only adds functions, so the legacy site keeps working.
2. Run `20261129000001_same_level_champion_blocks.sql` (same-level champion block, `my_eligibility`). Also safe while the legacy site is live.
3. Run `20261129000002_storage_policies.sql` (creates the `payment-slips` and `profile-photos` buckets if missing, plus upload/read policies). Safe to re-run.
4. After the Next.js app replaces the legacy site in production, run `20261126000002_lock_player_registration_insert.sql`. It removes players' direct insert access to `registrations`, `payment_submissions` and `registration_consents`, so status and eligibility can no longer be set from the browser.
5. Also after the Next.js app is in production: run `20261129000003_clear_line_sub_from_line_id.sql`. It moves the LINE user ID (`sub`) that older code stored in `players.line_id` into `player_identities` and clears the field so players enter their real LINE ID. Do not run it while the legacy site is live; the legacy login writes the `sub` back.

## Storage

- Payment slips: bucket `payment-slips`, path `<registration_id>/<timestamp>-<file>`.
- Tournament QR: bucket `payment-slips`, path `tournaments/<tournament_id>/...`. Players need read access to this prefix (signed URL) to see the QR.
