-- Round amounts (owner, 2026-12-15; ADR 0029, point 5): what a payer sends by mobile money is a multiple of 50 XAF, always
-- rounded up so the fee still pays for the transfers, and so are the amounts BusIn sets itself (its charges, the smallest
-- fee). The school's price is the school's own.
alter table private.payment_settings
  add constraint payment_settings_round_amounts check (fee_min_xaf % 50 = 0 and charge_semester_xaf % 50 = 0 and charge_month_xaf % 50 = 0);
alter table private.school_payment_terms
  add constraint school_payment_terms_round_amounts check (coalesce(charge_semester_xaf, 0) % 50 = 0 and coalesce(charge_month_xaf, 0) % 50 = 0);

CREATE OR REPLACE FUNCTION private.service_fee(p_provider text, p_amount integer, p_with_payout boolean, p_payout_provider text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- greatest() skips nulls, so rates not set are caught first.
  select case when d.mmo_percent is null or o.mmo_percent is null or own.mmo_percent is null then null else (ceil(greatest(p_amount + s.fee_min_xaf,
    (p_amount * (1 + case when p_with_payout then (private.pawapay_rate() + o.mmo_percent + s.fee_buffer_percent) / 100 else 0 end)
          + d.mmo_fixed_xaf)
         / (1 - (private.pawapay_rate() + d.mmo_percent) / 100)) / 50) * 50)::integer - p_amount end
  from private.payment_settings s
  join private.provider_rates d on d.provider = p_provider and d.operation = 'deposit'
  join private.provider_rates o on o.provider = coalesce(p_payout_provider, p_provider) and o.operation = 'payout'
  join private.provider_rates own on own.provider = p_provider and own.operation = 'payout'
$function$;

CREATE OR REPLACE FUNCTION public.platform_set_school_payment_terms(p_school uuid, p_enabled boolean, p_charges_from date DEFAULT NULL::date, p_charge_semester_xaf integer DEFAULT NULL::integer, p_charge_month_xaf integer DEFAULT NULL::integer)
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
  insert into private.school_payment_terms (school_id, enabled, charges_from, charge_semester_xaf, charge_month_xaf, updated_by)
  values (p_school, p_enabled, p_charges_from, p_charge_semester_xaf, p_charge_month_xaf, (select auth.uid()))
  on conflict (school_id) do update
    set enabled = excluded.enabled, charges_from = excluded.charges_from, charge_semester_xaf = excluded.charge_semester_xaf,
        charge_month_xaf = excluded.charge_month_xaf, updated_at = now(), updated_by = excluded.updated_by;
  perform private.write_platform_audit('payments.school_terms', p_school, 'school', p_school,
    jsonb_build_object('enabled', p_enabled, 'charges_from', p_charges_from, 'semester', p_charge_semester_xaf, 'month', p_charge_month_xaf));
end;
$function$;
