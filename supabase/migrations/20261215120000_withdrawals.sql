-- Withdrawals on request (ADR 0029, changed by the owner on 2026-12-15), instead of a payout every Monday.
-- A school's administrator asks for an amount of its available balance and is told the date it is paid by (14 days, a
-- setting). The amount leaves the balance at once. BusIn releases the request, which the reconciler then sends to
-- pawaPay like any payout, or declines it with a reason; the school can cancel it until then. A request declined,
-- cancelled or failed puts the amount back. A payout that failed can be sent again, with the date first promised.

-- ---------------------------------------------------------------- the setting and the new states
alter table private.payment_settings
  add column payout_days smallint not null default 14 check (payout_days between 1 and 60);
comment on column private.payment_settings.payout_days is
  'Days BusIn has to pay a withdrawal. A change applies to new requests only: a date already promised does not move.';
comment on column private.payment_settings.payout_min_xaf is 'The smallest withdrawal.';

alter table public.payouts drop constraint payouts_status_check;
alter table public.payouts
  add constraint payouts_status_check check (status in ('requested', 'declined', 'cancelled', 'queued', 'accepted', 'processing',
                                                        'in_reconciliation', 'completed', 'failed', 'needs_attention')),
  add column requested_by uuid references public.profiles (id) on delete set null,
  add column due_at timestamptz,
  add column decided_by uuid,
  add column decided_at timestamptz,
  -- Why BusIn declined it, for the school to read.
  add column decline_reason text check (decline_reason is null or char_length(decline_reason) <= 500),
  -- The failed payout this one sends again: pawaPay knows a payout by its id, so a new try needs a new one.
  add column retry_of uuid unique references public.payouts (id) on delete cascade;
create index payouts_requested_by_idx on public.payouts (requested_by);
create index payouts_requested_due_idx on public.payouts (due_at) where status = 'requested';

-- One at a time per school, from the request to the result.
drop index public.payouts_one_open_per_school;
create unique index payouts_one_open_per_school on public.payouts (school_id)
  where status in ('requested', 'queued', 'accepted', 'processing', 'in_reconciliation', 'needs_attention');

-- The school's administrators read everything about their payouts but who decided at BusIn.
revoke select on public.payouts from authenticated;
grant select (id, school_id, account_id, amount_xaf, provider, phone_masked, status, failure_code, provider_txn, created_at,
              updated_at, completed_at, requested_by, due_at, decided_at, decline_reason, retry_of)
  on public.payouts to authenticated;

-- ---------------------------------------------------------------- no more weekly payouts
select cron.unschedule('busin-plan-payouts');
drop function private.plan_payouts();

-- An open invoice whose debt has since been covered by payments is voided (the weekly payouts did it).
create function private.void_covered_invoices() returns void
language sql security definer
set search_path = ''
as $$
  update public.busin_invoices i set status = 'void'
  where i.status = 'open' and (select b.owed_xaf from private.school_balance(i.school_id) b) = 0
$$;
revoke execute on function private.void_covered_invoices() from public;

create or replace function private.issue_invoices(p_month date default null) returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_month date := date_trunc('month', coalesce(p_month, (now() at time zone 'UTC')::date))::date;
  v_count integer := 0;
  r record;
begin
  perform private.void_covered_invoices();
  for r in
    select s.id as school_id, b.owed_xaf
    from public.schools s
    cross join lateral private.school_balance(s.id) b
    where b.owed_xaf > 0
      and not exists (select 1 from public.busin_invoices i where i.school_id = s.id and (i.status = 'open' or i.month = v_month))
  loop
    insert into public.busin_invoices (school_id, number, month, amount_xaf, due_date)
    values (r.school_id, private.next_receipt_no('BF'), v_month, r.owed_xaf, v_month + 14);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------- what the wallet can still pay
-- What a school asked for or is being sent, and has not received: out of its balance, but still in BusIn's wallet.
create function private.unpaid_withdrawals(p_school uuid) returns integer
language sql stable security definer
set search_path = ''
as $$
  select coalesce(sum(o.amount_xaf), 0)::integer from public.payouts o
  where o.school_id = p_school and o.status in ('requested', 'queued', 'accepted', 'processing', 'in_reconciliation', 'needs_attention')
$$;
revoke execute on function private.unpaid_withdrawals(uuid) from public;

