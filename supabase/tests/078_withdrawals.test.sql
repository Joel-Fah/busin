begin;
create extension if not exists pgtap with schema extensions;
select plan(63);

-- Withdrawals on request (ADR 0029): a school asks for an amount and gets a date, BusIn releases or declines it, the
-- money goes back when it is not sent, a failed one is sent again, and the books count what is still owed.

insert into public.schools (id, name, timezone) values
  ('d7000000-0000-4000-8000-0000000000a1', 'Withdraw School', 'Africa/Douala'),
  ('d7000000-0000-4000-8000-0000000000b2', 'Other School', 'Africa/Douala');
insert into public.school_domains (domain, school_id) values
  ('with.draw', 'd7000000-0000-4000-8000-0000000000a1'), ('other.draw', 'd7000000-0000-4000-8000-0000000000b2');
insert into auth.users (id, email, raw_app_meta_data) values
  ('d8000000-0000-4000-8000-0000000000a1', 'one@with.draw', '{"provider":"google"}'),
  ('d8000000-0000-4000-8000-0000000000a2', 'two@with.draw', '{"provider":"google"}'),
  ('d8000000-0000-4000-8000-0000000000a3', 'stu@with.draw', '{"provider":"google"}'),
  ('d8000000-0000-4000-8000-0000000000b1', 'admin@other.draw', '{"provider":"google"}'),
  ('d8000000-0000-4000-8000-0000000000f1', 'platform@gmail.com', '{"provider":"google"}');
update public.profiles set role = 'admin', status = 'verified'
where id in ('d8000000-0000-4000-8000-0000000000a1', 'd8000000-0000-4000-8000-0000000000a2', 'd8000000-0000-4000-8000-0000000000b1');
update public.profiles set status = 'verified' where id = 'd8000000-0000-4000-8000-0000000000a3';
insert into private.platform_admins (user_id, note) values ('d8000000-0000-4000-8000-0000000000f1', 'test');
update private.payment_settings set payout_min_xaf = 5000, payout_days = 14, pawapay_percent = 1, pawapay_vat_percent = 0 where id;
update private.provider_rates set mmo_percent = 0, mmo_fixed_xaf = 0 where true;
-- A wallet reading as the books have it, then exactly 100,000 free.
delete from private.wallet_snapshots where true;
insert into private.wallet_snapshots (balance_xaf, book_xaf, taken_at) values (0, private.book_balance(), now());
update private.wallet_snapshots set balance_xaf = balance_xaf + 100000 - private.wallet_free() where true;
insert into public.school_ledger (school_id, kind, amount_xaf, available_at, note) values
  ('d7000000-0000-4000-8000-0000000000a1', 'adjustment', 30000, now() - interval '1 day', 'test: available'),
  ('d7000000-0000-4000-8000-0000000000a1', 'adjustment', 10000, now() + interval '3 days', 'test: on hold');

select is((select count(*)::int from cron.job where jobname = 'busin-plan-payouts'), 0, 'nothing is paid out by itself on Mondays');
select is(private.wallet_free(), 100000, 'the wallet has 100,000 free');
select set_config('test.held', public.platform_payments_overview()->>'held_for_schools', true)
from (select set_config('request.jwt.claims', '{"sub":"d8000000-0000-4000-8000-0000000000f1","role":"authenticated"}', true)) x;

-- ---------------------------------------------------------------- asking
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"d8000000-0000-4000-8000-0000000000a3","role":"authenticated"}';
select throws_ok($$select public.admin_request_withdrawal(10000)$$, '42501', null, 'a student cannot ask');
set local "request.jwt.claims" = '{"sub":"d8000000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select throws_ok($$select public.admin_request_withdrawal(10000)$$, '55000', 'no_number', 'not without a payout number');
select set_config('test.acc', public.admin_propose_payout_account('MTN_MOMO_CMR', '677123456', 'Withdraw School')::text, true);
set local "request.jwt.claims" = '{"sub":"d8000000-0000-4000-8000-0000000000a2","role":"authenticated"}';
select public.admin_confirm_payout_account(current_setting('test.acc')::uuid);
select throws_ok($$select public.admin_request_withdrawal(0)$$, '22023', 'bad_amount', 'not nothing');
select throws_ok($$select public.admin_request_withdrawal(null)$$, '22023', 'bad_amount', 'nor an empty amount');
select throws_ok($$select public.admin_request_withdrawal(4999)$$, '22023', 'below_min', 'not below the minimum');
select throws_ok($$select public.admin_request_withdrawal(30001)$$, '22023', 'above_available', 'nor more than is available: money on hold does not count');
select lives_ok($$select set_config('test.p1', public.admin_request_withdrawal(20000)::text, true)$$, 'an administrator asks for part of the balance');
select results_eq($$select amount_xaf, status, phone_masked, due_at = now() + interval '14 days', requested_by from public.payouts where id = current_setting('test.p1')::uuid$$,
  $$values (20000, 'requested'::text, '2376*****456'::text, true, 'd8000000-0000-4000-8000-0000000000a2'::uuid)$$, 'paid within 14 days, to the masked number');
