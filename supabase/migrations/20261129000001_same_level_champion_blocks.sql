-- Champion at the same level (same discipline) can no longer enter that level.
-- RED now blocks submit_registration instead of storing a REJECTED application.
-- Requires 20261126000001_registration_rpc.sql.

create or replace function public.evaluate_eligibility(p_player_id uuid, p_division_id uuid, p_partner_name text)
returns table (result text, reason text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_discipline text;
  v_level numeric;
  v_red text;
  v_yellow text[] := '{}';
  h record;
  v_prev_partners text[];
begin
  select upper(d.format), d.level into v_discipline, v_level
  from divisions d where d.division_id = p_division_id;

  for h in
    select upper(d.format) as fmt, d.level as lvl
    from champion_history c join divisions d on d.division_id = c.division_id
    where c.champion_player_id = p_player_id
  loop
    if h.fmt = v_discipline and h.lvl >= v_level then
      v_red := format('You are a Backspin %s champion at level %s, so you cannot enter %s level %s.',
                      initcap(h.fmt), h.lvl, initcap(v_discipline), v_level);
    elsif h.fmt is not null and h.fmt <> v_discipline then
      v_yellow := array_append(v_yellow, 'Champion history in another discipline requires Admin validation.'::text);
    end if;
  end loop;

  for h in
    select upper(e.format) as fmt, e.level as lvl
    from external_tournament_history e
    where e.player_id = p_player_id and lower(coalesce(e.result, '')) = 'champion'
  loop
    if h.fmt = v_discipline and h.lvl >= v_level then
      v_red := format('You have a %s championship at level %s, so you cannot enter %s level %s.',
                      initcap(h.fmt), h.lvl, initcap(v_discipline), v_level);
    elsif h.fmt is not null and h.fmt <> v_discipline then
      v_yellow := array_append(v_yellow, 'Cross-discipline tournament history requires Admin validation.'::text);
    end if;
  end loop;

  if v_discipline = 'DOUBLES' and nullif(trim(p_partner_name), '') is not null then
    select array_agg(distinct r.application_snapshot -> 'partner' ->> 'name')
      into v_prev_partners
    from registrations r
    where r.main_player_id = p_player_id
      and r.division_id = p_division_id
      and r.application_snapshot -> 'partner' ->> 'name' is not null;
    if v_prev_partners is not null and not (trim(p_partner_name) = any (v_prev_partners)) then
      v_yellow := array_append(v_yellow, 'Doubles partner change requires Admin validation.'::text);
    end if;
  end if;

  if v_red is not null then
    return query select 'RED'::text, v_red;
  elsif array_length(v_yellow, 1) > 0 then
    return query select 'YELLOW'::text, array_to_string(array(select distinct unnest(v_yellow)), ' ');
  else
    return query select 'YELLOW'::text, 'Eligible to continue; Admin may validate the application.'::text;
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
      'email', nullif(trim(p_partner ->> 'email'), '')
    );
  end if;

  select count(*) into v_active
  from registrations r
  where r.division_id = p_division_id
    and r.registration_status in ('SUBMITTED','PAYMENT_REQUIRED','PAYMENT_SUBMITTED','CONFIRMED');

  select * into v_elig from evaluate_eligibility(v_player.player_id, p_division_id, v_partner ->> 'name');

  if v_elig.result = 'RED' then
    raise exception 'Not eligible: %', v_elig.reason;
  end if;

  if v_active >= v_division.capacity then
    v_status := 'WAITING_LIST';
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

-- Eligibility of the signed-in player for every category of a tournament,
-- so the UI can explain a block before the player fills in the form.
create or replace function public.my_eligibility(p_tournament_id uuid)
returns table (division_id uuid, result text, reason text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select d.division_id, e.result, e.reason
  from divisions d
  cross join lateral evaluate_eligibility(
    (select p.player_id from players p where p.auth_user_id = auth.uid()),
    d.division_id,
    null
  ) e
  where d.tournament_id = p_tournament_id
    and auth.uid() is not null;
$$;

revoke all on function public.my_eligibility(uuid) from public, anon;
grant execute on function public.my_eligibility(uuid) to authenticated;

notify pgrst, 'reload schema';
