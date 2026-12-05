-- Require doubles partners to be existing Backspin player accounts.
-- Search exposes only the fields needed for partner selection.

create or replace function public.search_partner_players(p_query text)
returns table (
  player_id uuid,
  name text,
  phone text,
  level numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.player_id, p.name, p.phone, p.level
  from public.players p
  where (select auth.uid()) is not null
    and length(trim(coalesce(p_query, ''))) >= 2
    and p.auth_user_id is not null
    and p.player_id <> coalesce(
      (select p2.player_id from public.players p2 where p2.auth_user_id = (select auth.uid()) limit 1),
      '00000000-0000-0000-0000-000000000000'::uuid
    )
    and (
      lower(coalesce(p.name, '')) like '%' || lower(trim(p_query)) || '%'
      or (
        trim(p_query) ~ '^[+0-9() .-]+
    )
  order by p.name
  limit 8;
$$;

revoke all on function public.search_partner_players(text) from public, anon;
grant execute on function public.search_partner_players(text) to authenticated;

-- Replace the registration RPC so the selected partner is revalidated server-side.
-- The browser cannot submit an arbitrary name/phone and bypass the account-only rule.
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
  v_partner_player players;
  v_division divisions;
  v_tournament tournaments;
  v_active int;
  v_elig record;
  v_status text;
  v_payment text;
  v_partner jsonb;
  v_reg registrations;
  v_partner_id uuid;
  v_lang text := case when upper(p_language) = 'TH' then 'TH' else 'EN' end;
begin
  select * into v_player from players where auth_user_id = auth.uid();
  if v_player.player_id is null then raise exception 'No Backspin player profile for this account.'; end if;
  if v_player.phone is null or v_player.date_of_birth is null or v_player.gender is null then
    raise exception 'Please complete your profile before registering.';
  end if;

  select * into v_division from divisions where division_id = p_division_id for update;
  if v_division.division_id is null or not v_division.is_open then raise exception 'This category is not open for registration.'; end if;
  select * into v_tournament from tournaments where tournament_id = v_division.tournament_id;
  if v_tournament.status <> 'Open' then raise exception 'This tournament is not open for registration.'; end if;
  if now() < v_tournament.registration_open_at or now() > v_tournament.registration_close_at then
    raise exception 'Registration is closed for this tournament.';
  end if;

  if not coalesce((p_consents ->> 'pdpa')::boolean, false)
     or not coalesce((p_consents ->> 'photo_video')::boolean, false)
     or not coalesce((p_consents ->> 'accuracy')::boolean, false) then
    raise exception 'Please accept the required consents.';
  end if;

  if exists (
    select 1 from registrations r where r.main_player_id = v_player.player_id
      and r.division_id = p_division_id and r.registration_status <> 'REJECTED'
  ) then raise exception 'You already have an application for this category.'; end if;

  if upper(v_division.format) = 'DOUBLES' then
    v_partner_id := nullif(trim(p_partner ->> 'player_id'), '')::uuid;
    if v_partner_id is null then raise exception 'Please select your doubles partner from the player list.'; end if;
    if v_partner_id = v_player.player_id then raise exception 'You cannot select yourself as your doubles partner.'; end if;
    select * into v_partner_player from players where player_id = v_partner_id and auth_user_id is not null;
    if v_partner_player.player_id is null then raise exception 'Selected doubles partner is not a Backspin player account.'; end if;
    if nullif(trim(p_partner ->> 'name'), '') is null
       or lower(trim(p_partner ->> 'name')) <> lower(trim(coalesce(v_partner_player.name, ''))) then
      raise exception 'Please select a valid doubles partner from the suggestions.';
    end if;
    if nullif(trim(p_partner ->> 'phone'), '') is null
       or regexp_replace(trim(p_partner ->> 'phone'), '[^0-9+]', '', 'g')
          <> regexp_replace(trim(coalesce(v_partner_player.phone, '')), '[^0-9+]', '', 'g') then
      raise exception 'Please select a valid doubles partner from the suggestions.';
    end if;
    v_partner := jsonb_build_object(
      'player_id', v_partner_player.player_id,
      'name', trim(v_partner_player.name),
      'phone', nullif(trim(v_partner_player.phone), ''),
      'level', v_partner_player.level
    );
  end if;

  select count(*) into v_active from registrations r
  where r.division_id = p_division_id
    and r.registration_status in ('SUBMITTED','PAYMENT_REQUIRED','PAYMENT_SUBMITTED','CONFIRMED');
  select * into v_elig from evaluate_eligibility(v_player.player_id, p_division_id, v_partner ->> 'name');

  if v_elig.result = 'RED' then v_status := 'REJECTED'; v_payment := 'NOT_REQUIRED';
  elsif v_active >= v_division.capacity then v_status := 'WAITING_LIST'; v_payment := 'NOT_REQUIRED';
  else v_status := 'PAYMENT_REQUIRED'; v_payment := 'PENDING'; end if;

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
    coalesce((select jsonb_agg(to_jsonb(e) - 'player_id') from external_tournament_history e where e.player_id = v_player.player_id), '[]'::jsonb),
    coalesce(p_skill_assessment, '{}'::jsonb),
    case when v_status = 'REJECTED' then v_elig.reason end
  ) returning * into v_reg;

  if v_status = 'WAITING_LIST' then insert into waiting_list_entries (registration_id, division_id) values (v_reg.registration_id, p_division_id); end if;
  insert into registration_consents (registration_id, consent_type, accepted, language, consent_version) values
    (v_reg.registration_id, 'PDPA', true, v_lang, 'v1'),
    (v_reg.registration_id, 'PHOTO_VIDEO', true, v_lang, 'v1'),
    (v_reg.registration_id, 'MARKETING', coalesce((p_consents ->> 'marketing')::boolean, false), v_lang, 'v1');
  insert into registration_timeline (registration_id, from_status, to_status, event, actor_type, actor_id)
    values (v_reg.registration_id, null, v_status, 'SUBMITTED', 'PLAYER', auth.uid()::text);
  return v_reg;
end;
$$;

revoke all on function public.submit_registration(uuid, jsonb, jsonb, jsonb, jsonb, jsonb, text) from public, anon;
grant execute on function public.submit_registration(uuid, jsonb, jsonb, jsonb, jsonb, jsonb, text) to authenticated;
notify pgrst, 'reload schema';

        and length(regexp_replace(trim(p_query), '[^0-9]', '', 'g')) >= 3
        and regexp_replace(coalesce(p.phone, ''), '[^0-9+]', '', 'g')
            like '%' || regexp_replace(trim(p_query), '[^0-9+]', '', 'g') || '%'
      )
    )
  order by p.name
  limit 8;
