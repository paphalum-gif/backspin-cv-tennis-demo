-- Preserve Admin eligibility review when a flagged applicant leaves the waiting list.
-- Also keep payment_submissions in sync when Admin rejects an application after slip upload.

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

    if v_from_status = 'PAYMENT_SUBMITTED' then
      update public.payment_submissions
      set payment_status = 'REJECTED',
          reject_reason = trim(p_reason),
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
        raise exception 'No pending payment submission was found to reject.';
      end if;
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

    -- A flagged applicant must still pass Admin review before being asked to pay.
    if v_reg.eligibility_result = 'YELLOW' then
      v_to_status := 'SUBMITTED';
      update public.registrations
      set registration_status = v_to_status,
          payment_status = 'NOT_REQUIRED',
          admin_note = coalesce(nullif(trim(p_note), ''), admin_note),
          updated_at = now()
      where registration_id = p_registration_id
      returning * into v_reg;
    else
      v_to_status := 'PAYMENT_REQUIRED';
      update public.registrations
      set registration_status = v_to_status,
          payment_status = 'PENDING',
          admin_note = coalesce(nullif(trim(p_note), ''), admin_note),
          updated_at = now()
      where registration_id = p_registration_id
      returning * into v_reg;
    end if;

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
