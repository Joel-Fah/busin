begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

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
select * from finish();
rollback;
