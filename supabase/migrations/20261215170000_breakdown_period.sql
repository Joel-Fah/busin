-- What a school receives for a price, with no surprise later (#585): the breakdown takes the billing period being chosen,
-- not only the saved one, and shows an administrator BusIn's charge during a free trial or before its first day.
drop function public.price_breakdown(integer, text);

create function public.price_breakdown(p_price integer DEFAULT NULL::integer, p_fees_paid_by text DEFAULT NULL::text, p_period text DEFAULT NULL::text)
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
  v_period text;
  v_terms private.school_payment_terms;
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
  v_period := case when p_period in ('semester', 'month') and private.is_admin() then p_period else coalesce(v_school.billing_period, 'semester') end;
  select * into v_terms from private.school_payment_terms where school_id = v_school.id;
  if private.is_admin() and (private.on_trial(v_school.id) or v_terms.charges_from is not null) then
    -- An administrator setting a price sees what the school receives once the charge applies, not only today's figure.
    v_charge := coalesce(case when v_period = 'month' then coalesce(v_terms.charge_month_xaf, v_settings.charge_month_xaf)
                              else coalesce(v_terms.charge_semester_xaf, v_settings.charge_semester_xaf) end, 0);
  else
    v_charge := private.busin_charge_for(v_school.id, v_period);
  end if;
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

revoke execute on function public.price_breakdown(integer, text, text) from public, anon;
grant execute on function public.price_breakdown(integer, text, text) to authenticated;
