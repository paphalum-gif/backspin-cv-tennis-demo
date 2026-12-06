CREATE OR REPLACE FUNCTION public.submit_registration(
  p_division_id uuid,
  p_partner jsonb DEFAULT NULL::jsonb,
  p_application jsonb DEFAULT '{}'::jsonb,
  p_eligibility_answers jsonb DEFAULT '{}'::jsonb,
  p_skill_assessment jsonb DEFAULT '{}'::jsonb,
  p_consents jsonb DEFAULT '{}'::jsonb,
  p_language text DEFAULT 'EN'::text
)
RETURNS public.registrations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_player public.players;
  v_partner_player public.players;
  v_division public.divisions;
  v_tournament public.tournaments;
  v_active integer;
  v_elig record;
  v_status text;
  v_payment text;
  v_partner jsonb;
  v_reg public.registrations;
  v_partner_id uuid;
  v_lang text := case when upper(p_language) = 'TH' then 'TH' else 'EN' end;
begin
  if auth.uid() is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_player
  from public.players
  where auth_user_id = auth.uid();

  if v_player.player_id is null then
    raise exception 'No Backspin player profile for this account.';
  end if;

  if v_player.phone is null or v_player.date_of_birth is null or v_player.gender is null then
    raise exception 'Please complete your profile before registering.';
  end if;

  -- Serialize capacity checks and duplicate checks per division.
  select * into v_division
  from public.divisions
  where division_id = p_division_id
  for update;

  if v_division.division_id is null or not v_division.is_open then
    raise exception 'This category is not open for registration.';
  end if;

  select * into v_tournament
  from public.tournaments
  where tournament_id = v_division.tournament_id;

  if v_tournament.tournament_id is null or v_tournament.status <> 'Open' then
    raise exception 'This tournament is not open for registration.';
  end if;

  if (v_tournament.registration_open_at is not null and now() < v_tournament.registration_open_at)
     or (v_tournament.registration_close_at is not null and now() > v_tournament.registration_close_at) then
    raise exception 'Registration is closed for this tournament.';
  end if;

  if not coalesce((p_consents ->> 'pdpa')::boolean, false)
     or not coalesce((p_consents ->> 'photo_video')::boolean, false)
     or not coalesce((p_consents ->> 'accuracy')::boolean, false) then
    raise exception 'Please accept the required consents.';
  end if;

  if exists (
    select 1
    from public.registrations r
    where r.main_player_id = v_player.player_id
      and r.division_id = p_division_id
      and r.registration_status <> 'REJECTED'
  ) then
    raise exception 'You already have an application for this category.';
  end if;

  if upper(v_division.format) = 'DOUBLES' then
    v_partner_id := nullif(trim(p_partner ->> 'player_id'), '')::uuid;

    if v_partner_id is null then
      raise exception 'Please select your doubles partner from the player list.';
    end if;
    if v_partner_id = v_player.player_id then
      raise exception 'You cannot select yourself as your doubles partner.';
    end if;

    select * into v_partner_player
    from public.players
    where player_id = v_partner_id
      and auth_user_id is not null;

    if v_partner_player.player_id is null then
      raise exception 'Selected doubles partner is not a Backspin player account.';
    end if;

    if nullif(trim(p_partner ->> 'name'), '') is null
       or lower(trim(p_partner ->> 'name')) <> lower(trim(coalesce(v_partner_player.name, ''))) then
      raise exception 'Please select a valid doubles partner from the suggestions.';
    end if;

    if nullif(trim(p_partner ->> 'phone'), '') is null
       or regexp_replace(trim(p_partner ->> 'phone'), '[^0-9+]', '', 'g')
          <> regexp_replace(trim(coalesce(v_partner_player.phone, '')), '[^0-9+]', '', 'g') then
      raise exception 'Please select a valid doubles partner from the suggestions.';
    end if;

    -- Use the authoritative Backspin player record, not client-supplied level.
    v_partner := jsonb_build_object(
      'player_id', v_partner_player.player_id,
      'name', trim(v_partner_player.name),
      'phone', nullif(trim(v_partner_player.phone), ''),
      'email', nullif(trim(v_partner_player.email), ''),
      'level', v_partner_player.level
    );
  else
    v_partner := null;
  end if;

  -- Keep the DEV eligibility checks and YELLOW review flag, but use PROD's payment journey.
  select * into v_elig
  from public.evaluate_eligibility(
    v_player.player_id,
    p_division_id,
    v_partner ->> 'name',
    v_partner
  );

  if v_elig.result = 'RED' then
    raise exception 'Not eligible: %', v_elig.reason;
  end if;

  select count(*) into v_active
  from public.registrations r
  where r.division_id = p_division_id
    and r.registration_status in ('SUBMITTED','PAYMENT_REQUIRED','PAYMENT_SUBMITTED','CONFIRMED');

  -- Match PROD: every eligible application with available capacity pays immediately,
  -- including YELLOW cases. Keep eligibility_result/reason for Admin review.
  if v_active >= coalesce(v_division.capacity, 0) then
    v_status := 'WAITING_LIST';
    v_payment := 'NOT_REQUIRED';
  else
    v_status := 'PAYMENT_REQUIRED';
    v_payment := 'PENDING';
  end if;

  insert into public.registrations (
    tournament_id, division_id, main_player_id, registration_status, payment_status,
    eligibility_result, eligibility_reason, profile_snapshot, application_snapshot,
    eligibility_answers, external_history_snapshot, skill_assessment, reject_reason
  ) values (
    v_division.tournament_id, p_division_id, v_player.player_id, v_status, v_payment,
    v_elig.result, v_elig.reason,
    to_jsonb(v_player) - 'auth_user_id' - 'created_at' - 'updated_at',
    coalesce(p_application, '{}'::jsonb) || jsonb_build_object('partner', v_partner),
    coalesce(p_eligibility_answers, '{}'::jsonb),
    coalesce((
      select jsonb_agg(to_jsonb(e) - 'player_id')
      from public.external_tournament_history e
      where e.player_id = v_player.player_id
    ), '[]'::jsonb),
    coalesce(p_skill_assessment, '{}'::jsonb),
    null
  ) returning * into v_reg;

  if v_status = 'WAITING_LIST' then
    insert into public.waiting_list_entries (registration_id, division_id)
    values (v_reg.registration_id, p_division_id);
  end if;

  insert into public.registration_consents
    (registration_id, consent_type, accepted, language, consent_version)
  values
    (v_reg.registration_id, 'PDPA', true, v_lang, 'v1'),
    (v_reg.registration_id, 'PHOTO_VIDEO', true, v_lang, 'v1'),
    (v_reg.registration_id, 'MARKETING', coalesce((p_consents ->> 'marketing')::boolean, false), v_lang, 'v1');

  insert into public.registration_timeline
    (registration_id, from_status, to_status, event, actor_type, actor_id)
  values
    (v_reg.registration_id, null, v_status, 'SUBMITTED', 'PLAYER', auth.uid()::text);

  return v_reg;
end;
$function$;

REVOKE ALL ON FUNCTION public.submit_registration(uuid, jsonb, jsonb, jsonb, jsonb, jsonb, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.submit_registration(uuid, jsonb, jsonb, jsonb, jsonb, jsonb, text) TO authenticated;
