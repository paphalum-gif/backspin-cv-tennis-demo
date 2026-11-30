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
- `submit_registration(...)` — checks profile, tournament window, category open, consents, duplicate application; locks the category row, evaluates eligibility (Backspin + external champion history, doubles partner change), decides `PAYMENT_REQUIRED` / `SUBMITTED` (flagged, waits for Admin) / `WAITING_LIST`, stores snapshots, consents, waiting-list entry and timeline.
- `submit_payment_slip(registration_id, path, reference)` — only for the owner's `PAYMENT_REQUIRED` application; records the slip and moves it to `PAYMENT_SUBMITTED`.

## Eligibility rules

- Any champion history (Backspin or external, singles or doubles, any level) or a doubles partner change: **YELLOW**. The reason lists each title for Admin.
- Player level (`players.level`) above the category level: **YELLOW**. Below or equal is not checked. Singles checks the applicant; doubles checks the applicant and the partner, and either one above the level flags it. The partner level is the higher of the level entered in the wizard ("Not sure" counts as unknown) and the partner's own Backspin level when their phone or email matches a player.
- A YELLOW application is stored as `SUBMITTED` with no payment. Admin opens it and either approves (**Approve & Request Payment**, moves it to `PAYMENT_REQUIRED`) or rejects it. The admin dashboard counts these under "Needs Review".
- If the category is full, a YELLOW application still goes to `WAITING_LIST`; Admin sees the flag when releasing a slot.
- No flag: `eligibility_result` is null and the application goes straight to `PAYMENT_REQUIRED`.
- RED is no longer produced by the rules (since `20261130000002`). The UI still handles RED if it comes back.
- `my_eligibility(tournament_id)` returns the signed-in player's result per category; the wizard re-checks after championship titles are added.

## Applying the migrations

1. Run `20261126000001_registration_rpc.sql` in the Supabase SQL editor. It only adds functions, so the legacy site keeps working.
2. Run `20261129000001_same_level_champion_blocks.sql` (same-level champion block, `my_eligibility`). Also safe while the legacy site is live.
3. Run `20261129000002_storage_policies.sql` (creates the `payment-slips` and `profile-photos` buckets if missing, plus upload/read policies). Safe to re-run.
4. After the Next.js app replaces the legacy site in production, run `20261126000002_lock_player_registration_insert.sql`. It removes players' direct insert access to `registrations`, `payment_submissions` and `registration_consents`, so status and eligibility can no longer be set from the browser.
5. Run `20261130000001_player_level.sql` (player level columns) and `20261130000002_champion_flag_admin_review.sql` (champions flagged YELLOW for Admin review instead of RED), then `20261130000003_level_above_division_flag.sql` (level above the category flagged YELLOW). All are safe while the legacy site is live.
6. Also after the Next.js app is in production: run `20261129000003_clear_line_sub_from_line_id.sql`. It moves the LINE user ID (`sub`) that older code stored in `players.line_id` into `player_identities` and clears the field so players enter their real LINE ID. Do not run it while the legacy site is live; the legacy login writes the `sub` back.

## Storage

- Payment slips: bucket `payment-slips`, path `<registration_id>/<timestamp>-<file>`.
- Tournament QR: bucket `payment-slips`, path `tournaments/<tournament_id>/...`. Players need read access to this prefix (signed URL) to see the QR.