select results_eq($$select * from public.school_balance()$$, $$values (10000, 10000, 0)$$, 'it leaves the balance at once');
select throws_ok($$select public.admin_request_withdrawal(5000)$$, '55000', 'already_open', 'one request at a time');
select is(public.admin_payment_summary()->'open_withdrawal'->>'id', current_setting('test.p1'), 'the summary gives the request');
select is(public.admin_payment_summary()->>'payout_days', '14', 'and the days BusIn has');
select throws_ok($$select decided_by from public.payouts$$, '42501', null, 'who decides at BusIn is not shown to the school');
select throws_ok($$update public.payouts set status = 'queued'$$, '42501', null, 'nor can the school release it');
select throws_ok($$select public.platform_release_withdrawal(current_setting('test.p1')::uuid)$$, '42501', null, 'in any way');
select throws_ok($$select public.platform_decline_withdrawal(current_setting('test.p1')::uuid, 'A long enough reason')$$, '42501', null, 'or decline it');
select throws_ok($$select public.platform_resend_payout(current_setting('test.p1')::uuid)$$, '42501', null, 'or send it again');
select throws_ok($$select * from public.platform_withdrawals()$$, '42501', null, 'or read the console''s list');
set local "request.jwt.claims" = '{"sub":"d8000000-0000-4000-8000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.payouts where school_id = 'd7000000-0000-4000-8000-0000000000a1'), 0, 'another school does not see it');
select throws_ok($$select public.admin_cancel_withdrawal(current_setting('test.p1')::uuid)$$, 'P0002', 'not_found', 'nor cancel it');

-- ---------------------------------------------------------------- not sent before it is released
reset role;
select is((select count(*)::int from public.payouts_to_send() where id = current_setting('test.p1')::uuid), 0, 'the reconciler leaves a request alone');
select is(public.settle_payout(current_setting('test.p1')::uuid, 'COMPLETED', '20000', 'XAF')->>'changed', 'false', 'and no result applies to it');
select is(private.wallet_free(), 100000, 'a request does not yet use the wallet');
set local "request.jwt.claims" = '{"sub":"d8000000-0000-4000-8000-0000000000f1","role":"authenticated"}';
select is(public.platform_payments_overview()->>'held_for_schools', current_setting('test.held'), 'the money asked for is still held for schools');
select is((select count(*)::int from public.platform_payment_alerts() where id = current_setting('test.p1')::uuid), 0, 'no alert two weeks before');

-- ---------------------------------------------------------------- cancelling
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"d8000000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select lives_ok($$select public.admin_cancel_withdrawal(current_setting('test.p1')::uuid)$$, 'any administrator of the school can cancel it');
select is((select available_xaf from public.school_balance()), 30000, 'the money is back');
select throws_ok($$select public.admin_cancel_withdrawal(current_setting('test.p1')::uuid)$$, '55000', 'not_requested', 'once');
select is((select available_xaf from public.school_balance()), 30000, 'and only once');

-- ---------------------------------------------------------------- declining
select set_config('test.p2', public.admin_request_withdrawal(30000)::text, true);
set local "request.jwt.claims" = '{"sub":"d8000000-0000-4000-8000-0000000000f1","role":"authenticated"}';
select results_eq($$select school_name, amount_xaf, status, requested_by_name, phone_masked from public.platform_withdrawals() where id = current_setting('test.p2')::uuid$$,
  $$values ('Withdraw School'::text, 30000, 'requested'::text, 'one'::text, '2376*****456'::text)$$, 'BusIn sees who asked, how much and for which number');
select throws_ok($$select public.platform_decline_withdrawal(current_setting('test.p2')::uuid, ' ')$$, '22023', 'reason_required', 'declining takes a reason');
select lives_ok($$select public.platform_decline_withdrawal(current_setting('test.p2')::uuid, 'The number does not answer')$$, 'BusIn declines it');
select throws_ok($$select public.platform_release_withdrawal(current_setting('test.p2')::uuid)$$, '55000', 'not_requested', 'declined, it cannot be released');
set local "request.jwt.claims" = '{"sub":"d8000000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select is((select decline_reason from public.payouts where id = current_setting('test.p2')::uuid), 'The number does not answer', 'the school reads the reason');
select is((select available_xaf from public.school_balance()), 30000, 'and has its money back');