-- The wallet's last reading, moved by what the books recorded since (or the books alone before the first reading), less
-- the payouts and refunds on their way, with what sending them costs.
create function private.wallet_free() returns integer
language sql stable security definer
set search_path = ''
as $$
  select (
    private.book_balance()
    + coalesce((select w.balance_xaf - w.book_xaf from private.wallet_snapshots w order by w.taken_at desc limit 1), 0)
    - coalesce((select sum(o.amount_xaf + coalesce(private.transfer_cost(o.provider, 'payout', o.amount_xaf), 0)) from public.payouts o
                where o.status in ('queued', 'accepted', 'processing', 'in_reconciliation', 'needs_attention')), 0)
    - coalesce((select sum(r.total_xaf + coalesce(private.transfer_cost(p.provider, 'refund', r.total_xaf), 0))
                from public.refunds r join public.payments p on p.id = r.payment_id
                where r.status in ('queued', 'accepted', 'processing', 'in_reconciliation', 'needs_attention')), 0)
  )::integer
$$;
revoke execute on function private.wallet_free() from public;

-- ---------------------------------------------------------------- the school asks
-- Refusals: 42501; 22023 bad_amount, below_min or above_available; 55000 no_number or already_open.
create function public.admin_request_withdrawal(p_amount_xaf integer)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_school uuid := private.my_school_id();
  v_settings private.payment_settings;
  v_account public.school_payout_accounts;
  v_id uuid;
begin
  if not private.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_amount_xaf is null or p_amount_xaf <= 0 then
    raise exception 'bad_amount' using errcode = '22023';
  end if;
  select * into v_settings from private.payment_settings;
  -- One request at a time is read and written for a school.
  perform 1 from public.schools s where s.id = v_school for no key update;
  if private.unpaid_withdrawals(v_school) > 0 then
    raise exception 'already_open' using errcode = '55000';
  end if;
  select * into v_account from public.school_payout_accounts a where a.school_id = v_school and a.status = 'active';
  if not found then
    raise exception 'no_number' using errcode = '55000';
  end if;
  if p_amount_xaf < v_settings.payout_min_xaf then
    raise exception 'below_min' using errcode = '22023';
  end if;
  if p_amount_xaf > (select b.available_xaf from private.school_balance(v_school) b) then
    raise exception 'above_available' using errcode = '22023';
  end if;
  insert into public.payouts (school_id, account_id, amount_xaf, provider, phone_masked, status, requested_by, due_at)
  values (v_school, v_account.id, p_amount_xaf, v_account.provider, left(v_account.phone, 4) || '*****' || right(v_account.phone, 3),
          'requested', v_actor, now() + make_interval(days => v_settings.payout_days))
  returning id into v_id;
  insert into public.school_ledger (school_id, kind, amount_xaf, payout_id) values (v_school, 'payout', -p_amount_xaf, v_id);
  perform private.write_audit(v_school, v_actor, 'withdrawal.requested', 'school', v_school, jsonb_build_object('payout_id', v_id, 'amount', p_amount_xaf));
  return v_id;
end;
$$;
revoke execute on function public.admin_request_withdrawal(integer) from public, anon;
grant execute on function public.admin_request_withdrawal(integer) to authenticated;

