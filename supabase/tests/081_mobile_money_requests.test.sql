begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

-- A school asks for mobile money, and BusIn approves or declines (ADR 0029, point 14).
insert into auth.users (id, email, raw_app_meta_data) values ('b9100000-0000-4000-8000-0000000000f1', 'platform@gmail.com', '{"provider":"google"}');
insert into private.platform_admins (user_id, note) values ('b9100000-0000-4000-8000-0000000000f1', 'test');
insert into public.schools (id, name, timezone, billing_period, price_xaf) values
  ('b9000000-0000-4000-8000-0000000000a1', 'Asking School', 'Africa/Douala', 'semester', 20000);
insert into public.school_domains (domain, school_id) values ('ask.edu', 'b9000000-0000-4000-8000-0000000000a1');
insert into auth.users (id, email, raw_app_meta_data) values
  ('b9100000-0000-4000-8000-0000000000a1', 'admin@ask.edu', '{"provider":"google"}'),
  ('b9100000-0000-4000-8000-0000000000a2', 'student@ask.edu', '{"provider":"google"}');
update public.profiles set role = 'admin', status = 'verified' where id = 'b9100000-0000-4000-8000-0000000000a1';
update public.profiles set status = 'verified' where id = 'b9100000-0000-4000-8000-0000000000a2';

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"b9100000-0000-4000-8000-0000000000a2","role":"authenticated"}';
select throws_ok($$select public.admin_request_mobile_money()$$, '42501', null, 'a student cannot ask for it');
select throws_ok($$select public.admin_mobile_money()$$, '42501', null, 'nor read where it stands');

set local "request.jwt.claims" = '{"sub":"b9100000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select is(public.admin_mobile_money()->>'enabled', 'false', 'it is off');
select is(public.admin_mobile_money()->>'request', null, 'and nothing was asked');
select throws_ok($$select public.admin_cancel_mobile_money_request()$$, '55000', 'not_requested', 'there is nothing to cancel');
select lives_ok($$select public.admin_request_mobile_money()$$, 'the administrator asks');
select throws_ok($$select public.admin_request_mobile_money()$$, '55000', 'already_asked', 'once at a time');
select is(public.admin_mobile_money()->'request'->>'status', 'open', 'the request waits');
select lives_ok($$select public.admin_cancel_mobile_money_request()$$, 'it can be taken back');
select lives_ok($$select set_config('test.r', public.admin_request_mobile_money()::text, true)$$, 'and asked again');
select throws_ok($$select public.platform_decide_mobile_money(current_setting('test.r')::uuid, true)$$, '42501', null, 'the school cannot answer itself');
select throws_ok($$select * from private.mobile_money_requests$$, '42501', null, 'nor read the table');

set local "request.jwt.claims" = '{"sub":"b9100000-0000-4000-8000-0000000000f1","role":"authenticated"}';
select results_eq($$select code from public.platform_payment_alerts() where kind = 'mobile_money'$$, $$values ('no_charges'::text)$$, 'BusIn sees the request, with no first day for its charges');
select throws_ok($$select public.platform_decide_mobile_money(current_setting('test.r')::uuid, false)$$, '22023', 'reason_required', 'declining needs a reason');
select lives_ok($$select public.platform_decide_mobile_money(current_setting('test.r')::uuid, false, 'Please add your payout details first.')$$, 'BusIn declines');
select throws_ok($$select public.platform_decide_mobile_money(current_setting('test.r')::uuid, true)$$, '55000', 'not_requested', 'a decision is final');
select is((select count(*)::int from public.platform_payment_alerts() where kind = 'mobile_money'), 0, 'and the alert is gone');

set local "request.jwt.claims" = '{"sub":"b9100000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select is(public.admin_mobile_money()->'request'->>'reason', 'Please add your payout details first.', 'the school reads why');
select lives_ok($$select set_config('test.r', public.admin_request_mobile_money()::text, true)$$, 'and can ask again');

set local "request.jwt.claims" = '{"sub":"b9100000-0000-4000-8000-0000000000f1","role":"authenticated"}';
select lives_ok($$select public.platform_decide_mobile_money(current_setting('test.r')::uuid, true, null, true)$$, 'BusIn approves and starts its charges');
reset role;
select is(private.mobile_money_enabled('b9000000-0000-4000-8000-0000000000a1'), true, 'mobile money is on');
select is((select charges_from from private.school_payment_terms where school_id = 'b9000000-0000-4000-8000-0000000000a1'), private.school_today('b9000000-0000-4000-8000-0000000000a1'), 'and the charges start today');
select is(private.busin_charge_for('b9000000-0000-4000-8000-0000000000a1', 'semester'), (select charge_semester_xaf from private.payment_settings), 'at the platform''s charge, as the school has none of its own');

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"b9100000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select is(public.admin_mobile_money()->'request'->>'status', 'approved', 'the school sees the answer');
select throws_ok($$select public.admin_request_mobile_money()$$, '55000', 'already_on', 'and has nothing left to ask');
reset role;
update private.school_payment_terms set enabled = false, trial = true where school_id = 'b9000000-0000-4000-8000-0000000000a1';
set local role authenticated;
select throws_ok($$select public.admin_request_mobile_money()$$, '55000', 'on_trial', 'on a free trial, billing is accepted first');
reset role;
update private.school_payment_terms set charge_semester_xaf = 1500, trial = false where school_id = 'b9000000-0000-4000-8000-0000000000a1';
select is(private.busin_charge_for('b9000000-0000-4000-8000-0000000000a1', 'semester'), 1500, 'a charge of its own replaces the platform''s, it is not added');

select * from finish();
rollback;
