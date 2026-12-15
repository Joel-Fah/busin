-- The free trial, and what happens to a late invoice (owner, 2026-12-15; ADR 0029, points 5 and 13).
--   * BusIn's charge always comes from the school's share: students pay the price their school set. Who pays the fees is
--     now only who pays what moving mobile money costs.
--   * A new school starts with a free trial: some days from its first approval and some students, whichever ends first,
--     with one bus, a few staff, and neither mobile money nor insights. An administrator then accepts billing.
--   * When an invoice stays unpaid some days after its date, approving receipts stops until it is paid. Students already
--     approved keep riding, and requests paid by mobile money are still approved.
-- Schools that exist already are not put on a trial; the platform can switch it per school.

alter table private.payment_settings
  add column trial_days smallint not null default 7 check (trial_days between 1 and 90),
  add column trial_students smallint not null default 10 check (trial_students between 1 and 1000),
  add column trial_buses smallint not null default 1 check (trial_buses between 1 and 100),
  add column trial_staff smallint not null default 3 check (trial_staff between 1 and 100),
  add column late_pause_days smallint not null default 7 check (late_pause_days between 0 and 60),
  alter column charge_month_xaf set default 1000,
  alter column charge_semester_xaf set default 2000;
-- BusIn's charges, where none was set yet. A school is charged only from the day it accepts (charges_from).
update private.payment_settings set charge_month_xaf = 1000 where id and charge_month_xaf = 0;
update private.payment_settings set charge_semester_xaf = 2000 where id and charge_semester_xaf = 0;

alter table private.school_payment_terms
  add column trial boolean not null default false,
  -- The first approval of the trial; null until then, so setting the school up does not use its days.
  add column trial_started_at timestamptz,
  add column billing_accepted_at timestamptz,
  add column billing_accepted_by uuid references public.profiles (id) on delete set null;

-- The requests approved during a trial: they count towards its students, and stay free after it.
create table private.trial_approvals (
  subscription_id uuid primary key references public.subscriptions (id) on delete cascade,
  school_id uuid not null references public.schools (id) on delete cascade,
  student_id uuid not null,
  approved_at timestamptz not null default now()
);
create index trial_approvals_school_idx on private.trial_approvals (school_id, student_id);
alter table private.trial_approvals enable row level security;
alter table private.trial_approvals force row level security;
revoke all on private.trial_approvals from public, anon, authenticated;

-- BusIn's charge is worked out at the approval now; nothing reads the one kept with the request.
alter table public.subscriptions drop column charge_xaf;

