create or replace function public.resolve_line_player(
  p_line_id text,
  p_name text default null,
  p_email text default null,
  p_phone text default null
)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_player public.players%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if nullif(trim(p_line_id), '') is null then
    raise exception 'LINE user ID is required';
  end if;

  -- Canonical mapping: LINE identity -> player.
  select p.*
    into v_player
    from public.player_identities pi
    join public.players p on p.player_id = pi.player_id
   where pi.provider = 'line'
     and pi.provider_subject = p_line_id
   limit 1;

  -- Legacy mapping: players.line_id.
  if not found then
    select *
      into v_player
      from public.players
     where line_id = p_line_id
     limit 1;
  end if;

  if found then
    if v_player.auth_user_id is not null and v_player.auth_user_id <> v_uid then
      raise exception 'This LINE account is already linked to another Backspin player.';
    end if;

    update public.players
       set auth_user_id = v_uid,
           name = coalesce(nullif(name, ''), nullif(p_name, '')),
           email = coalesce(email, nullif(p_email, '')),
           phone = coalesce(phone, nullif(p_phone, '')),
           line_id = p_line_id,
           updated_at = now()
     where player_id = v_player.player_id
     returning * into v_player;
  else
    insert into public.players (
      auth_user_id, name, email, phone, line_id,
      profile_photo_path, verification_status
    )
    values (
      v_uid, nullif(p_name, ''), nullif(p_email, ''), nullif(p_phone, ''), p_line_id,
      null, 'Unverified'
    )
    returning * into v_player;
  end if;

  insert into public.player_identities (
    player_id, provider, provider_subject
  )
  values (v_player.player_id, 'line', p_line_id)
  on conflict (provider, provider_subject) do update
    set player_id = excluded.player_id;

  return v_player;
end;
$$;

revoke all on function public.resolve_line_player(text,text,text,text) from public;
grant execute on function public.resolve_line_player(text,text,text,text) to authenticated;
