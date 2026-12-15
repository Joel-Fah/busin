-- The cost of paying a school is that of its payout number's operator, not of the student's (ADR 0029, point 5). The fee
-- assumed they were the same, so a student paying with Orange at a school paid on MTN left BusIn short (MTN takes 0.30%
-- of a payout, Orange nothing).

-- The operator a school is paid through: its number in use, or, until it has one, the one whose payouts cost the most.
-- A payout to another number later may still cost a little more or less than was counted.
create function private.payout_provider(p_school uuid) returns text
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    (select a.provider from public.school_payout_accounts a where a.school_id = p_school and a.status = 'active' limit 1),
    (select r.provider from private.provider_rates r where r.operation = 'payout'
     order by r.mmo_percent desc nulls last, r.mmo_fixed_xaf desc, r.provider limit 1)
  )
$$;
revoke execute on function private.payout_provider(uuid) from public;

-- As before, with the payout's operator given apart (the payer's when it is not). A rate not set still stops payments with
-- that operator, its payout's included.
drop function private.service_fee(text, integer, boolean);
create function private.service_fee(p_provider text, p_amount integer, p_with_payout boolean, p_payout_provider text default null) returns integer
language sql stable security definer
set search_path = ''
as $$
  -- greatest() skips nulls, so rates not set are caught first.
  select case when d.mmo_percent is null or o.mmo_percent is null or own.mmo_percent is null then null else greatest(s.fee_min_xaf,
    ceil((p_amount * (1 + case when p_with_payout then (private.pawapay_rate() + o.mmo_percent + s.fee_buffer_percent) / 100 else 0 end)
          + d.mmo_fixed_xaf)
         / (1 - (private.pawapay_rate() + d.mmo_percent) / 100))::integer - p_amount) end
  from private.payment_settings s
  join private.provider_rates d on d.provider = p_provider and d.operation = 'deposit'
  join private.provider_rates o on o.provider = coalesce(p_payout_provider, p_provider) and o.operation = 'payout'
  join private.provider_rates own on own.provider = p_provider and own.operation = 'payout'
$$;
revoke execute on function private.service_fee(text, integer, boolean, text) from public;

-- The three places that use them: what each way of paying comes to, a payment's quote, and starting it.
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
  v_amount := v_price + case when v_who = 'student' then v_charge else 0 end;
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

CREATE OR REPLACE FUNCTION public.payment_quote(p_purpose text, p_target uuid, p_provider text DEFAULT NULL::text)
 RETURNS TABLE(provider text, amount_xaf integer, fee_xaf integer, total_xaf integer, currency text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_item record;
  v_paid_to text;
begin
  if p_provider is not null and p_provider not in ('MTN_MOMO_CMR', 'ORANGE_CMR') then
    raise exception 'bad_provider' using errcode = '22023';
  end if;
  select * into v_item from private.payment_item(p_purpose, p_target);
  v_paid_to := private.payout_provider(v_item.school_id);
  return query
  select x.p, v_item.amount_xaf, f.fee, v_item.amount_xaf + f.fee, 'XAF'::text
  from unnest(array['MTN_MOMO_CMR', 'ORANGE_CMR']) as x(p)
  cross join lateral (select case when v_item.with_fee then private.service_fee(x.p, v_item.amount_xaf, v_item.with_payout, v_paid_to)
                                  else 0 * private.service_fee(x.p, v_item.amount_xaf, v_item.with_payout, v_paid_to) end as fee) f
  where p_provider is null or x.p = p_provider
  order by x.p;
end;
$function$;

CREATE OR REPLACE FUNCTION public.start_payment(p_purpose text, p_target uuid, p_provider text, p_phone text)
 RETURNS TABLE(id uuid, amount_xaf integer, fee_xaf integer, total_xaf integer, currency text, provider text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_item record;
  v_paid_to text;
  v_settings private.payment_settings;
  v_fee integer;
  v_cost integer;
  v_row public.payments;
begin
  if p_provider is null or p_provider not in ('MTN_MOMO_CMR', 'ORANGE_CMR') then
    raise exception 'bad_provider' using errcode = '22023';
  end if;
  if p_phone is null or p_phone !~ '^2376[0-9]{8}$' then
    raise exception 'bad_phone' using errcode = '22023';
  end if;
  select * into v_settings from private.payment_settings;
  if (select count(*) from public.payments p where p.paid_by = v_uid and p.created_at > now() - interval '1 hour') >= v_settings.max_starts_per_hour then
    raise exception 'too_many_attempts' using errcode = '54000';
  end if;
  select * into v_item from private.payment_item(p_purpose, p_target);
  v_paid_to := private.payout_provider(v_item.school_id);
  v_fee := private.service_fee(p_provider, v_item.amount_xaf, v_item.with_payout, v_paid_to);
  if not v_item.with_fee then
    v_fee := 0 * v_fee;
  end if;
  v_cost := private.transfer_cost(p_provider, 'deposit', v_item.amount_xaf + coalesce(v_fee, 0))
    + case when v_item.with_payout then private.transfer_cost(v_paid_to, 'payout', v_item.amount_xaf) else 0 end;
  if v_fee is null or v_cost is null then
    raise exception 'fees_not_set' using errcode = '55000';
  end if;

  begin
    insert into public.payments (school_id, paid_by, purpose, subscription_id, installment_id, invoice_id, item_key,
                                 amount_xaf, fee_xaf, est_cost_xaf, school_pays_costs, provider, payer_masked)
    values (v_item.school_id, v_uid, p_purpose,
            case when p_purpose = 'subscription' then p_target
                 when p_purpose = 'installment' then (select i.subscription_id from public.subscription_installments i where i.id = p_target) end,
            case when p_purpose = 'installment' then p_target end,
            case when p_purpose = 'invoice' then p_target end,
            v_item.item_key, v_item.amount_xaf, v_fee, v_cost,
            v_item.with_payout and not v_item.with_fee,
            p_provider, left(p_phone, 4) || '*****' || right(p_phone, 3))
    returning * into v_row;
  exception when unique_violation then
    raise exception 'payment_in_progress' using errcode = '55000';
  end;

  return query select v_row.id, v_row.amount_xaf, v_row.fee_xaf, v_row.total_xaf, v_row.currency, v_row.provider;
end;
$function$;