$$;

revoke all on function public.search_partner_players(text) from public, anon;
grant execute on function public.search_partner_players(text) to authenticated;

-- Replace the registration RPC so the selected partner is revalidated server-side.
-- The browser cannot submit an arbitrary name/phone and bypass the account-only rule.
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
  v_partner_player players;
  v_division divisions;
  v_tournament tournaments;
  v_active int;
  v_elig record;
  v_status text;
  v_payment text;
  v_partner jsonb;
  v_reg registrations;
  v_partner_id uuid;
  v_lang text := case when upper(p_language) = 'TH' then 'TH' else 'EN' end;
begin
  select * into v_player from players where auth_user_id = auth.uid();
  if v_player.player_id is null then raise exception 'No Backspin player profile for this account.'; end if;
  if v_player.phone is null or v_player.date_of_birth is null or v_player.gender is null then
    raise exception 'Please complete your profile before registering.';
  end if;

  select * into v_division from divisions where division_id = p_division_id for update;
  if v_division.division_id is null or not v_division.is_open then raise exception 'This category is not open for registration.'; end if;
  select * into v_tournament from tournaments where tournament_id = v_division.tournament_id;
  if v_tournament.status <> 'Open' then raise exception 'This tournament is not open for registration.'; end if;
  if now() < v_tournament.registration_open_at or now() > v_tournament.registration_close_at then
    raise exception 'Registration is closed for this tournament.';
  end if;

  if not coalesce((p_consents ->> 'pdpa')::boolean, false)
     or not coalesce((p_consents ->> 'photo_video')::boolean, false)
     or not coalesce((p_consents ->> 'accuracy')::boolean, false) then
    raise exception 'Please accept the required consents.';
  end if;

  if exists (
    select 1 from registrations r where r.main_player_id = v_player.player_id
      and r.division_id = p_division_id and r.registration_status <> 'REJECTED'
  ) then raise exception 'You already have an application for this category.'; end if;

  if upper(v_division.format) = 'DOUBLES' then
    v_partner_id := nullif(trim(p_partner ->> 'player_id'), '')::uuid;
    if v_partner_id is null then raise exception 'Please select your doubles partner from the player list.'; end if;
    if v_partner_id = v_player.player_id then raise exception 'You cannot select yourself as your doubles partner.'; end if;
    select * into v_partner_player from players where player_id = v_partner_id and auth_user_id is not null;
    if v_partner_player.player_id is null then raise exception 'Selected doubles partner is not a Backspin player account.'; end if;
    if nullif(trim(p_partner ->> 'name'), '') is null
       or lower(trim(p_partner ->> 'name')) <> lower(trim(coalesce(v_partner_player.name, ''))) then
      raise exception 'Please select a valid doubles partner from the suggestions.';
    end if;
    if nullif(trim(p_partner ->> 'phone'), '') is null
       or regexp_replace(trim(p_partner ->> 'phone'), '[^0-9+]', '', 'g')
          <> regexp_replace(trim(coalesce(v_partner_player.phone, '')), '[^0-9+]', '', 'g') then
      raise exception 'Please select a valid doubles partner from the suggestions.';
    end if;
    v_partner := jsonb_build_object(
      'player_id', v_partner_player.player_id,
      'name', trim(v_partner_player.name),
      'phone', nullif(trim(v_partner_player.phone), ''),
      'level', v_partner_player.level
    );
  end if;

  select count(*) into v_active from registrations r
  where r.division_id = p_division_id
    and r.registration_status in ('SUBMITTED','PAYMENT_REQUIRED','PAYMENT_SUBMITTED','CONFIRMED');
  select * into v_elig from evaluate_eligibility(v_player.player_id, p_division_id, v_partner ->> 'name');

  if v_elig.result = 'RED' then v_status := 'REJECTED'; v_payment := 'NOT_REQUIRED';
  elsif v_active >= v_division.capacity then v_status := 'WAITING_LIST'; v_payment := 'NOT_REQUIRED';
  else v_status := 'PAYMENT_REQUIRED'; v_payment := 'PENDING'; end if;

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
    coalesce((select jsonb_agg(to_jsonb(e) - 'player_id') from external_tournament_history e where e.player_id = v_player.player_id), '[]'::jsonb),
    coalesce(p_skill_assessment, '{}'::jsonb),
    case when v_status = 'REJECTED' then v_elig.reason end
  ) returning * into v_reg;

  if v_status = 'WAITING_LIST' then insert into waiting_list_entries (registration_id, division_id) values (v_reg.registration_id, p_division_id); end if;
  insert into registration_consents (registration_id, consent_type, accepted, language, consent_version) values
    (v_reg.registration_id, 'PDPA', true, v_lang, 'v1'),
    (v_reg.registration_id, 'PHOTO_VIDEO', true, v_lang, 'v1'),
    (v_reg.registration_id, 'MARKETING', coalesce((p_consents ->> 'marketing')::boolean, false), v_lang, 'v1');
  insert into registration_timeline (registration_id, from_status, to_status, event, actor_type, actor_id)
    values (v_reg.registration_id, null, v_status, 'SUBMITTED', 'PLAYER', auth.uid()::text);
  return v_reg;
end;
$$;

revoke all on function public.submit_registration(uuid, jsonb, jsonb, jsonb, jsonb, jsonb, text) from public, anon;
grant execute on function public.submit_registration(uuid, jsonb, jsonb, jsonb, jsonb, jsonb, text) to authenticated;
notify pgrst, 'reload schema';
