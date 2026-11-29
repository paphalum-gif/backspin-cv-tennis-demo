-- Player level and how it was assessed.
--
-- level              e.g. 3.0, 3.5, 4.0, 4.5 (half steps)
-- level_method       SKILL_QUESTIONNAIRE: suggested from the five skill answers
--                    SELF / ADMIN / TOURNAMENT_RESULT: reserved for later use
-- level_assessed_at  when level was last set
--
-- Playing Level page (player's own answer, kept separate from `level`):
-- self_level             2.5 to 5.5, null when the player answered "I don't know"
-- self_level_answered_at when the player answered (null = not answered yet)
-- level_evidence_path    image in the profile-photos bucket (<player_id>/level-evidence-...), optional
--
-- Registration profile snapshots copy the players row, so they include these
-- columns automatically. Safe to run more than once; safe while the legacy site is live.

alter table players add column if not exists level numeric(3,1);
alter table players add column if not exists level_method text;
alter table players add column if not exists level_assessed_at timestamptz;

alter table players drop constraint if exists players_level_check;
alter table players add constraint players_level_check
  check (level is null or (level >= 0 and level <= 10 and level * 2 = trunc(level * 2)));

alter table players drop constraint if exists players_level_method_check;
alter table players add constraint players_level_method_check
  check (level_method is null or level_method in ('SKILL_QUESTIONNAIRE', 'SELF', 'ADMIN', 'TOURNAMENT_RESULT'));

alter table players add column if not exists self_level numeric(3,1);
alter table players add column if not exists self_level_answered_at timestamptz;
alter table players add column if not exists level_evidence_path text;

alter table players drop constraint if exists players_self_level_check;
alter table players add constraint players_self_level_check
  check (self_level is null or (self_level >= 2.5 and self_level <= 5.5 and self_level * 2 = trunc(self_level * 2)));

notify pgrst, 'reload schema';
