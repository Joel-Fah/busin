begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

-- The operators' rates measured in pawaPay's sandbox (ADR 0029), and a student's fee that pays for both transfers.
select results_eq(
  $$select provider, operation, mmo_percent from private.provider_rates order by provider, operation$$,
  $$values ('MTN_MOMO_CMR'::text, 'deposit'::text, 0.75::numeric), ('MTN_MOMO_CMR', 'payout', 0.30), ('MTN_MOMO_CMR', 'refund', 0.30),
           ('ORANGE_CMR', 'deposit', 0.77), ('ORANGE_CMR', 'payout', 0.00), ('ORANGE_CMR', 'refund', 0.00)$$,
  'each operator starts with its measured rates');

update private.payment_settings set pawapay_percent = 1, pawapay_vat_percent = 0, fee_buffer_percent = 0.2, fee_min_xaf = 0 where id;
select is(private.service_fee('MTN_MOMO_CMR', 8000, true), 265, 'the fee on 8,000 XAF with MTN');
select is(private.service_fee('ORANGE_CMR', 8000, true), 242, 'and with Orange');
select is(private.transfer_cost('MTN_MOMO_CMR', 'payout', 10000), 130, 'a 10,000 XAF payout to MTN costs what pawaPay took');
select is((select count(*)::int from unnest(array['MTN_MOMO_CMR', 'ORANGE_CMR']) p, unnest(array[500, 8000, 20000, 150000]) a
  where private.service_fee(p, a, true) < private.transfer_cost(p, 'deposit', a + private.service_fee(p, a, true)) + private.transfer_cost(p, 'payout', a)), 0,
  'the fee always covers the payment and the payout');

-- The payout is the school's operator's, not the student's.
select is(private.service_fee('ORANGE_CMR', 8000, true, 'MTN_MOMO_CMR'), 267, 'Orange to a school paid on MTN: the fee pays for MTN''s payout');
select is(private.service_fee('MTN_MOMO_CMR', 8000, true, 'ORANGE_CMR'), 241, 'MTN to a school paid on Orange: a little less');
select is((select count(*)::int from unnest(array['MTN_MOMO_CMR', 'ORANGE_CMR']) p, unnest(array['MTN_MOMO_CMR', 'ORANGE_CMR']) o, unnest(array[500, 8000, 20000, 40000, 150000]) a
  where private.service_fee(p, a, true, o) < private.transfer_cost(p, 'deposit', a + private.service_fee(p, a, true, o)) + private.transfer_cost(o, 'payout', a)), 0,
  'every pair of operators is covered');

insert into public.schools (id, name, timezone, billing_period, price_xaf) values ('f7000000-0000-4000-8000-0000000000a1', 'Rates School', 'Africa/Douala', 'month', 20000);
insert into public.school_domains (domain, school_id) values ('rates.edu', 'f7000000-0000-4000-8000-0000000000a1');
insert into auth.users (id, email, raw_app_meta_data) values ('f7100000-0000-4000-8000-0000000000a1', 'admin@rates.edu', '{"provider":"google"}');
update public.profiles set role = 'admin', status = 'verified' where id = 'f7100000-0000-4000-8000-0000000000a1';
insert into private.school_payment_terms (school_id, enabled) values ('f7000000-0000-4000-8000-0000000000a1', true);
select is(private.payout_provider('f7000000-0000-4000-8000-0000000000a1'), 'MTN_MOMO_CMR', 'without a number, the dearest payout counts');
insert into public.school_payout_accounts (id, school_id, provider, phone, account_name, status, confirmed_at, usable_from)
values ('f7200000-0000-4000-8000-0000000000a1', 'f7000000-0000-4000-8000-0000000000a1', 'ORANGE_CMR', '237693000111', 'Rates School', 'active', now(), now());
select is(private.payout_provider('f7000000-0000-4000-8000-0000000000a1'), 'ORANGE_CMR', 'with one, its operator');
insert into public.school_payout_accounts (school_id, provider, phone, account_name, status) values ('f7000000-0000-4000-8000-0000000000a1', 'MTN_MOMO_CMR', '237677000111', 'Rates School', 'proposed');
select is(private.payout_provider('f7000000-0000-4000-8000-0000000000a1'), 'ORANGE_CMR', 'a number still to confirm does not count');
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"f7100000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select results_eq($$select method, student_pays, school_receives from public.price_breakdown() where method <> 'receipt' order by 1$$,
  $$values ('MTN_MOMO_CMR'::text, 20601, 20000), ('ORANGE_CMR', 20605, 20000)$$, 'the school''s breakdown follows its number');
select throws_ok($$select private.payout_provider('f7000000-0000-4000-8000-0000000000a1')$$, '42501', null, 'the rule is the server''s only');
reset role;
update private.provider_rates set mmo_percent = null where provider = 'MTN_MOMO_CMR' and operation = 'payout';
select is(private.service_fee('MTN_MOMO_CMR', 8000, true, 'ORANGE_CMR'), null, 'a rate not set stops its operator, wherever the school is paid');
select * from finish();
rollback;
