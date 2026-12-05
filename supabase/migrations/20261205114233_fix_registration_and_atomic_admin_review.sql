-- Atomic registration eligibility and admin review actions.
-- Fixes the 4-argument evaluate_eligibility call and ensures YELLOW applications
-- are held for Admin review before payment. Admin state transitions are atomic.

create or replace function public.submit_registration(
  p_division_id uuid,
  p_partner jsonb default null,
  p_application jsonb default '{}'::jsonb,
  p_eligibility_answers jsonb default '{}'::jsonb,
  p_skill_assessment jsonb default '{}'::jsonb,
  p_consents jsonb default '{}'::jsonb,
  p_language text default 'EN'
)
returns public.registrations
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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

  -- IMPORTANT: pass the partner payload to the 4-argument eligibility function.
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

  -- Full divisions wait in queue. Otherwise YELLOW must be reviewed before payment.
  if v_active >= coalesce(v_division.capacity, 0) then
    v_status := 'WAITING_LIST';
    v_payment := 'NOT_REQUIRED';
  elsif v_elig.result = 'YELLOW' then
    v_status := 'SUBMITTED';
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
$$;

revoke all on function public.submit_registration(uuid, jsonb, jsonb, jsonb, jsonb, jsonb, text) from public, anon;
grant execute on function public.submit_registration(uuid, jsonb, jsonb, jsonb, jsonb, jsonb, text) to authenticated, service_role;

create or replace function public.admin_review_registration(
  p_registration_id uuid,
  p_action text,
  p_reason text default null,
  p_note text default null
)
returns public.registrations
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_reg public.registrations;
  v_entry public.waiting_list_entries;
  v_from_status text;
  v_to_status text;
  v_action text := upper(trim(coalesce(p_action, '')));
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  select * into v_reg
  from public.registrations
  where registration_id = p_registration_id
  for update;

  if v_reg.registration_id is null then
    raise exception 'Application not found.';
  end if;

  v_from_status := v_reg.registration_status;

  if v_action = 'APPROVE' then
    if v_from_status <> 'SUBMITTED' then
      raise exception 'Only applications awaiting Admin review can be approved.';
    end if;
    v_to_status := 'PAYMENT_REQUIRED';
    update public.registrations
    set registration_status = v_to_status,
        payment_status = 'PENDING',
        admin_note = coalesce(nullif(trim(p_note), ''), admin_note),
        updated_at = now()
    where registration_id = p_registration_id
    returning * into v_reg;

  elsif v_action = 'REJECT' then
    if v_from_status not in ('SUBMITTED','PAYMENT_REQUIRED','PAYMENT_SUBMITTED','WAITING_LIST') then
      raise exception 'This application cannot be rejected in its current status.';
    end if;
    if nullif(trim(p_reason), '') is null then
      raise exception 'A rejection reason is required.';
    end if;
    v_to_status := 'REJECTED';
    update public.registrations
    set registration_status = v_to_status,
        reject_reason = trim(p_reason),
        admin_note = coalesce(nullif(trim(p_note), ''), admin_note),
        updated_at = now()
    where registration_id = p_registration_id
    returning * into v_reg;

    update public.waiting_list_entries
    set state = 'REMOVED'
    where registration_id = p_registration_id and state = 'WAITING';

  elsif v_action = 'CONFIRM_PAYMENT' then
    if v_from_status <> 'PAYMENT_SUBMITTED' then
      raise exception 'Only submitted payments can be confirmed.';
    end if;

    update public.payment_submissions
    set payment_status = 'PAID',
        verified_at = now(),
        verified_by = auth.uid()
    where payment_submission_id = (
      select ps.payment_submission_id
      from public.payment_submissions ps
      where ps.registration_id = p_registration_id
        and ps.payment_status = 'SUBMITTED'
      order by ps.uploaded_at desc
      limit 1
      for update
    );

    if not found then
      raise exception 'No pending payment submission was found.';
    end if;

    v_to_status := 'CONFIRMED';
    update public.registrations
    set registration_status = v_to_status,
        payment_status = 'PAID',
        confirmed_at = now(),
        admin_note = coalesce(nullif(trim(p_note), ''), admin_note),
        updated_at = now()
    where registration_id = p_registration_id
    returning * into v_reg;

  elsif v_action = 'RELEASE_WAITING_LIST' then
    if v_from_status <> 'WAITING_LIST' then
      raise exception 'Application is not on the waiting list.';
    end if;

    select * into v_entry
    from public.waiting_list_entries
    where registration_id = p_registration_id
      and state = 'WAITING'
    for update;

    if v_entry.waiting_entry_id is null then
      raise exception 'Active waiting-list entry not found.';
    end if;

    v_to_status := 'PAYMENT_REQUIRED';
    update public.registrations
    set registration_status = v_to_status,
        payment_status = 'PENDING',
        admin_note = coalesce(nullif(trim(p_note), ''), admin_note),
        updated_at = now()
    where registration_id = p_registration_id
    returning * into v_reg;

    update public.waiting_list_entries
    set state = 'RELEASED',
        released_at = now(),
        released_by = auth.uid()
    where waiting_entry_id = v_entry.waiting_entry_id;

  else
    raise exception 'Unsupported Admin action: %', p_action;
  end if;

  insert into public.registration_timeline
    (registration_id, from_status, to_status, event, actor_type, actor_id, metadata)
  values
    (p_registration_id, v_from_status, v_to_status, 'ADMIN_' || v_action, 'ADMIN', auth.uid()::text,
     jsonb_strip_nulls(jsonb_build_object('reason', nullif(trim(p_reason), ''), 'note', nullif(trim(p_note), ''))));

  return v_reg;
end;
$$;

revoke all on function public.admin_review_registration(uuid, text, text, text) from public, anon;
grant execute on function public.admin_review_registration(uuid, text, text, text) to authenticated, service_role;

notify pgrst, 'reload schema';