-- ---------------------------------------------------------------- where a school stands
create function private.on_trial(p_school uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce((select t.trial from private.school_payment_terms t where t.school_id = p_school), false)
$$;
revoke execute on function private.on_trial(uuid) from public;

-- Mobile money waits for the end of the trial, even where the platform has switched it on.
create or replace function private.mobile_money_enabled(p_school uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce((select t.enabled and not t.trial from private.school_payment_terms t where t.school_id = p_school), false)
$$;

-- Approving receipts is paused: an invoice is still owed some days after its date. Money in the balance that covers it
-- counts as paid.
create function private.approvals_paused(p_school uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.busin_invoices i, private.payment_settings s
    where i.school_id = p_school and i.status = 'open' and i.due_date + s.late_pause_days <= private.school_today(p_school)
  ) and (select b.owed_xaf from private.school_balance(p_school) b) > 0
$$;
revoke execute on function private.approvals_paused(uuid) from public;

-- A school's plan, as its administrators and the platform see it.
create function private.school_plan(p_school uuid) returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'trial', case when private.on_trial(p_school) then jsonb_build_object(
      'started_at', t.trial_started_at,
      'ends_at', t.trial_started_at + make_interval(days => s.trial_days),
      'days', s.trial_days,
      'students', u.n,
      'max_students', s.trial_students,
      'max_buses', s.trial_buses,
      'max_staff', s.trial_staff,
      'over', u.n >= s.trial_students or coalesce(t.trial_started_at + make_interval(days => s.trial_days) <= now(), false)
    ) end,
    'charge_month_xaf', coalesce(t.charge_month_xaf, s.charge_month_xaf),
    'charge_semester_xaf', coalesce(t.charge_semester_xaf, s.charge_semester_xaf),
    'charges_from', t.charges_from,
    'accepted_at', t.billing_accepted_at,
    'paused', private.approvals_paused(p_school),
    'pause_days', s.late_pause_days,
    'invoice', (
      select jsonb_build_object('number', i.number, 'amount_xaf', i.amount_xaf, 'due_date', i.due_date, 'pause_date', i.due_date + s.late_pause_days,
                                'days_left', i.due_date - private.school_today(p_school))
      from public.busin_invoices i
      where i.school_id = p_school and i.status = 'open' and (select b.owed_xaf from private.school_balance(p_school) b) > 0
      order by i.due_date limit 1
    )
  )
  from private.payment_settings s
  left join private.school_payment_terms t on t.school_id = p_school
  cross join lateral (select count(distinct a.student_id)::integer as n from private.trial_approvals a where a.school_id = p_school) u
$$;
revoke execute on function private.school_plan(uuid) from public;

create function public.admin_plan() returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  return private.school_plan(private.my_school_id());
end;
$$;
revoke execute on function public.admin_plan() from public, anon;
grant execute on function public.admin_plan() to authenticated;

-- An administrator accepts billing: the trial ends, BusIn's charges start today (in the school's time zone), and the
-- school terms that describe them are accepted with it. Refusals: 42501 not an administrator, 22023 no version, 55000
-- not_on_trial.
create function public.admin_accept_billing(p_terms_version text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_school uuid := private.my_school_id();
begin
  if not private.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  perform 1 from private.school_payment_terms t where t.school_id = v_school and t.trial for update;
  if not found then
    raise exception 'not_on_trial' using errcode = '55000';
  end if;
  perform public.admin_accept_school_terms(p_terms_version);
  update private.school_payment_terms
  set trial = false, charges_from = private.school_today(v_school), billing_accepted_at = now(), billing_accepted_by = (select auth.uid()),
      updated_at = now(), updated_by = (select auth.uid())
  where school_id = v_school;
  perform private.write_audit(v_school, (select auth.uid()), 'school.billing_accepted', 'school', v_school,
    (select jsonb_build_object('month', p -> 'charge_month_xaf', 'semester', p -> 'charge_semester_xaf') from private.school_plan(v_school) p));
end;
$$;
revoke execute on function public.admin_accept_billing(text) from public, anon;
grant execute on function public.admin_accept_billing(text) to authenticated;

-- ---------------------------------------------------------------- the limits
-- Approving a request by receipt. One paid by mobile money is never held back: the money has already moved.
create function private.check_billing_gate() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_terms private.school_payment_terms;
  v_settings private.payment_settings;
begin
  if new.status <> 'approved' or old.status = 'approved' or new.payment_method <> 'receipt' then
    return new;
  end if;
  if not private.on_trial(new.school_id) then
    -- One reinstated was approved before, so it is not a new approval.
    if old.status <> 'revoked' and private.approvals_paused(new.school_id) then
      raise exception 'invoice_late' using errcode = '55000';
    end if;
    return new;
  end if;
  -- One approval at a time per school, so two administrators cannot both take the last place.
  select * into v_terms from private.school_payment_terms where school_id = new.school_id for update;
  if not v_terms.trial or exists (select 1 from private.trial_approvals a where a.subscription_id = new.id) then
    return new;
  end if;
  select * into v_settings from private.payment_settings;
  if v_terms.trial_started_at + make_interval(days => v_settings.trial_days) <= now() then
    raise exception 'trial_over' using errcode = '55000';
  end if;
  if (select count(distinct a.student_id) from private.trial_approvals a where a.school_id = new.school_id and a.student_id <> new.student_id) >= v_settings.trial_students then
    raise exception 'trial_over' using errcode = '55000';
  end if;
  if v_terms.trial_started_at is null then
    update private.school_payment_terms set trial_started_at = now() where school_id = new.school_id;
  end if;
  insert into private.trial_approvals (subscription_id, school_id, student_id) values (new.id, new.school_id, new.student_id);
  return new;
end;
$$;
revoke execute on function private.check_billing_gate() from public;
create trigger subscriptions_billing_gate before update of status on public.subscriptions
  for each row execute function private.check_billing_gate();

create function private.check_trial_buses() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if private.on_trial(new.school_id)
     and (select count(*) from public.buses b where b.school_id = new.school_id) >= (select s.trial_buses from private.payment_settings s) then
    raise exception 'trial_buses' using errcode = '55000';
  end if;
  return new;
end;
$$;
revoke execute on function private.check_trial_buses() from public;
create trigger buses_trial_limit before insert on public.buses for each row execute function private.check_trial_buses();

-- Staff and those invited, counted when an administrator adds one; never when the person signs in to an invitation.
create function private.trial_staff_full(p_school uuid, p_email text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.on_trial(p_school) and
    (select count(*) from public.profiles p where p.school_id = p_school and p.role = 'staff' and p.deleted_at is null and p.email is distinct from p_email)
    + (select count(*) from public.staff_invites i where i.school_id = p_school and i.role = 'staff' and i.expires_at > now() and i.email is distinct from p_email)
    >= (select s.trial_staff from private.payment_settings s)
$$;
revoke execute on function private.trial_staff_full(uuid, text) from public;

create function private.check_trial_staff() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.role <> 'staff' or new.school_id is null then
    return new;
  end if;
  if tg_table_name = 'profiles' then
    if old.role = 'staff' or (select auth.uid()) is null or (select auth.uid()) = new.id then
      return new;
    end if;
  end if;
  if private.trial_staff_full(new.school_id, new.email) then
    raise exception 'trial_staff' using errcode = '55000';
  end if;
  return new;
end;
$$;
revoke execute on function private.check_trial_staff() from public;
create trigger profiles_trial_staff before update of role on public.profiles for each row execute function private.check_trial_staff();
create trigger staff_invites_trial_staff before insert on public.staff_invites for each row execute function private.check_trial_staff();

-- ---------------------------------------------------------------- functions that change with it
CREATE OR REPLACE FUNCTION public.price_breakdown(p_price integer DEFAULT NULL::integer, p_fees_paid_by text DEFAULT NULL::text)
 RETURNS TABLE(method text, student_pays integer, busin_charge integer, transaction_cost integer, school_receives integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_school public.schools;
  v_settings private.payment_settings;
  v_price integer;
  v_charge integer;
  v_amount integer;
  v_with_fee boolean;
  v_fee integer;
  v_cost integer;
  v_provider text;
  v_who text;
  v_paid_to text;
begin
  if (select auth.uid()) is null or private.my_school_id() is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into v_school from public.schools where id = private.my_school_id();
  v_price := case when p_price is not null and private.is_admin() then p_price else v_school.price_xaf end;
  if v_price is null then
    return;
  end if;
  if v_price <= 0 or v_price > 10000000 then
    raise exception 'invalid_price' using errcode = '22023';
  end if;
  -- An administrator may also try the other choice of who pays the fees before saving it.
  v_who := case when p_fees_paid_by in ('student', 'school') and private.is_admin() then p_fees_paid_by else v_school.fees_paid_by end;
  select * into v_settings from private.payment_settings;
  v_charge := private.busin_charge_for(v_school.id, coalesce(v_school.billing_period, 'semester'));
  -- BusIn's charge is the school's: the student pays the school's price, and mobile money's fee when passed on.
  v_amount := v_price;
  method := 'receipt'; student_pays := v_amount; busin_charge := v_charge; transaction_cost := 0; school_receives := v_amount - v_charge;
  return next;
  if not private.mobile_money_enabled(v_school.id) then
    return;
  end if;
  v_with_fee := v_who = 'student' and v_settings.student_fee_allowed;
  v_paid_to := private.payout_provider(v_school.id);
  foreach v_provider in array array['MTN_MOMO_CMR', 'ORANGE_CMR'] loop
    v_fee := private.service_fee(v_provider, v_amount, true, v_paid_to);
    continue when v_fee is null;
    if not v_with_fee then
      v_fee := 0;
    end if;
    v_cost := private.transfer_cost(v_provider, 'deposit', v_amount + v_fee) + private.transfer_cost(v_paid_to, 'payout', v_amount);
    method := v_provider; student_pays := v_amount + v_fee; busin_charge := v_charge; transaction_cost := v_cost;
    school_receives := v_amount - v_charge - case when v_with_fee then 0 else v_cost end;
    return next;
  end loop;
end;
$function$;

CREATE OR REPLACE FUNCTION private.price_subscription()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_school public.schools%rowtype;
  v_sem public.semesters%rowtype;
  v_today date;
  v_student boolean := current_user = 'authenticated';
  v_month date;
begin
  -- Someone else's row or another school: left to row-level security, which refuses it with its own error.
  if v_student then
    if new.student_id is distinct from (select auth.uid()) or new.school_id is distinct from private.my_school_id() then
      return new;
    end if;
  end if;

  select * into v_school from public.schools where id = new.school_id;
  select * into v_sem from public.semesters where id = new.semester_id and school_id = new.school_id;
  if v_school.billing_period is null then
    -- Seeds and fixtures may load history before billing exists; a student may not ask yet.
    if v_student then
      raise exception 'billing_not_set' using errcode = '55000';
    end if;
    return new;
  end if;
  -- The school's date, worked out here: the service role (tests, tools) does not use the private helpers.
  v_today := (now() at time zone v_school.timezone)::date;

  if v_school.billing_period = 'month' then
    if new.payment_mode = 'installments' then
      raise exception 'installments_not_offered' using errcode = '22023';
    end if;
    if new.period_start is null then
      if v_student then
        raise exception 'month_required' using errcode = '22023';
      end if;
      return new;
    end if;
    v_month := date_trunc('month', new.period_start)::date;
    -- The current month or the next one, and a month that overlaps the semester.
    if v_student and (new.period_start <> v_month or v_month not in (date_trunc('month', v_today)::date, (date_trunc('month', v_today) + interval '1 month')::date)) then
      raise exception 'month_not_allowed' using errcode = '22023';
    end if;
    new.period_start := greatest(v_month, v_sem.start_date);
    new.period_end := least((v_month + interval '1 month' - interval '1 day')::date, v_sem.end_date);
    if new.period_start > new.period_end then
      raise exception 'month_not_allowed' using errcode = '22023';
    end if;
    if v_student and new.period_end < v_today then
      raise exception 'period_ended' using errcode = '55000';
    end if;
    new.installment_plan := null;
  else
    -- A whole semester: no month.
    new.period_start := null;
    new.period_end := null;
    if new.payment_mode = 'installments' then
      if v_school.installment_plan is null then
        raise exception 'installments_not_offered' using errcode = '22023';
      end if;
      -- Too close to the end of the semester for the parts to be two weeks apart: in full only. Checked for students
      -- only, in its own block: the service role (tests, tools) cannot use the private schema, and an `and` in one
      -- condition does not keep it from being looked at.
      if v_student then
        if not private.installments_fit(v_today, v_sem.start_date, v_sem.end_date, v_school.installment_plan) then
          raise exception 'installments_too_late' using errcode = '22023';
        end if;
      end if;
      new.installment_plan := v_school.installment_plan;
    else
      new.installment_plan := null;
    end if;
  end if;

  new.billing_period := v_school.billing_period;
  -- The school's price. BusIn's charge is worked out when the request is approved, and comes from the school's share.
  new.amount_xaf := v_school.price_xaf;

  -- Already covered for some of this time (for example a whole-semester subscription and now a month of it).
  if new.status in ('pending', 'approved') and exists (
    select 1 from public.subscriptions s
    where s.student_id = new.student_id and s.semester_id = new.semester_id and s.status in ('pending', 'approved')
      and coalesce(s.period_start, v_sem.start_date) <= coalesce(new.period_end, v_sem.end_date)
      and coalesce(new.period_start, v_sem.start_date) <= coalesce(s.period_end, v_sem.end_date)
  ) then
    raise exception 'already_requested' using errcode = '23505';
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION private.charge_paying_student()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_amount integer;
  v_charge uuid;
begin
  -- One reinstated was approved before: charged then, or free then.
  if new.status <> 'approved' or old.status in ('approved', 'revoked') then
    return new;
  end if;
  -- Approved during the free trial: free for that pass.
  if exists (select 1 from private.trial_approvals t where t.subscription_id = new.id) then
    return new;
  end if;
  -- Worked out at the approval, so requests kept from a trial are not free once it is over.
  v_amount := private.busin_charge_for(new.school_id, new.billing_period);
  if coalesce(v_amount, 0) <= 0 then
    return new;
  end if;
  insert into public.busin_charges (school_id, subscription_id, billing_period, amount_xaf)
  values (new.school_id, new.id, new.billing_period, v_amount)
  on conflict (subscription_id) do nothing
  returning id into v_charge;
  if v_charge is not null then
    insert into public.school_ledger (school_id, kind, amount_xaf, charge_id)
    values (new.school_id, 'charge', -v_amount, v_charge);
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.platform_create_school(p_name text, p_short_name text DEFAULT NULL::text, p_timezone text DEFAULT NULL::text, p_country text DEFAULT NULL::text, p_city text DEFAULT NULL::text, p_domains text[] DEFAULT '{}'::text[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_short text := nullif(btrim(coalesce(p_short_name, '')), '');
  v_country text := nullif(btrim(coalesce(p_country, '')), '');
  v_city text := nullif(btrim(coalesce(p_city, '')), '');
  v_domains text[];
  v_taken text;
  v_id uuid;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode = '42501';
  end if;
  if char_length(v_name) not between 2 and 120 then
    raise exception 'bad_name' using errcode = '22023';
  end if;
  if v_short is not null and char_length(v_short) > 20 then
    raise exception 'bad_short_name' using errcode = '22023';
  end if;
  if p_timezone is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'bad_timezone' using errcode = '22023';
  end if;
  if v_country is not null and char_length(v_country) > 80 then
    raise exception 'bad_country' using errcode = '22023';
  end if;
  if v_city is not null and char_length(v_city) > 80 then
    raise exception 'bad_city' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct d order by d), '{}') into v_domains
  from (select lower(btrim(x)) as d from unnest(coalesce(p_domains, '{}')) x) t where d <> '';
  if cardinality(v_domains) > 10 then
    raise exception 'too_many_domains' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_domains) d where d !~ '^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$' or char_length(d) > 253) then
    raise exception 'bad_domain' using errcode = '22023';
  end if;

  -- Creating the same school twice by accident is the likely mistake.
  if exists (select 1 from public.schools s where lower(s.name) = lower(v_name)) then
    raise exception 'name_taken' using errcode = '23505';
  end if;
  -- One domain belongs to one school (sign-up matches on it).
  select d.domain into v_taken from public.school_domains d where d.domain = any (v_domains) limit 1;
  if v_taken is not null then
    raise exception 'domain_taken' using errcode = '23505', hint = v_taken;
  end if;

  insert into public.schools (name, short_name, timezone, country, city)
  values (v_name, v_short, p_timezone, v_country, v_city)
  returning id into v_id;
  insert into public.school_domains (domain, school_id) select d, v_id from unnest(v_domains) d;
  -- A new school starts with the free trial (ADR 0029, point 13).
  insert into private.school_payment_terms (school_id, trial) values (v_id, true);
  perform private.write_platform_audit('school.created', v_id, 'school', v_id,
    jsonb_build_object('domains', to_jsonb(v_domains), 'timezone', p_timezone));
  return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.platform_school_payments(p_school uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admins only' using errcode = '42501';
  end if;
  if not exists (select 1 from public.schools where id = p_school) then
    return null;
  end if;
  return jsonb_build_object(
    'terms', (select to_jsonb(t) - 'school_id' from private.school_payment_terms t where t.school_id = p_school),
    'plan', private.school_plan(p_school),
    'fees_paid_by', (select s.fees_paid_by from public.schools s where s.id = p_school),
    'balance', (select to_jsonb(b) from private.school_balance(p_school) b),
    'payout_account', (select jsonb_build_object('id', a.id, 'status', a.status, 'provider', a.provider,
                                                 'phone_masked', left(a.phone, 4) || '*****' || right(a.phone, 3),
                                                 'account_name', a.account_name, 'usable_from', a.usable_from)
                       from public.school_payout_accounts a where a.school_id = p_school and a.status in ('active', 'proposed')
                       order by a.status = 'proposed' desc limit 1),
    'collected_30d', (select coalesce(sum(p.amount_xaf), 0) from public.payments p
                      where p.school_id = p_school and p.status = 'completed' and p.purpose <> 'invoice' and p.completed_at > now() - interval '30 days'),
    'open_issues', (select count(*) from public.payments p where p.school_id = p_school and p.status = 'needs_attention')
                 + (select count(*) from public.refunds r where r.school_id = p_school and r.status = 'needs_attention')
                 + (select count(*) from public.payouts o where o.school_id = p_school and o.status in ('needs_attention', 'failed'))
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.platform_set_payment_settings(p_settings jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_allowed text[] := array['pawapay_percent', 'pawapay_vat_percent', 'fee_buffer_percent', 'fee_min_xaf', 'student_fee_allowed', 'hold_days',
                            'payout_min_xaf', 'payout_days', 'charge_semester_xaf', 'charge_month_xaf', 'max_starts_per_hour',
                            'trial_days', 'trial_students', 'trial_buses', 'trial_staff', 'late_pause_days'];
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
      trial_days = coalesce((p_settings ->> 'trial_days')::smallint, s.trial_days),
      trial_students = coalesce((p_settings ->> 'trial_students')::smallint, s.trial_students),
      trial_buses = coalesce((p_settings ->> 'trial_buses')::smallint, s.trial_buses),
      trial_staff = coalesce((p_settings ->> 'trial_staff')::smallint, s.trial_staff),
      late_pause_days = coalesce((p_settings ->> 'late_pause_days')::smallint, s.late_pause_days),
      updated_at = now(), updated_by = (select auth.uid())
    -- The one row (its key is true). A WHERE is required: the API loads safeupdate, which refuses an UPDATE without one.
    where s.id;
  exception when check_violation or numeric_value_out_of_range or invalid_text_representation then
    raise exception 'bad_setting' using errcode = '22023';
  end;
  perform private.write_platform_audit('payments.settings', null, null, null, p_settings);
end;
$function$;

drop function public.platform_set_school_payment_terms(uuid, boolean, date, integer, integer);
CREATE OR REPLACE FUNCTION public.platform_set_school_payment_terms(p_school uuid, p_enabled boolean, p_charges_from date DEFAULT NULL::date, p_charge_semester_xaf integer DEFAULT NULL::integer, p_charge_month_xaf integer DEFAULT NULL::integer, p_trial boolean DEFAULT NULL::boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admins only' using errcode = '42501';
  end if;
  if not exists (select 1 from public.schools where id = p_school) then
    raise exception 'no_school' using errcode = 'P0002';
  end if;
  if p_enabled is null or coalesce(p_charge_semester_xaf, 0) < 0 or coalesce(p_charge_month_xaf, 0) < 0
     or coalesce(p_charge_semester_xaf, 0) % 50 <> 0 or coalesce(p_charge_month_xaf, 0) % 50 <> 0 then
    raise exception 'bad_setting' using errcode = '22023';
  end if;
  insert into private.school_payment_terms (school_id, enabled, charges_from, charge_semester_xaf, charge_month_xaf, trial, updated_by)
  values (p_school, p_enabled, p_charges_from, p_charge_semester_xaf, p_charge_month_xaf, coalesce(p_trial, false), (select auth.uid()))
  on conflict (school_id) do update
    set enabled = excluded.enabled, charges_from = excluded.charges_from, charge_semester_xaf = excluded.charge_semester_xaf,
        charge_month_xaf = excluded.charge_month_xaf,
        -- Left out, the trial stays as it is; switched on again, its days start with the next approval.
        trial = coalesce(p_trial, school_payment_terms.trial),
        trial_started_at = case when p_trial and not school_payment_terms.trial then null else school_payment_terms.trial_started_at end, updated_at = now(), updated_by = excluded.updated_by;
  perform private.write_platform_audit('payments.school_terms', p_school, 'school', p_school,
    jsonb_build_object('enabled', p_enabled, 'charges_from', p_charges_from, 'semester', p_charge_semester_xaf, 'month', p_charge_month_xaf, 'trial', p_trial));
end;
$function$;
revoke execute on function public.platform_set_school_payment_terms(uuid, boolean, date, integer, integer, boolean) from public, anon;
grant execute on function public.platform_set_school_payment_terms(uuid, boolean, date, integer, integer, boolean) to authenticated;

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
    select 'payout_account', a.id, a.school_id, s.name, null::integer, a.status, a.provider, a.proposed_at
    from public.school_payout_accounts a join public.schools s on s.id = a.school_id where a.status = 'proposed'
  ) x
  order by x.at desc
  limit 200;
end;
$function$;