-- ---------------------------------------------------------------- the date promised
select set_config('test.p3', public.admin_request_withdrawal(30000)::text, true);
set local "request.jwt.claims" = '{"sub":"d8000000-0000-4000-8000-0000000000f1","role":"authenticated"}';
select lives_ok($$select public.platform_set_payment_settings('{"payout_days": 7}')$$, 'the number of days is a setting');
select throws_ok($$select public.platform_set_payment_settings('{"payout_days": 0}')$$, '22023', 'bad_setting', 'of at least a day');
select ok((select due_at = now() + interval '14 days' from public.platform_withdrawals() where id = current_setting('test.p3')::uuid), 'a date already promised does not move');
reset role;
update public.payouts set due_at = now() + interval '2 days' where id = current_setting('test.p3')::uuid;
select results_eq($$select kind, code from public.platform_payment_alerts() where id = current_setting('test.p3')::uuid$$, $$values ('withdrawal'::text, 'soon'::text)$$, 'three days before, it needs a look');
update public.payouts set due_at = now() - interval '1 hour' where id = current_setting('test.p3')::uuid;
select results_eq($$select kind, code from public.platform_payment_alerts() where id = current_setting('test.p3')::uuid$$, $$values ('withdrawal'::text, 'late'::text)$$, 'and past its date it is late');
select is(public.platform_payments_overview()->'attention'->>'withdrawals_due',
  (select count(*)::text from public.payouts where status = 'requested' and due_at < now() + interval '3 days'), 'counted in the overview');

-- ---------------------------------------------------------------- releasing
update private.wallet_snapshots set balance_xaf = balance_xaf - 69701 where true;
select is(private.wallet_free(), 30299, 'the wallet lacks one franc of the amount and its cost');
select throws_ok($$select public.platform_release_withdrawal(current_setting('test.p3')::uuid)$$, '55000', 'wallet_low', 'not released when the wallet is too low');
update private.wallet_snapshots set balance_xaf = balance_xaf + 1 where true;
update public.school_payout_accounts set usable_from = now() + interval '2 days' where id = current_setting('test.acc')::uuid;
select throws_ok($$select public.platform_release_withdrawal(current_setting('test.p3')::uuid)$$, '55000', 'number_waiting', 'nor to a new number still in its 7 days');
update public.school_payout_accounts set usable_from = now() where id = current_setting('test.acc')::uuid;
insert into public.school_ledger (school_id, kind, amount_xaf, available_at, note)
values ('d7000000-0000-4000-8000-0000000000a1', 'adjustment', -500, now(), 'test: a refund since');
select throws_ok($$select public.platform_release_withdrawal(current_setting('test.p3')::uuid)$$, '55000', 'balance_short', 'nor when refunds since then left the school owing');
insert into public.school_ledger (school_id, kind, amount_xaf, available_at, note)
values ('d7000000-0000-4000-8000-0000000000a1', 'adjustment', 500, now(), 'test: put back');
select lives_ok($$select public.platform_release_withdrawal(current_setting('test.p3')::uuid)$$, 'released with just enough');
select is((select count(*)::int from public.platform_audit where action = 'withdrawal.released' and target_id = current_setting('test.p3')::uuid), 1, 'in the platform audit');
select is(private.wallet_free(), 0, 'what is on its way is no longer free');
select results_eq($$select action, phone from public.payouts_to_send() where id = current_setting('test.p3')::uuid$$, $$values ('send'::text, '237677123456'::text)$$, 'the reconciler sends it');
set local "request.jwt.claims" = '{"sub":"d8000000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select throws_ok($$select public.admin_cancel_withdrawal(current_setting('test.p3')::uuid)$$, '55000', 'not_requested', 'released, it cannot be cancelled');

-- ---------------------------------------------------------------- failing, and sending it again
select public.settle_payout(current_setting('test.p3')::uuid, 'ACCEPTED');
select is(public.settle_payout(current_setting('test.p3')::uuid, 'FAILED', null, null, null, 'RECIPIENT_NOT_FOUND')->>'status', 'failed', 'it fails');
select is((select available_xaf from private.school_balance('d7000000-0000-4000-8000-0000000000a1')), 30000, 'and the money is back');
set local "request.jwt.claims" = '{"sub":"d8000000-0000-4000-8000-0000000000f1","role":"authenticated"}';
select is((select status from public.platform_withdrawals() where id = current_setting('test.p3')::uuid), 'failed', 'BusIn can send it again');
select lives_ok($$select set_config('test.p4', public.platform_resend_payout(current_setting('test.p3')::uuid)::text, true)$$, 'and does');
select ok((select n.status = 'queued' and n.due_at = o.due_at and n.amount_xaf = o.amount_xaf from public.payouts n join public.payouts o on o.id = n.retry_of
  where n.id = current_setting('test.p4')::uuid), 'a new payout of the same amount, with the date first promised');
select is((select available_xaf from private.school_balance('d7000000-0000-4000-8000-0000000000a1')), 0, 'the money leaves the balance again');
select throws_ok($$select public.platform_resend_payout(current_setting('test.p3')::uuid)$$, '55000', 'not_failed', 'not twice');
select is((select count(*)::int from public.platform_payment_alerts() where id = current_setting('test.p3')::uuid), 0, 'the first failure no longer needs a look');
select is(public.settle_payout(current_setting('test.p4')::uuid, 'COMPLETED', '30000', 'XAF', 'PO9')->>'status', 'completed', 'and it is paid');
select is(private.unpaid_withdrawals('d7000000-0000-4000-8000-0000000000a1'), 0, 'nothing is left to pay');
select is(public.platform_payments_overview()->>'held_for_schools', (current_setting('test.held')::int - 30000)::text, 'and BusIn holds that much less for schools');

select * from finish();
rollback;
