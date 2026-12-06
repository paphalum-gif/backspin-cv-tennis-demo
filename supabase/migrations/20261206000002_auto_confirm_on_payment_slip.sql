CREATE OR REPLACE FUNCTION public.submit_payment_slip(
  p_registration_id uuid,
  p_slip_path text,
  p_reference text DEFAULT NULL::text
)
RETURNS public.registrations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_reg public.registrations;
begin
  select r.* into v_reg
  from public.registrations r
  join public.players p on p.player_id = r.main_player_id
  where r.registration_id = p_registration_id
    and p.auth_user_id = auth.uid()
  for update of r;

  if v_reg.registration_id is null then
    raise exception 'Application not found.';
  end if;
  if v_reg.registration_status <> 'PAYMENT_REQUIRED' then
    raise exception 'This application is not waiting for payment.';
  end if;
  if p_slip_path is null or split_part(p_slip_path, '/', 1) <> p_registration_id::text then
    raise exception 'Invalid payment slip path.';
  end if;

  insert into public.payment_submissions (
    registration_id, slip_storage_path, slip_reference, payment_status, verified_at
  ) values (
    p_registration_id, p_slip_path, nullif(trim(p_reference), ''), 'PAID', now()
  );

  update public.registrations
     set registration_status = 'CONFIRMED',
         payment_status = 'PAID',
         confirmed_at = now(),
         updated_at = now()
   where registration_id = p_registration_id
  returning * into v_reg;

  insert into public.registration_timeline
    (registration_id, from_status, to_status, event, actor_type, actor_id, metadata)
  values
    (p_registration_id, 'PAYMENT_REQUIRED', 'CONFIRMED', 'PAYMENT_SLIP_UPLOADED_AUTO_CONFIRMED', 'PLAYER', auth.uid()::text,
     jsonb_build_object('payment_status', 'PAID', 'slip_path', p_slip_path));

  return v_reg;
end;
$function$;

REVOKE ALL ON FUNCTION public.submit_payment_slip(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.submit_payment_slip(uuid, text, text) TO authenticated;
