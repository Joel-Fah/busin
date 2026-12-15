-- A school asks for mobile money, and BusIn approves or declines (ADR 0029, point 14; #586). Before, only BusIn could start it.

create table private.mobile_money_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'approved', 'declined', 'cancelled')),
  requested_by uuid references public.profiles (id) on delete set null,
  requested_at timestamptz not null default clock_timestamp(),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  reason text check (reason is null or char_length(reason) <= 500)
);
alter table private.mobile_money_requests enable row level security;
alter table private.mobile_money_requests force row level security;
revoke all on private.mobile_money_requests from public, anon, authenticated;
create unique index mobile_money_requests_one_open on private.mobile_money_requests (school_id) where status = 'open';
create index mobile_money_requests_school_idx on private.mobile_money_requests (school_id, requested_at desc);

-- Where the school stands: on, still on its free trial, and its last request.
create function public.admin_mobile_money() returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_school uuid := private.my_school_id();
begin
  if not private.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'enabled', private.mobile_money_enabled(v_school),
    'trial', private.on_trial(v_school),
    'request', (select jsonb_build_object('id', m.id, 'status', m.status, 'requested_at', m.requested_at, 'decided_at', m.decided_at, 'reason', m.reason)
                from private.mobile_money_requests m where m.school_id = v_school order by m.requested_at desc limit 1)
  );
end;
$$;
revoke execute on function public.admin_mobile_money() from public, anon;
grant execute on function public.admin_mobile_money() to authenticated;

-- Asks for it. Refusals: 42501, 55000 already_on, on_trial (billing is accepted first) or already_asked.
create function public.admin_request_mobile_money() returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_school uuid := private.my_school_id();
  v_id uuid;
begin
  if not private.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  perform 1 from public.schools where id = v_school for update;
  if private.on_trial(v_school) then
    raise exception 'on_trial' using errcode = '55000';
  end if;
  if private.mobile_money_enabled(v_school) then
    raise exception 'already_on' using errcode = '55000';
  end if;
  if exists (select 1 from private.mobile_money_requests m where m.school_id = v_school and m.status = 'open') then
    raise exception 'already_asked' using errcode = '55000';
  end if;
  insert into private.mobile_money_requests (school_id, requested_by) values (v_school, (select auth.uid())) returning id into v_id;
  perform private.write_audit(v_school, (select auth.uid()), 'mobile_money.requested', 'school', v_school, jsonb_build_object('request_id', v_id));
  return v_id;
end;
$$;
revoke execute on function public.admin_request_mobile_money() from public, anon;
grant execute on function public.admin_request_mobile_money() to authenticated;

-- Takes it back while it waits. Refusals: 42501, 55000 not_requested.
create function public.admin_cancel_mobile_money_request() returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_school uuid := private.my_school_id();
  v_id uuid;
begin
  if not private.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  update private.mobile_money_requests set status = 'cancelled', decided_by = (select auth.uid()), decided_at = now()
  where school_id = v_school and status = 'open' returning id into v_id;
  if v_id is null then
    raise exception 'not_requested' using errcode = '55000';
  end if;
  perform private.write_audit(v_school, (select auth.uid()), 'mobile_money.request_cancelled', 'school', v_school, jsonb_build_object('request_id', v_id));
end;
$$;
revoke execute on function public.admin_cancel_mobile_money_request() from public, anon;
grant execute on function public.admin_cancel_mobile_money_request() to authenticated;

-- BusIn's answer. Approving switches mobile money on, and with p_start_charges starts BusIn's charges that day when they
-- have no first day yet. Declining needs a reason, which the school reads. Refusals: 42501, P0002 not_found, 55000
-- not_requested or on_trial, 22023 reason_required, reason_too_short or reason_too_long.
create function public.platform_decide_mobile_money(p_request uuid, p_approve boolean, p_reason text default null, p_start_charges boolean default false) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_request private.mobile_money_requests;
  v_reason text;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admins only' using errcode = '42501';
  end if;
  if p_approve is null then
    raise exception 'bad_setting' using errcode = '22023';
  end if;
  if not p_approve then
    v_reason := private.clean_reason(p_reason, true);
  end if;
  select * into v_request from private.mobile_money_requests where id = p_request for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_request.status <> 'open' then
    raise exception 'not_requested' using errcode = '55000';
  end if;
  if p_approve and private.on_trial(v_request.school_id) then
    raise exception 'on_trial' using errcode = '55000';
  end if;
  if p_approve then
    -- The trigger below closes the request.
    insert into private.school_payment_terms (school_id, enabled, charges_from, updated_by)
    values (v_request.school_id, true, case when p_start_charges then private.school_today(v_request.school_id) end, (select auth.uid()))
    on conflict (school_id) do update
      set enabled = true, charges_from = coalesce(school_payment_terms.charges_from, excluded.charges_from), updated_at = now(), updated_by = excluded.updated_by;
  else
    update private.mobile_money_requests set status = 'declined', decided_by = (select auth.uid()), decided_at = now(), reason = v_reason where id = p_request;
  end if;
  perform private.write_platform_audit(case when p_approve then 'mobile_money.approved' else 'mobile_money.declined' end, v_request.school_id, 'school', v_request.school_id,
    jsonb_strip_nulls(jsonb_build_object('request_id', p_request, 'reason', v_reason, 'start_charges', case when p_approve then coalesce(p_start_charges, false) end)));