-- Any administrator of the school takes the request back, until BusIn releases it. Refusals: 42501, P0002 not_found,
-- 55000 not_requested.
create function public.admin_cancel_withdrawal(p_payout uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_school uuid := private.my_school_id();
  v_payout public.payouts;
begin
  if not private.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  select * into v_payout from public.payouts where id = p_payout and school_id = v_school for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_payout.status <> 'requested' then
    raise exception 'not_requested' using errcode = '55000';
  end if;
  update public.payouts set status = 'cancelled', decided_at = now(), updated_at = now() where id = p_payout;
  insert into public.school_ledger (school_id, kind, amount_xaf, payout_id) values (v_school, 'payout_reversal', v_payout.amount_xaf, p_payout);
  perform private.write_audit(v_school, v_actor, 'withdrawal.cancelled', 'school', v_school, jsonb_build_object('payout_id', p_payout, 'amount', v_payout.amount_xaf));
end;
$$;
revoke execute on function public.admin_cancel_withdrawal(uuid) from public, anon;
grant execute on function public.admin_cancel_withdrawal(uuid) to authenticated;

-- ---------------------------------------------------------------- BusIn decides
-- Requests to decide, the nearest date first, then each school's last payout when it failed and can be sent again.
create function public.platform_withdrawals()
returns table (id uuid, school_id uuid, school_name text, amount_xaf integer, status text, failure_code text, requested_at timestamptz,
               due_at timestamptz, requested_by_name text, provider text, phone_masked text, account_name text, usable_from timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admins only' using errcode = '42501';
  end if;
  return query
  select o.id, o.school_id, s.name, o.amount_xaf, o.status, o.failure_code, o.created_at, o.due_at, coalesce(p.full_name, p.email),
         -- The number it would go to now: the one in use, which may have changed since.
         a.provider, left(a.phone, 4) || '*****' || right(a.phone, 3), a.account_name, a.usable_from
  from public.payouts o
  join public.schools s on s.id = o.school_id
  left join public.profiles p on p.id = o.requested_by
  left join public.school_payout_accounts a on a.school_id = o.school_id and a.status = 'active'
  where o.status = 'requested'
     or (o.status = 'failed' and not exists (select 1 from public.payouts n where n.school_id = o.school_id and (n.retry_of = o.id or n.created_at > o.created_at)))
  order by (o.status = 'failed'), o.due_at nulls last, o.created_at
  limit 200;
end;
$$;
revoke execute on function public.platform_withdrawals() from public, anon;
grant execute on function public.platform_withdrawals() to authenticated;

-- The school's number in use, if this amount can be sent to it now. One release at a time reads the wallet.
-- Refusals: 55000 no_number, number_waiting or wallet_low.
create function private.payable_account(p_school uuid, p_amount_xaf integer) returns public.school_payout_accounts
language plpgsql security definer
set search_path = ''
as $$
declare
  v_account public.school_payout_accounts;
begin
  perform pg_advisory_xact_lock(hashtext('busin-wallet'));
  select * into v_account from public.school_payout_accounts a where a.school_id = p_school and a.status = 'active';
  if not found then
    raise exception 'no_number' using errcode = '55000';
  end if;
  if v_account.usable_from is null or v_account.usable_from > now() then
    raise exception 'number_waiting' using errcode = '55000';
  end if;
  if private.wallet_free() < p_amount_xaf + coalesce(private.transfer_cost(v_account.provider, 'payout', p_amount_xaf), 0) then
    raise exception 'wallet_low' using errcode = '55000';
  end if;
  return v_account;
end;
$$;
revoke execute on function private.payable_account(uuid, integer) from public;

-- Sends a request on its way: the reconciler passes it to pawaPay within minutes. It goes to the number in use now.
-- Refusals: 42501, P0002 not_found, 55000 not_requested, balance_short (refunds since then took more than the school
-- has), no_number, number_waiting or wallet_low.
create function public.platform_release_withdrawal(p_payout uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_payout public.payouts;
  v_account public.school_payout_accounts;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admins only' using errcode = '42501';
  end if;
  select * into v_payout from public.payouts where id = p_payout for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_payout.status <> 'requested' then
    raise exception 'not_requested' using errcode = '55000';
  end if;
  if (select b.owed_xaf from private.school_balance(v_payout.school_id) b) > 0 then
    raise exception 'balance_short' using errcode = '55000';
  end if;
  v_account := private.payable_account(v_payout.school_id, v_payout.amount_xaf);
  update public.payouts
  set status = 'queued', decided_by = (select auth.uid()), decided_at = now(), updated_at = now(), account_id = v_account.id,
      provider = v_account.provider, phone_masked = left(v_account.phone, 4) || '*****' || right(v_account.phone, 3)
  where id = p_payout;
  perform private.write_platform_audit('withdrawal.released', v_payout.school_id, 'payout', p_payout, jsonb_build_object('amount', v_payout.amount_xaf));
end;
$$;
revoke execute on function public.platform_release_withdrawal(uuid) from public, anon;
grant execute on function public.platform_release_withdrawal(uuid) to authenticated;

-- Refuses a request, with a reason the school reads. Refusals: 42501, P0002 not_found, 55000 not_requested, 22023
-- reason_required, reason_too_short or reason_too_long.
create function public.platform_decline_withdrawal(p_payout uuid, p_reason text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_payout public.payouts;
  v_reason text;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admins only' using errcode = '42501';
  end if;
  v_reason := private.clean_reason(p_reason, true);
  select * into v_payout from public.payouts where id = p_payout for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_payout.status <> 'requested' then
    raise exception 'not_requested' using errcode = '55000';
  end if;
  update public.payouts
  set status = 'declined', decided_by = (select auth.uid()), decided_at = now(), updated_at = now(), decline_reason = v_reason
  where id = p_payout;
  insert into public.school_ledger (school_id, kind, amount_xaf, payout_id) values (v_payout.school_id, 'payout_reversal', v_payout.amount_xaf, p_payout);
  perform private.write_platform_audit('withdrawal.declined', v_payout.school_id, 'payout', p_payout,
    jsonb_build_object('amount', v_payout.amount_xaf, 'reason', v_reason));
end;
$$;
revoke execute on function public.platform_decline_withdrawal(uuid, text) from public, anon;
grant execute on function public.platform_decline_withdrawal(uuid, text) to authenticated;

-- Sends a failed payout again as a new one, with the date first promised. Its amount went back to the balance when it
-- failed and leaves it again. Refusals: 42501, P0002 not_found, 55000 not_failed, already_open, balance_short,
-- no_number, number_waiting or wallet_low.
create function public.platform_resend_payout(p_payout uuid)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_payout public.payouts;
  v_account public.school_payout_accounts;
  v_id uuid;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admins only' using errcode = '42501';
  end if;
  select * into v_payout from public.payouts where id = p_payout for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_payout.status <> 'failed' or exists (select 1 from public.payouts n where n.retry_of = p_payout) then
    raise exception 'not_failed' using errcode = '55000';
  end if;
  perform 1 from public.schools s where s.id = v_payout.school_id for no key update;
  if private.unpaid_withdrawals(v_payout.school_id) > 0 then
    raise exception 'already_open' using errcode = '55000';
  end if;
  if (select b.available_xaf from private.school_balance(v_payout.school_id) b) < v_payout.amount_xaf then
    raise exception 'balance_short' using errcode = '55000';
  end if;
  v_account := private.payable_account(v_payout.school_id, v_payout.amount_xaf);
  insert into public.payouts (school_id, account_id, amount_xaf, provider, phone_masked, status, requested_by, due_at, decided_by, decided_at, retry_of)
  values (v_payout.school_id, v_account.id, v_payout.amount_xaf, v_account.provider, left(v_account.phone, 4) || '*****' || right(v_account.phone, 3),
          'queued', v_payout.requested_by, v_payout.due_at, (select auth.uid()), now(), p_payout)
  returning id into v_id;
  insert into public.school_ledger (school_id, kind, amount_xaf, payout_id) values (v_payout.school_id, 'payout', -v_payout.amount_xaf, v_id);
  perform private.write_platform_audit('withdrawal.resent', v_payout.school_id, 'payout', v_id,
    jsonb_build_object('amount', v_payout.amount_xaf, 'failed', p_payout));
  return v_id;
end;
$$;
revoke execute on function public.platform_resend_payout(uuid) from public, anon;
grant execute on function public.platform_resend_payout(uuid) to authenticated;

-- ---------------------------------------------------------------- what changes elsewhere
-- Nothing pawaPay says applies to a payout it was never sent. A payout that fails goes back to the school's balance.
create or replace function public.settle_payout(
  p_id uuid,
  p_status text,
  p_amount text default null,
  p_currency text default null,
  p_provider_txn text default null,
  p_failure_code text default null
) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_payout public.payouts;
  v_status text := upper(btrim(coalesce(p_status, '')));
  v_new text;
begin
  select * into v_payout from public.payouts where id = p_id for update;
  if not found then
    return null;
  end if;
  -- Final, or never sent to pawaPay: nothing it says applies.
  if v_payout.status in ('completed', 'failed', 'needs_attention', 'requested', 'declined', 'cancelled') then
    return jsonb_build_object('status', v_payout.status, 'changed', false);
  end if;
  v_new := case v_status
    when 'ACCEPTED' then case when v_payout.status = 'queued' then 'accepted' end
    when 'DUPLICATE_IGNORED' then case when v_payout.status = 'queued' then 'accepted' end
    when 'ENQUEUED' then 'processing'
    when 'PROCESSING' then 'processing'
    when 'IN_RECONCILIATION' then 'in_reconciliation'
    when 'COMPLETED' then 'completed'
    when 'FAILED' then 'failed'
    when 'REJECTED' then 'failed'
    when 'NOT_FOUND' then case when v_payout.status <> 'queued' and v_payout.updated_at < now() - interval '15 minutes' then 'failed' end
    else 'needs_attention'
  end;
  if v_new = 'completed' and (
       (p_amount is not null and (p_amount !~ '^[0-9]+(\.0+)?$' or p_amount::numeric <> v_payout.amount_xaf))
       or (p_currency is not null and upper(p_currency) <> 'XAF')) then
    v_new := 'needs_attention';
  end if;
  if v_new is null or v_new = v_payout.status then
    return jsonb_build_object('status', v_payout.status, 'changed', false);
  end if;

  if v_new = 'completed' then
    update public.payouts
    set status = 'completed', completed_at = now(), updated_at = now(), failure_code = null,
        provider_txn = coalesce(left(p_provider_txn, 100), provider_txn)
    where id = p_id;
  elsif v_new = 'failed' then
    update public.payouts
    set status = 'failed', updated_at = now(),
        failure_code = left(coalesce(nullif(btrim(p_failure_code), ''), case when v_status = 'NOT_FOUND' then 'NOT_FOUND' else 'UNKNOWN' end), 64)
    where id = p_id;
    insert into public.school_ledger (school_id, kind, amount_xaf, payout_id) values (v_payout.school_id, 'payout_reversal', v_payout.amount_xaf, p_id);
  else
    update public.payouts
    set status = v_new, updated_at = now(),
        failure_code = case when v_new = 'needs_attention' then left(coalesce(nullif(btrim(p_failure_code), ''), nullif(v_status, ''), 'UNKNOWN'), 64) else failure_code end
    where id = p_id;
  end if;
  return jsonb_build_object('status', v_new, 'changed', true);
end;
$$;

create or replace function private.dispatch_payment_checks()
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if not exists (
    select 1 from public.payments p
    where p.status in ('initiated', 'accepted', 'processing', 'in_reconciliation')
      and p.created_at < now() - interval '2 minutes'
  ) and not exists (
    select 1 from public.refunds r
    where r.status = 'queued'
       or (r.status in ('accepted', 'processing', 'in_reconciliation') and r.updated_at < now() - interval '2 minutes')
  ) and not exists (
    select 1 from public.payouts o
    where o.status = 'queued'
       or (o.status in ('accepted', 'processing', 'in_reconciliation') and o.updated_at < now() - interval '2 minutes')
  ) and not (
    -- A withdrawal waits: the day's wallet reading is taken, as releasing one depends on it.
    exists (select 1 from public.payouts o where o.status = 'requested') and public.wallet_snapshot_due()
  ) then
    return;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'payments_reconcile_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'payments_reconcile_secret';
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-reconcile-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

-- The setting can be changed from the console.
create or replace function public.platform_set_payment_settings(p_settings jsonb)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_allowed text[] := array['pawapay_percent', 'pawapay_vat_percent', 'fee_buffer_percent', 'fee_min_xaf', 'student_fee_allowed', 'hold_days',
                            'payout_min_xaf', 'payout_days', 'charge_semester_xaf', 'charge_month_xaf', 'max_starts_per_hour'];
  v_key text;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admins only' using errcode = '42501';
  end if;
  if p_settings is null or jsonb_typeof(p_settings) <> 'object' then
    raise exception 'bad_setting' using errcode = '22023';
  end if;
  for v_key in select jsonb_object_keys(p_settings) loop
    if not v_key = any (v_allowed) or jsonb_typeof(p_settings -> v_key) not in ('number', 'boolean') then
      raise exception 'bad_setting' using errcode = '22023';
    end if;
  end loop;
  begin
    update private.payment_settings s set
      pawapay_percent = coalesce((p_settings ->> 'pawapay_percent')::numeric, s.pawapay_percent),
      pawapay_vat_percent = coalesce((p_settings ->> 'pawapay_vat_percent')::numeric, s.pawapay_vat_percent),
      fee_buffer_percent = coalesce((p_settings ->> 'fee_buffer_percent')::numeric, s.fee_buffer_percent),
      fee_min_xaf = coalesce((p_settings ->> 'fee_min_xaf')::integer, s.fee_min_xaf),
      student_fee_allowed = coalesce((p_settings ->> 'student_fee_allowed')::boolean, s.student_fee_allowed),
      hold_days = coalesce((p_settings ->> 'hold_days')::smallint, s.hold_days),
      payout_min_xaf = coalesce((p_settings ->> 'payout_min_xaf')::integer, s.payout_min_xaf),
      payout_days = coalesce((p_settings ->> 'payout_days')::smallint, s.payout_days),
      charge_semester_xaf = coalesce((p_settings ->> 'charge_semester_xaf')::integer, s.charge_semester_xaf),
      charge_month_xaf = coalesce((p_settings ->> 'charge_month_xaf')::integer, s.charge_month_xaf),
      max_starts_per_hour = coalesce((p_settings ->> 'max_starts_per_hour')::smallint, s.max_starts_per_hour),
      updated_at = now(), updated_by = (select auth.uid())
    -- The one row (its key is true). A WHERE is required: the API loads safeupdate, which refuses an UPDATE without one.
    where s.id;
  exception when check_violation or numeric_value_out_of_range or invalid_text_representation then
    raise exception 'bad_setting' using errcode = '22023';
  end;
  perform private.write_platform_audit('payments.settings', null, null, null, p_settings);
end;
$$;

-- The school's summary gives the days BusIn has to pay and the withdrawal still open, instead of the next Monday.
create or replace function public.admin_payment_summary(p_months integer default 6)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_school uuid := private.my_school_id();
  v_zone text;
  v_from date;
  v_months integer := least(greatest(coalesce(p_months, 6), 1), 24);
begin
  if not private.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  select timezone into v_zone from public.schools where id = v_school;
  v_from := (date_trunc('month', now() at time zone v_zone) - make_interval(months => v_months - 1))::date;

  return jsonb_build_object(
    'balance', (select to_jsonb(b) from private.school_balance(v_school) b),
    -- The platform's rules the page explains: the hold, the smallest withdrawal, and the days BusIn has to pay one.
    'hold_days', (select s.hold_days from private.payment_settings s),
    'payout_min_xaf', (select s.payout_min_xaf from private.payment_settings s),
    'payout_days', (select s.payout_days from private.payment_settings s),
    -- The withdrawal asked for or being sent, if there is one.
    'open_withdrawal', (
      select jsonb_build_object('id', o.id, 'amount_xaf', o.amount_xaf, 'status', o.status, 'requested_at', o.created_at, 'due_at', o.due_at)
      from public.payouts o
      where o.school_id = v_school
        and o.status in ('requested', 'queued', 'accepted', 'processing', 'in_reconciliation', 'needs_attention')
    ),
    'fees_paid_by', (select s.fees_paid_by from public.schools s where s.id = v_school),
    'mobile_money', private.mobile_money_enabled(v_school),
    'months', coalesce((
      with months as (
        select generate_series(v_from, date_trunc('month', now() at time zone v_zone)::date, interval '1 month')::date as month
      ),
      momo as (
        select date_trunc('month', p.completed_at at time zone v_zone)::date as month, sum(p.amount_xaf) as xaf
        from public.payments p
        where p.school_id = v_school and p.status = 'completed' and p.outcome = 'applied' and p.purpose <> 'invoice'
          and p.completed_at >= v_from
        group by 1
      ),
      receipts as (
        -- Requests approved on a receipt: the whole price, or part 1 when paid in installments.
        select date_trunc('month', s.reviewed_at at time zone v_zone)::date as month,
               sum(case when s.payment_mode = 'installments' then coalesce(i.amount_xaf, 0) else s.amount_xaf end) as xaf
        from public.subscriptions s
        left join public.subscription_installments i on i.subscription_id = s.id and i.seq = 1
        where s.school_id = v_school and s.payment_method = 'receipt' and s.reviewed_by is not null
          and s.status in ('approved', 'revoked', 'expired') and s.reviewed_at >= v_from and s.amount_xaf is not null
        group by 1
        union all
        -- Later parts the school marked paid on a receipt or at the office.
        select date_trunc('month', r.decided_at at time zone v_zone)::date, sum(i.amount_xaf)
        from public.installment_receipts r
        join public.subscription_installments i on i.id = r.installment_id
        where r.school_id = v_school and r.decision = 'paid' and r.payment_id is null and r.decided_at >= v_from
        group by 1
      ),
      ledger as (
        select date_trunc('month', l.created_at at time zone v_zone)::date as month,
               sum(-l.amount_xaf) filter (where l.kind in ('refund', 'refund_fee')) - coalesce(sum(l.amount_xaf) filter (where l.kind = 'refund_reversal'), 0) as refunds,
               sum(-l.amount_xaf) filter (where l.kind = 'charge') as charges,
               sum(-l.amount_xaf) filter (where l.kind = 'payout') - coalesce(sum(l.amount_xaf) filter (where l.kind = 'payout_reversal'), 0) as payouts,
               sum(-l.amount_xaf) filter (where l.kind = 'transaction_fee') as transfer_costs
        from public.school_ledger l
        where l.school_id = v_school and l.created_at >= v_from
        group by 1
      )
      select jsonb_agg(jsonb_build_object(
        'month', m.month,
        'mobile_money', coalesce((select sum(x.xaf) from momo x where x.month = m.month), 0),
        'receipts', coalesce((select sum(x.xaf) from receipts x where x.month = m.month), 0),
        'refunds', coalesce(l.refunds, 0),
        'charges', coalesce(l.charges, 0),
        'payouts', coalesce(l.payouts, 0),
        'transfer_costs', coalesce(l.transfer_costs, 0)
      ) order by m.month)
      from months m left join ledger l on l.month = m.month
    ), '[]'::jsonb),
    'payout_account', (
      select jsonb_build_object('provider', a.provider, 'phone_masked', left(a.phone, 4) || '*****' || right(a.phone, 3),
                                'account_name', a.account_name, 'usable_from', a.usable_from)
      from public.school_payout_accounts a where a.school_id = v_school and a.status = 'active'
    ),
    'refunds_waiting', (select count(*) from public.refunds r where r.school_id = v_school and r.status = 'requested'),
    'open_invoice', (
      select jsonb_build_object('id', i.id, 'number', i.number, 'amount_xaf', i.amount_xaf, 'due_date', i.due_date)
      from public.busin_invoices i where i.school_id = v_school and i.status = 'open' order by i.issued_at desc limit 1
    )
  );
end;
$$;

-- What is held for schools counts withdrawals not paid yet; the console also reads the requests waiting and what the
-- wallet can still pay.
create or replace function public.platform_payments_overview(p_months integer default 6)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_months integer := least(greatest(coalesce(p_months, 6), 1), 24);
  v_from date := (date_trunc('month', now()) - make_interval(months => least(greatest(coalesce(p_months, 6), 1), 24) - 1))::date;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admins only' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'months', coalesce((
      with months as (
        select generate_series(v_from, date_trunc('month', now())::date, interval '1 month')::date as month
      ),
      paid as (
        select date_trunc('month', p.completed_at)::date as month,
               sum(p.total_xaf) filter (where p.purpose <> 'invoice') as volume,
               sum(p.amount_xaf) filter (where p.purpose <> 'invoice') as schools_share,
               sum(p.fee_xaf) as fees,
               sum(p.est_cost_xaf) as transfer_costs,
               sum(p.amount_xaf) filter (where p.purpose = 'invoice') as invoices_paid,
               count(*) as payments
        from public.payments p where p.status = 'completed' and p.completed_at >= v_from group by 1
      ),
      ledger as (
        select date_trunc('month', l.created_at)::date as month,
               sum(-l.amount_xaf) filter (where l.kind = 'charge') as charges,
               sum(-l.amount_xaf) filter (where l.kind = 'transaction_fee') as costs_from_schools,
               sum(-l.amount_xaf) filter (where l.kind = 'payout') - coalesce(sum(l.amount_xaf) filter (where l.kind = 'payout_reversal'), 0) as payouts
        from public.school_ledger l where l.created_at >= v_from group by 1
      ),
      refunded as (
        select date_trunc('month', r.completed_at)::date as month,
               sum(r.total_xaf) as refunds,
               sum(r.fee_xaf) filter (where r.kind = 'system') as fees_given_back,
               sum(coalesce(private.transfer_cost(p.provider, 'refund', r.total_xaf), 0)) filter (where r.kind = 'system') as system_refund_costs
        from public.refunds r join public.payments p on p.id = r.payment_id
        where r.status = 'completed' and r.completed_at >= v_from group by 1
      ),
      infra as (
        select c.month, sum(c.amount_xaf) as infra from private.infra_costs c where c.month >= v_from group by 1
      ),
      rows as (
        select m.month,
               coalesce(p.volume, 0) as volume, coalesce(p.schools_share, 0) as schools_share, coalesce(p.payments, 0) as payments,
               coalesce(p.fees, 0) - coalesce(f.fees_given_back, 0) as fees,
               coalesce(l.charges, 0) as charges,
               coalesce(p.transfer_costs, 0) + coalesce(f.system_refund_costs, 0) as transfer_costs,
               coalesce(l.costs_from_schools, 0) as costs_from_schools,
               coalesce(f.refunds, 0) as refunds, coalesce(l.payouts, 0) as payouts,
               coalesce(p.invoices_paid, 0) as invoices_paid, coalesce(i.infra, 0) as infra
        from months m
        left join paid p on p.month = m.month
        left join ledger l on l.month = m.month
        left join refunded f on f.month = m.month
        left join infra i on i.month = m.month
      )
      select jsonb_agg(jsonb_build_object(
        'month', r.month, 'volume', r.volume, 'schools_share', r.schools_share, 'payments', r.payments, 'fees', r.fees,
        'charges', r.charges, 'transfer_costs', r.transfer_costs, 'costs_from_schools', r.costs_from_schools,
        'refunds', r.refunds, 'payouts', r.payouts, 'invoices_paid', r.invoices_paid, 'infra', r.infra,
        -- What BusIn keeps: its fees and charges, plus what schools paid for transfers, less the transfers it paid for,
        -- less its infrastructure.
        'margin', r.fees + r.charges + r.costs_from_schools - r.transfer_costs - r.infra
      ) order by r.month)
      from rows r
    ), '[]'::jsonb),
    'held_for_schools', (select coalesce(sum(greatest(b.available_xaf + b.on_hold_xaf - b.owed_xaf + private.unpaid_withdrawals(s.id), 0)), 0)
                         from public.schools s cross join lateral private.school_balance(s.id) b),
    'withdrawals', (select jsonb_build_object('count', count(*), 'amount_xaf', coalesce(sum(o.amount_xaf), 0), 'next_due_at', min(o.due_at))
                    from public.payouts o where o.status = 'requested'),
    'wallet_free', private.wallet_free(),
    'owed_by_schools', (select coalesce(sum(b.owed_xaf), 0) from public.schools s cross join lateral private.school_balance(s.id) b),
    'book_balance', private.book_balance(),
    'wallet', (select jsonb_build_object('balance_xaf', w.balance_xaf, 'book_xaf', w.book_xaf, 'taken_at', w.taken_at)
               from private.wallet_snapshots w order by w.taken_at desc limit 1),
    'top_schools', coalesce((
      select jsonb_agg(x order by x.volume desc) from (
        select s.id, s.name, sum(p.amount_xaf) as volume, count(*) as payments
        from public.payments p join public.schools s on s.id = p.school_id
        where p.status = 'completed' and p.purpose <> 'invoice' and p.completed_at >= v_from
        group by s.id, s.name order by sum(p.amount_xaf) desc limit 10
      ) x), '[]'::jsonb),
    'operators', coalesce((
      select jsonb_agg(jsonb_build_object('provider', p.provider, 'completed', p.completed, 'failed', p.failed,
                                          'failure_rate', case when p.completed + p.failed > 0 then round(p.failed::numeric / (p.completed + p.failed), 3) end,
                                          'top_failure', p.top_failure) order by p.provider)
      from (
        select x.provider, count(*) filter (where x.status = 'completed') as completed, count(*) filter (where x.status = 'failed') as failed,
               mode() within group (order by x.failure_code) filter (where x.status = 'failed') as top_failure
        from public.payments x where x.created_at > now() - interval '30 days' group by x.provider
      ) p), '[]'::jsonb),
    'attention', jsonb_build_object(
      'payments', (select count(*) from public.payments where status = 'needs_attention'),
      'refunds', (select count(*) from public.refunds where status = 'needs_attention'),
      'payouts_failed', (select count(*) from public.payouts o where o.status in ('failed', 'needs_attention') and o.updated_at > now() - interval '14 days'
                         and not exists (select 1 from public.payouts n where n.retry_of = o.id)),
      'withdrawals_due', (select count(*) from public.payouts o where o.status = 'requested' and o.due_at < now() + interval '3 days'),
      'payout_accounts_waiting', (select count(*) from public.school_payout_accounts where status = 'proposed')
    )
  );
end;
$$;

-- A withdrawal within 3 days of its date, or past it, needs a look; a failed payout sent again no longer does.
create or replace function public.platform_payment_alerts()
returns table (kind text, id uuid, school_id uuid, school_name text, amount_xaf integer, status text, code text, at timestamptz, admins integer)
language plpgsql stable security definer
set search_path = ''
as $$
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
    select 'payout_account', a.id, a.school_id, s.name, null::integer, a.status, a.provider, a.proposed_at
    from public.school_payout_accounts a join public.schools s on s.id = a.school_id where a.status = 'proposed'
  ) x
  order by x.at desc
  limit 200;
end;
$$;
