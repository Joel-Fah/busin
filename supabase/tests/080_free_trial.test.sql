begin;
create extension if not exists pgtap with schema extensions;
select plan(65);

-- The free trial, its limits, accepting billing, and approvals paused for a late invoice (ADR 0029, point 13).

insert into auth.users (id, email, raw_app_meta_data) values ('a9100000-0000-4000-8000-0000000000f1', 'platform@gmail.com', '{"provider":"google"}');
insert into private.platform_admins (user_id, note) values ('a9100000-0000-4000-8000-0000000000f1', 'test');
update private.payment_settings set trial_days = 7, trial_students = 2, trial_buses = 1, trial_staff = 2, late_pause_days = 7, charge_month_xaf = 1000, charge_semester_xaf = 2000 where id;

-- ---------------------------------------------------------------- a new school starts with one
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"a9100000-0000-4000-8000-0000000000f1","role":"authenticated"}';
select lives_ok($$select set_config('test.s', public.platform_create_school('Trial School', null, 'Africa/Douala', null, null, array['trial.edu'])::text, true)$$, 'the platform creates a school');
select is(public.platform_school_payments(current_setting('test.s')::uuid)->'plan'->'trial'->>'students', '0', 'it is on a trial, with no student yet');
select is(public.platform_school_payments(current_setting('test.s')::uuid)->'plan'->'trial'->>'started_at', null, 'whose days have not started');
reset role;
insert into public.schools (id, name, timezone, billing_period, price_xaf) values ('a9000000-0000-4000-8000-0000000000b2', 'Older School', 'Africa/Douala', 'semester', 20000);
insert into public.school_domains (domain, school_id) values ('older.edu', 'a9000000-0000-4000-8000-0000000000b2');
select is(private.on_trial('a9000000-0000-4000-8000-0000000000b2'), false, 'a school that was there before is not');

update public.schools set billing_period = 'semester', price_xaf = 20000 where id = current_setting('test.s')::uuid;
insert into auth.users (id, email, raw_app_meta_data)
select ('a9100000-0000-4000-8000-0000000000' || k)::uuid, k || '@trial.edu', '{"provider":"google"}'::jsonb
from unnest(array['a1', '01', '02', '03', '04', '05', 'c1', 'c2', 'c3']) k;
insert into auth.users (id, email, raw_app_meta_data) values ('a9100000-0000-4000-8000-0000000000b1', 'admin@older.edu', '{"provider":"google"}');
update public.profiles set role = 'admin', status = 'verified' where id in ('a9100000-0000-4000-8000-0000000000a1', 'a9100000-0000-4000-8000-0000000000b1');
update public.profiles set status = 'verified' where email like '%@trial.edu';
insert into public.semesters (id, school_id, name, year, start_date, end_date)
select 'a9200000-0000-4000-8000-0000000000a1', current_setting('test.s')::uuid, 'fall', 2094, private.school_today(current_setting('test.s')::uuid) - 10, private.school_today(current_setting('test.s')::uuid) + 100;
insert into public.stops (id, school_id, name, location)
values ('a9300000-0000-4000-8000-0000000000a1', current_setting('test.s')::uuid, 'Gate', extensions.st_point(11.5, 3.85)::extensions.geography);
insert into public.subscriptions (id, school_id, student_id, semester_id, stop_id, proof_path)
select ('a9400000-0000-4000-8000-0000000000' || k)::uuid, current_setting('test.s')::uuid, ('a9100000-0000-4000-8000-0000000000' || k)::uuid,
       'a9200000-0000-4000-8000-0000000000a1', 'a9300000-0000-4000-8000-0000000000a1', 'x/' || k || '.jpg'
from unnest(array['01', '02', '03', '04']) k;
insert into public.subscriptions (id, school_id, student_id, semester_id, stop_id, payment_method)
values ('a9400000-0000-4000-8000-000000000005', current_setting('test.s')::uuid, 'a9100000-0000-4000-8000-000000000005', 'a9200000-0000-4000-8000-0000000000a1', 'a9300000-0000-4000-8000-0000000000a1', 'mobile_money');

