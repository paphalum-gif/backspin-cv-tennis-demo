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

