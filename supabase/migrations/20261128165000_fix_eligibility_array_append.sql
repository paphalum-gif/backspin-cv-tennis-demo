-- P0 business-rule hardening:
-- 1) Eligibility has a real GREEN state.
-- 2) Payment slips cannot be submitted after the configured deadline.

alter table public.registrations
  drop constraint if exists registrations_eligibility_result_check;

alter table public.registrations
  add constraint registrations_eligibility_result_check
  check (eligibility_result in ('GREEN','YELLOW','RED'));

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
    if h.fmt = v_discipline and h.lvl > v_level then
      v_red := 'Backspin Champion at a higher level in the same discipline.';
    elsif h.fmt = v_discipline and h.lvl = v_level then
      v_yellow := array_append(v_yellow, 'Backspin Champion at the same level requires Admin validation.');
    elsif h.fmt is not null and h.fmt <> v_discipline then
      v_yellow := array_append(v_yellow, 'Champion history in another discipline requires Admin validation.');
    end if;
  end loop;

  for h in
    select upper(e.format) as fmt, e.level as lvl
    from external_tournament_history e
    where e.player_id = p_player_id and lower(coalesce(e.result, '')) = 'champion'
  loop
    if h.fmt = v_discipline and h.lvl > v_level then
      v_red := 'External Champion at a higher level in the same discipline.';
    elsif h.fmt = v_discipline and h.lvl = v_level then
      v_yellow := array_append(v_yellow, 'External Champion at the same level requires Admin validation.');
    elsif h.fmt is not null and h.fmt <> v_discipline then
      v_yellow := array_append(v_yellow, 'Cross-discipline tournament history requires Admin validation.');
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
      v_yellow := array_append(v_yellow, 'Doubles partner change requires Admin validation.');
    end if;
  end if;

  if v_red is not null then
    return query select 'RED'::text, v_red;
  elsif array_length(v_yellow, 1) > 0 then
    return query select 'YELLOW'::text, array_to_string(array(select distinct unnest(v_yellow)), ' ');
  else
    return query select 'GREEN'::text, 'Eligible to continue.'::text;
  end if;
end;
$$;

create or replace function public.submit_payment_slip(
  p_registration_id uuid,
  p_slip_path text,
  p_reference text default null
)
returns registrations
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_reg registrations;
  v_deadline timestamptz;
begin
  select r.* into v_reg
  from registrations r
  join players p on p.player_id = r.main_player_id
  where r.registration_id = p_registration_id
    and p.auth_user_id = auth.uid()
  for update of r;

  if v_reg.registration_id is null then
    raise exception 'Application not found.';
  end if;

  if v_reg.registration_status <> 'PAYMENT_REQUIRED' then
    raise exception 'This application is not waiting for payment.';
  end if;

  select coalesce(v_reg.payment_deadline_override_at, t.payment_deadline_at)
    into v_deadline
  from tournaments t
  where t.tournament_id = v_reg.tournament_id;

  if v_deadline is not null and now() > v_deadline then
    raise exception 'The payment deadline has passed. Please contact Backspin Admin.';
  end if;

  if p_slip_path is null or split_part(p_slip_path, '/', 1) <> p_registration_id::text then
    raise exception 'Invalid payment slip path.';
  end if;

  insert into payment_submissions (registration_id, slip_storage_path, slip_reference, payment_status)
  values (p_registration_id, p_slip_path, nullif(trim(p_reference), ''), 'SUBMITTED');

  update registrations
     set registration_status = 'PAYMENT_SUBMITTED',
         payment_status = 'SUBMITTED',
         updated_at = now()
   where registration_id = p_registration_id
  returning * into v_reg;

  insert into registration_timeline (registration_id, from_status, to_status, event, actor_type, actor_id)
  values (p_registration_id, 'PAYMENT_REQUIRED', 'PAYMENT_SUBMITTED', 'PAYMENT_SLIP_SUBMITTED', 'PLAYER', auth.uid()::text);

  return v_reg;
end;
$$;

revoke all on function public.submit_payment_slip(uuid, text, text) from public, anon;
grant execute on function public.submit_payment_slip(uuid, text, text) to authenticated;