-- ---------------------------------------------------------------- what the trial leaves out
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"a9100000-0000-4000-8000-0000000000f1","role":"authenticated"}';
select lives_ok($$select public.platform_set_school_payment_terms(current_setting('test.s')::uuid, true)$$, 'mobile money is switched on by the platform');
reset role;
select is(private.on_trial(current_setting('test.s')::uuid), true, 'which leaves the trial as it was');
select is(private.mobile_money_enabled(current_setting('test.s')::uuid), false, 'and waits for the trial to end');
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"a9100000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.price_breakdown()), 1, 'so the price has no line for it');
select is((select school_receives from public.price_breakdown(20000, null, 'semester')), 18000, 'a price tried in the trial shows what is left once BusIn charges');
select is((select school_receives from public.price_breakdown(20000, null, 'month')), 19000, 'for the period being chosen, before it is saved');
select is((select busin_charge from public.price_breakdown(20000, null, 'year')), 2000, 'an unknown period is the school''s own');
select lives_ok($$insert into public.buses (school_id, plate, capacity) values (current_setting('test.s')::uuid, 'LT 100 AA', 30)$$, 'one bus');
select throws_ok($$insert into public.buses (school_id, plate, capacity) values (current_setting('test.s')::uuid, 'LT 200 AA', 30)$$, '55000', 'trial_buses', 'not two');
select lives_ok($$select public.admin_set_user_role('a9100000-0000-4000-8000-0000000000c1', 'staff')$$, 'a member of staff');
select is(public.admin_invite_staff('driver@gmail.com', 'staff'), 'invited', 'and one invited');
select is(public.admin_invite_staff('driver@gmail.com', 'staff'), 'invited', 'who may be invited again');
select throws_ok($$select public.admin_invite_staff('other@gmail.com', 'staff')$$, '55000', 'trial_staff', 'not a third');
select throws_ok($$select public.admin_set_user_role('a9100000-0000-4000-8000-0000000000c2', 'staff')$$, '55000', 'trial_staff', 'in any way');
select is(public.admin_invite_staff('boss@gmail.com', 'admin'), 'invited', 'administrators are not counted');
reset role;
set local "request.jwt.claims" = '{}';
insert into public.staff_invites (email, school_id, role) select 'late@gmail.com', 'a9000000-0000-4000-8000-0000000000b2', 'staff';
select lives_ok($$insert into auth.users (id, email, raw_app_meta_data) values ('a9100000-0000-4000-8000-0000000000d1', 'driver@gmail.com', '{"provider":"google"}')$$, 'the invited person signs in');
select is((select role::text from public.profiles where id = 'a9100000-0000-4000-8000-0000000000d1'), 'staff', 'and is staff: signing in is never refused');

-- ---------------------------------------------------------------- its students
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"a9100000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select is(public.admin_plan()->'trial'->>'over', 'false', 'the administrator sees the trial');
select lives_ok($$select public.admin_review_subscription('a9400000-0000-4000-8000-000000000001', 'approved')$$, 'the first student is approved');
select ok((public.admin_plan()->'trial'->>'ends_at')::timestamptz = now() + interval '7 days', 'and the days start');
select lives_ok($$select public.admin_review_subscription('a9400000-0000-4000-8000-000000000002', 'approved')$$, 'the second');
select throws_ok($$select public.admin_review_subscription('a9400000-0000-4000-8000-000000000003', 'approved')$$, '55000', 'trial_over', 'a third needs billing');
select is((select status::text from public.subscriptions where id = 'a9400000-0000-4000-8000-000000000003'), 'pending', 'and keeps waiting');
select is(public.admin_plan()->'trial'->>'over', 'true', 'the trial is over');
select lives_ok($$select public.admin_review_subscription('a9400000-0000-4000-8000-000000000003', 'rejected', 'Please send a clearer photo')$$, 'a request can still be rejected');
select lives_ok($$select public.admin_revoke_subscription('a9400000-0000-4000-8000-000000000001', 'A mistake, put back soon')$$, 'one approved is revoked');
select lives_ok($$select public.admin_reinstate_subscription('a9400000-0000-4000-8000-000000000001', 'It was a mistake after all')$$, 'and reinstated, as it already counts');
reset role;
select is((select count(*)::int from public.busin_charges where school_id = current_setting('test.s')::uuid), 0, 'nothing is charged');

-- The days end it too.
update private.payment_settings set trial_students = 10 where id;
update private.school_payment_terms set trial_started_at = now() - interval '7 days' where school_id = current_setting('test.s')::uuid;
set local role authenticated;
select throws_ok($$select public.admin_review_subscription('a9400000-0000-4000-8000-000000000004', 'approved')$$, '55000', 'trial_over', 'after its days, with students left, it is over as well');

-- ---------------------------------------------------------------- who may do what
set local "request.jwt.claims" = '{"sub":"a9100000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok($$select public.admin_plan()$$, '42501', null, 'a student does not read the plan');
select throws_ok($$select public.admin_accept_billing('2026-12-15')$$, '42501', null, 'nor accept billing');
select throws_ok($$select * from private.trial_approvals$$, '42501', null, 'nor read what the trial counts');
set local "request.jwt.claims" = '{"sub":"a9100000-0000-4000-8000-0000000000c1","role":"authenticated"}';
select throws_ok($$select public.admin_accept_billing('2026-12-15')$$, '42501', null, 'staff do not either');
set local "request.jwt.claims" = '{"sub":"a9100000-0000-4000-8000-0000000000b1","role":"authenticated"}';
select throws_ok($$select public.admin_accept_billing('2026-12-15')$$, '55000', 'not_on_trial', 'a school not on a trial has nothing to accept');
select is(public.admin_plan()->>'trial', null, 'and sees no trial');

