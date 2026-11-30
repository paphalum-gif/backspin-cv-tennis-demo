-- Safely recover/ensure a Backspin player from the verified Supabase LINE identity.
-- The security-definer function reads the authenticated user's custom:line identity
-- directly from auth.identities, so player_identities RLS cannot hide legacy links.

create or replace function public.ensure_player_for_current_line_user()
returns public.players
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $function$
declare
  v_uid uuid := auth.uid();
  v_line_identity auth.identities%rowtype;
  v_identity_data jsonb;
  v_line_subject text;
  v_line_name text;
  v_line_email text;
  v_line_picture text;
  v_player public.players%rowtype;
  v_identity_player public.players%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required'
      using errcode = '42501';
  end if;

  select *
    into v_line_identity
  from auth.identities
  where user_id = v_uid
    and provider = 'custom:line'
  order by updated_at desc nulls last, created_at desc
  limit 1;

  if not found then
    raise exception 'No verified LINE identity is linked to this login'
      using errcode = '42501';
  end if;

  v_identity_data := coalesce(v_line_identity.identity_data, '{}'::jsonb);
  v_line_subject := coalesce(
    nullif(v_identity_data ->> 'sub', ''),
    nullif(v_line_identity.provider_id, ''),
    nullif(v_identity_data ->> 'userId', '')
  );

  if v_line_subject is null then
    raise exception 'LINE identity is missing its stable subject'
      using errcode = '22023';
  end if;

  v_line_name := coalesce(
    nullif(v_identity_data ->> 'name', ''),
    nullif(v_identity_data ->> 'displayName', ''),
    nullif(v_identity_data ->> 'display_name', ''),
    nullif(v_identity_data ->> 'full_name', ''),
    'Backspin Player'
  );
  v_line_picture := coalesce(
    nullif(v_identity_data ->> 'picture', ''),
    nullif(v_identity_data ->> 'pictureUrl', ''),
    nullif(v_identity_data ->> 'avatar_url', '')
  );

  select coalesce(nullif(v_identity_data ->> 'email', ''), u.email)
    into v_line_email
  from auth.users u
  where u.id = v_uid;

  -- Serialize parallel callback/page requests for the same LINE subject and user.
  perform pg_advisory_xact_lock(hashtextextended('line:' || v_line_subject, 0));
  perform pg_advisory_xact_lock(hashtextextended('user:' || v_uid::text, 1));

  select *
    into v_player
  from public.players
  where auth_user_id = v_uid
  for update;

  if found then
    select p.*
      into v_identity_player
    from public.player_identities pi
    join public.players p on p.player_id = pi.player_id
    where pi.provider = 'line'
      and pi.provider_subject = v_line_subject
    for update of p;

    if found and v_identity_player.player_id <> v_player.player_id then
      raise exception 'This LINE account is already linked to another Backspin player'
        using errcode = '23505';
    end if;

    if not found then
      if exists (
        select 1
        from public.player_identities pi
        where pi.provider = 'line'
          and pi.player_id = v_player.player_id
          and pi.provider_subject <> v_line_subject
      ) then
        raise exception 'This Backspin player is linked to a different LINE account'
          using errcode = '23505';
      end if;

      insert into public.player_identities(player_id, provider, provider_subject)
      values (v_player.player_id, 'line', v_line_subject);
    end if;
  else
    -- Recover the original Player by the verified LINE subject despite RLS.
    select p.*
      into v_player
    from public.player_identities pi
    join public.players p on p.player_id = pi.player_id
    where pi.provider = 'line'
      and pi.provider_subject = v_line_subject
    for update of p;

    if found then
      if v_player.auth_user_id is not null and v_player.auth_user_id <> v_uid then
        raise exception 'This LINE account is already linked to another Backspin player'
          using errcode = '23505';
      end if;

      update public.players
      set auth_user_id = v_uid,
          email = coalesce(nullif(email, ''), v_line_email),
          line_profile_photo_url = coalesce(v_line_picture, line_profile_photo_url),
          updated_at = now()
      where player_id = v_player.player_id
      returning * into v_player;
    else
      insert into public.players(
        auth_user_id, name, email, profile_photo_path,
        line_profile_photo_url, verification_status
      )
      values (
        v_uid, v_line_name, v_line_email, null,
        v_line_picture, 'Unverified'
      )
      returning * into v_player;

      insert into public.player_identities(player_id, provider, provider_subject)
      values (v_player.player_id, 'line', v_line_subject);
    end if;
  end if;

  update public.players
  set email = coalesce(nullif(email, ''), v_line_email),
      line_profile_photo_url = coalesce(v_line_picture, line_profile_photo_url),
      updated_at = now()
  where player_id = v_player.player_id
  returning * into v_player;

  return v_player;
end;
$function$;

revoke all on function public.ensure_player_for_current_line_user() from public;
revoke all on function public.ensure_player_for_current_line_user() from anon;
grant execute on function public.ensure_player_for_current_line_user() to authenticated;
