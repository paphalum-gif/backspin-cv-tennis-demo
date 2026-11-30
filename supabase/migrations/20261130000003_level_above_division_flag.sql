-- Level check: a player whose level is above the category level is flagged
-- YELLOW for Admin review (same flow as champions: SUBMITTED, Admin approves).
-- Applies to singles (the applicant) and doubles (applicant or partner; either
-- one above the level flags it). Below the category level is not checked.
-- Partner level: the higher of the level entered in the form and the partner's
-- Backspin level when the partner is a player (matched by phone or email).
-- Requires 20261130000002_champion_flag_admin_review.sql.

-- The signature gains p_partner; drop the old one so 3-argument calls resolve to the new function.
drop function if exists public.evaluate_eligibility(uuid, uuid, text);

create or replace function public.evaluate_eligibility(
  p_player_id uuid,
  p_division_id uuid,
  p_partner_name text,
  p_partner jsonb default null
)
returns table (result text, reason text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_flags text[] := '{}';
  h record;
  v_prev_partners text[];
  v_discipline text;
  v_level numeric;
  v_player_level numeric;
  v_partner_level numeric;
  v_partner_db_level numeric;
begin
  select upper(d.format), d.level into v_discipline, v_level from divisions d where d.division_id = p_division_id;

  -- Player level above the category level (below is fine).
  select p.level into v_player_level from players p where p.player_id = p_player_id;
  if v_player_level is not null and v_player_level > v_level then
    v_flags := array_append(v_flags, format('Player level %s is above category level %s.', v_player_level, v_level));
  end if;

  -- Doubles: same check for the partner. Uses the higher of the level the
  -- applicant entered and the partner's own Backspin level (matched by phone or email).
  if v_discipline = 'DOUBLES' and p_partner is not null then
    v_partner_level := case when (p_partner ->> 'level') ~ '^\d+(\.\d+)?$' then (p_partner ->> 'level')::numeric end;
    select max(p.level) into v_partner_db_level
    from players p
    where p.player_id <> p_player_id
      and p.level is not null
      and (
        (nullif(regexp_replace(coalesce(p_partner ->> 'phone', ''), '[^0-9+]', '', 'g'), '') is not null
         and regexp_replace(coalesce(p.phone, ''), '[^0-9+]', '', 'g') = regexp_replace(p_partner ->> 'phone', '[^0-9+]', '', 'g'))
        or (nullif(trim(p_partner ->> 'email'), '') is not null and lower(p.email) = lower(trim(p_partner ->> 'email')))
      );
    v_partner_level := greatest(v_partner_level, v_partner_db_level);
    if v_partner_level is not null and v_partner_level > v_level then
      v_flags := array_append(v_flags, format('Partner level %s is above category level %s.', v_partner_level, v_level));
    end if;
  end if;

  for h in
    select upper(d.format) as fmt, d.level as lvl, t.name as tournament
    from champion_history c
    join divisions d on d.division_id = c.division_id
    left join tournaments t on t.tournament_id = d.tournament_id
    where c.champion_player_id = p_player_id
  loop
    v_flags := array_append(v_flags,
      format('Backspin %s champion level %s%s.', initcap(coalesce(h.fmt, '?')), coalesce(h.lvl::text, '?'),
             coalesce(' (' || h.tournament || ')', '')));
  end loop;

  for h in
    select upper(e.format) as fmt, e.level as lvl, e.tournament_name as tournament, e.tournament_year as yr
    from external_tournament_history e
    where e.player_id = p_player_id and lower(coalesce(e.result, '')) = 'champion'
  loop
    v_flags := array_append(v_flags,
      format('External %s champion level %s%s.', initcap(coalesce(h.fmt, '?')), coalesce(h.lvl::text, '?'),
             coalesce(' (' || h.tournament || coalesce(' ' || h.yr, '') || ')', '')));
  end loop;

  if v_discipline = 'DOUBLES' and nullif(trim(p_partner_name), '') is not null then
    select array_agg(distinct r.application_snapshot -> 'partner' ->> 'name')
      into v_prev_partners
    from registrations r
    where r.main_player_id = p_player_id
      and r.division_id = p_division_id
      and r.application_snapshot -> 'partner' ->> 'name' is not null;
    if v_prev_partners is not null and not (trim(p_partner_name) = any (v_prev_partners)) then
      v_flags := array_append(v_flags, 'Doubles partner change.'::text);
    end if;
  end if;

  if array_length(v_flags, 1) > 0 then
    return query select 'YELLOW'::text,
      'Admin review required: ' || array_to_string(array(select distinct unnest(v_flags)), ' ');
  else
    return query select null::text, null::text;
  end if;
end;
$$;

create or replace function public.submit_registration(
  p_division_id uuid,
  p_partner jsonb default null,
  p_application jsonb default '{}'::jsonb,
  p_eligibility_answers jsonb default '{}'::jsonb,
  p_skill_assessment jsonb default '{}'::jsonb,
  p_consents jsonb default '{}'::jsonb,
  p_language text default 'EN'
)
returns registrations
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_player players;
  v_division divisions;
  v_tournament tournaments;
  v_active int;
  v_elig record;
  v_status text;
  v_payment text;
  v_partner jsonb;
  v_reg registrations;
  v_lang text := case when upper(p_language) = 'TH' then 'TH' else 'EN' end;
begin
  select * into v_player from players where auth_user_id = auth.uid();
  if v_player.player_id is null then
    raise exception 'No Backspin player profile for this account.';
  end if;
  if v_player.phone is null or v_player.date_of_birth is null or v_player.gender is null then
    raise exception 'Please complete your profile before registering.';
  end if;

  -- Lock the division so concurrent submits cannot overfill it.
  select * into v_division from divisions where division_id = p_division_id for update;
  if v_division.division_id is null or not v_division.is_open then
    raise exception 'This category is not open for registration.';
  end if;

  select * into v_tournament from tournaments where tournament_id = v_division.tournament_id;
  if v_tournament.status <> 'Open' then
    raise exception 'This tournament is not open for registration.';
  end if;
  if now() < v_tournament.registration_open_at or now() > v_tournament.registration_close_at then
    raise exception 'Registration is closed for this tournament.';
  end if;

  if not coalesce((p_consents ->> 'pdpa')::boolean, false)
     or not coalesce((p_consents ->> 'photo_video')::boolean, false)
     or not coalesce((p_consents ->> 'accuracy')::boolean, false) then
    raise exception 'Please accept the required consents.';
  end if;

  if exists (
    select 1 from registrations r
    where r.main_player_id = v_player.player_id
      and r.division_id = p_division_id
      and r.registration_status <> 'REJECTED'
  ) then
    raise exception 'You already have an application for this category.';
  end if;

  if upper(v_division.format) = 'DOUBLES' then
    if nullif(trim(p_partner ->> 'name'), '') is null then
      raise exception 'Please enter your doubles partner.';
    end if;
    v_partner := jsonb_build_object(
      'name', trim(p_partner ->> 'name'),
      'phone', nullif(trim(p_partner ->> 'phone'), ''),
      'email', nullif(trim(p_partner ->> 'email'), ''),
      'level', case when (p_partner ->> 'level') ~ '^\d+(\.\d+)?$' then (p_partner ->> 'level')::numeric end
    );
  end if;

  select count(*) into v_active
  from registrations r
  where r.division_id = p_division_id
    and r.registration_status in ('SUBMITTED','PAYMENT_REQUIRED','PAYMENT_SUBMITTED','CONFIRMED');

  select * into v_elig from evaluate_eligibility(v_player.player_id, p_division_id, v_partner ->> 'name', v_partner);

  if v_elig.result = 'RED' then
    raise exception 'Not eligible: %', v_elig.reason;
  end if;

  -- Full category: waiting list (Admin sees the flag when releasing a slot).
  -- YELLOW flag: SUBMITTED, holds a slot, no payment until Admin approves.
  -- No flag: straight to payment.
  if v_active >= v_division.capacity then
    v_status := 'WAITING_LIST';
    v_payment := 'NOT_REQUIRED';
  elsif v_elig.result = 'YELLOW' then
    v_status := 'SUBMITTED';
    v_payment := 'NOT_REQUIRED';
  else
    v_status := 'PAYMENT_REQUIRED';
    v_payment := 'PENDING';
  end if;

  insert into registrations (
    tournament_id, division_id, main_player_id, registration_status, payment_status,
    eligibility_result, eligibility_reason, profile_snapshot, application_snapshot,
    eligibility_answers, external_history_snapshot, skill_assessment, reject_reason
  ) values (
    v_division.tournament_id, p_division_id, v_player.player_id, v_status, v_payment,
    v_elig.result, v_elig.reason,
    to_jsonb(v_player) - 'auth_user_id' - 'created_at' - 'updated_at',
    coalesce(p_application, '{}'::jsonb) || jsonb_build_object('partner', v_partner),
    coalesce(p_eligibility_answers, '{}'::jsonb),
    coalesce((select jsonb_agg(to_jsonb(e) - 'player_id') from external_tournament_history e
              where e.player_id = v_player.player_id), '[]'::jsonb),
    coalesce(p_skill_assessment, '{}'::jsonb),
    case when v_status = 'REJECTED' then v_elig.reason end
  ) returning * into v_reg;

  if v_status = 'WAITING_LIST' then
    insert into waiting_list_entries (registration_id, division_id) values (v_reg.registration_id, p_division_id);
  end if;

  insert into registration_consents (registration_id, consent_type, accepted, language, consent_version)
  values
    (v_reg.registration_id, 'PDPA', true, v_lang, 'v1'),
    (v_reg.registration_id, 'PHOTO_VIDEO', true, v_lang, 'v1'),
    (v_reg.registration_id, 'MARKETING', coalesce((p_consents ->> 'marketing')::boolean, false), v_lang, 'v1');

  insert into registration_timeline (registration_id, from_status, to_status, event, actor_type, actor_id)
  values (v_reg.registration_id, null, v_status, 'SUBMITTED', 'PLAYER', auth.uid()::text);

  return v_reg;
end;
$$;

-- Internal helper: callers go through submit_registration / my_eligibility.
revoke all on function public.evaluate_eligibility(uuid, uuid, text, jsonb) from public, anon, authenticated;

notify pgrst, 'reload schema';