end;
$$;
revoke execute on function public.platform_decide_mobile_money(uuid, boolean, text, boolean) from public, anon;
grant execute on function public.platform_decide_mobile_money(uuid, boolean, text, boolean) to authenticated;

-- Switched on, here or on the school's page: a request still waiting has its answer.
create function private.close_mobile_money_request() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update private.mobile_money_requests set status = 'approved', decided_by = new.updated_by, decided_at = now()
  where school_id = new.school_id and status = 'open';
  return null;
end;
$$;
revoke execute on function private.close_mobile_money_request() from public;
create trigger school_payment_terms_close_request after insert or update on private.school_payment_terms
  for each row when (new.enabled) execute function private.close_mobile_money_request();

CREATE OR REPLACE FUNCTION public.platform_payment_alerts()
 RETURNS TABLE(kind text, id uuid, school_id uuid, school_name text, amount_xaf integer, status text, code text, at timestamp with time zone, admins integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admins only' using errcode = '42501';
  end if;
  return query
  select x.kind, x.id, x.school_id, x.school_name, x.amount_xaf, x.status, x.code, x.at, private.school_admin_count(x.school_id)
  from (
    select 'payment'::text as kind, p.id, p.school_id, s.name as school_name, p.total_xaf as amount_xaf, p.status, p.failure_code as code, p.updated_at as at
    from public.payments p join public.schools s on s.id = p.school_id where p.status = 'needs_attention'
    union all
    select 'refund', r.id, r.school_id, s.name, r.total_xaf, r.status, r.failure_code, r.updated_at
    from public.refunds r join public.schools s on s.id = r.school_id where r.status = 'needs_attention'
    union all
    select 'payout', o.id, o.school_id, s.name, o.amount_xaf, o.status, o.failure_code, o.updated_at
    from public.payouts o join public.schools s on s.id = o.school_id
    where o.status in ('failed', 'needs_attention') and o.updated_at > now() - interval '14 days'
      and not exists (select 1 from public.payouts n where n.retry_of = o.id)
    union all
    -- A withdrawal BusIn promised by a date that is near or past.
    select 'withdrawal', o.id, o.school_id, s.name, o.amount_xaf, o.status, case when o.due_at < now() then 'late' else 'soon' end, o.due_at
    from public.payouts o join public.schools s on s.id = o.school_id
    where o.status = 'requested' and o.due_at < now() + interval '3 days'
    union all
    -- An invoice past its date and still owed; approvals by receipt are paused after some days more.
    select 'invoice', i.id, i.school_id, s.name, i.amount_xaf, i.status, case when private.approvals_paused(i.school_id) then 'paused' else 'late' end, i.due_date::timestamptz
    from public.busin_invoices i join public.schools s on s.id = i.school_id
    where i.status = 'open' and i.due_date < private.school_today(i.school_id) and (select b.owed_xaf from private.school_balance(i.school_id) b) > 0
    union all
    -- A school asking for mobile money. The code says whether BusIn's charges already have a first day.
    select 'mobile_money', m.id, m.school_id, s.name, null::integer, m.status,
      case when exists (select 1 from private.school_payment_terms t where t.school_id = m.school_id and t.charges_from is not null) then 'charged' else 'no_charges' end, m.requested_at
    from private.mobile_money_requests m join public.schools s on s.id = m.school_id where m.status = 'open'
    union all
    select 'payout_account', a.id, a.school_id, s.name, null::integer, a.status, a.provider, a.proposed_at
    from public.school_payout_accounts a join public.schools s on s.id = a.school_id where a.status = 'proposed'
  ) x
  order by x.at desc
  limit 200;
end;
$function$;