-- ---------------------------------------------------------------- accepting billing
set local "request.jwt.claims" = '{"sub":"a9100000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select throws_ok($$select public.admin_accept_billing(' ')$$, '22023', null, 'the terms accepted are named');
select lives_ok($$select public.admin_accept_billing('2026-12-15')$$, 'the administrator accepts billing');
select is((select terms_version from public.schools where id = current_setting('test.s')::uuid), '2026-12-15', 'and the school terms with it');
select is(public.admin_plan()->>'trial', null, 'the trial is gone');
select is((public.admin_plan()->>'charges_from')::date, (now() at time zone 'Africa/Douala')::date, 'charges start today');
select lives_ok($$select public.admin_review_subscription('a9400000-0000-4000-8000-000000000004', 'approved')$$, 'the student who was waiting is approved');
select lives_ok($$insert into public.buses (school_id, plate, capacity) values (current_setting('test.s')::uuid, 'LT 300 AA', 30)$$, 'and a second bus added');
select is((select student_pays || '/' || school_receives from public.price_breakdown() where method = 'receipt'), '20000/18000', 'students pay the school''s price; the charge is the school''s');
select is((select count(*)::int from public.price_breakdown()), 3, 'mobile money is on');
reset role;
select results_eq($$select subscription_id, amount_xaf from public.busin_charges where school_id = current_setting('test.s')::uuid$$,
  $$values ('a9400000-0000-4000-8000-000000000004'::uuid, 2000)$$, 'a request made during the trial and approved after it is charged; those of the trial are not');
select is((select count(*)::int from public.audit_log where school_id = current_setting('test.s')::uuid and action = 'school.billing_accepted'), 1, 'it is in the audit log');

-- ---------------------------------------------------------------- a late invoice
insert into public.busin_invoices (id, school_id, number, month, amount_xaf, due_date)
values ('a9500000-0000-4000-8000-0000000000a1', current_setting('test.s')::uuid, 'BF-2094-900001', '2020-01-01', 2000, private.school_today(current_setting('test.s')::uuid) - 6);
update public.subscriptions set status = 'pending' where id = 'a9400000-0000-4000-8000-000000000003';
select is(private.approvals_paused(current_setting('test.s')::uuid), false, 'six days late, approvals go on');
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"a9100000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select is(public.admin_plan()->'invoice'->>'days_left', '-6', 'and the administrator is told');
set local "request.jwt.claims" = '{"sub":"a9100000-0000-4000-8000-0000000000f1","role":"authenticated"}';
select results_eq($$select kind, code from public.platform_payment_alerts() where school_id = current_setting('test.s')::uuid$$, $$values ('invoice'::text, 'late'::text)$$, 'and so is the platform');
reset role;
update public.busin_invoices set due_date = due_date - 1 where id = 'a9500000-0000-4000-8000-0000000000a1';
set local role authenticated;
select is((select code from public.platform_payment_alerts() where school_id = current_setting('test.s')::uuid), 'paused', 'a week late, they are paused');
set local "request.jwt.claims" = '{"sub":"a9100000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select throws_ok($$select public.admin_review_subscription('a9400000-0000-4000-8000-000000000003', 'approved')$$, '55000', 'invoice_late', 'no new receipt is approved');
select lives_ok($$select public.admin_revoke_subscription('a9400000-0000-4000-8000-000000000004', 'A mistake, put back soon')$$, 'one approved before is revoked');
select lives_ok($$select public.admin_reinstate_subscription('a9400000-0000-4000-8000-000000000004', 'It was a mistake after all')$$, 'and can be reinstated');
select is((select count(*)::int from public.subscriptions where status = 'approved' and school_id = current_setting('test.s')::uuid), 3, 'students approved before keep their pass');
reset role;
select lives_ok($$update public.subscriptions set status = 'approved' where id = 'a9400000-0000-4000-8000-000000000005'$$, 'a request paid by mobile money is still approved');

-- Paid, or covered by the balance.
insert into public.school_ledger (school_id, kind, amount_xaf, available_at, note) values (current_setting('test.s')::uuid, 'adjustment', 4000, now(), 'test: covers what is owed');
select is(private.approvals_paused(current_setting('test.s')::uuid), false, 'money that covers the invoice lifts the pause');
set local role authenticated;
select lives_ok($$select public.admin_review_subscription('a9400000-0000-4000-8000-000000000003', 'approved')$$, 'and approvals start again');

-- ---------------------------------------------------------------- the platform's settings
set local "request.jwt.claims" = '{"sub":"a9100000-0000-4000-8000-0000000000f1","role":"authenticated"}';
select lives_ok($$select public.platform_set_payment_settings('{"trial_days": 14, "trial_students": 20, "late_pause_days": 10}')$$, 'the platform changes the trial');
select throws_ok($$select public.platform_set_payment_settings('{"trial_students": 0}')$$, '22023', 'bad_setting', 'within limits');
select lives_ok($$select public.platform_set_school_payment_terms('a9000000-0000-4000-8000-0000000000b2', false, null, null, null, true)$$, 'and puts a school on one');
reset role;
select is(private.on_trial('a9000000-0000-4000-8000-0000000000b2'), true, 'which it then is');

select * from finish();
rollback;
