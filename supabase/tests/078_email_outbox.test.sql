begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

-- Which events queue an email, and the rules the sender's claim applies (ADR 0030).
delete from private.email_outbox;
insert into public.schools (id, name, timezone, currency) values
  ('10000000-0000-4000-8000-000000000078', 'Mail School', 'Africa/Douala', 'XAF');
insert into public.school_domains (domain, school_id) values ('mail.edu', '10000000-0000-4000-8000-000000000078');
insert into auth.users (id, email, raw_app_meta_data)
select ('a7800000-0000-4000-8000-00000000000' || n)::uuid, 's' || n || '@mail.edu', '{"provider":"google"}' from generate_series(1, 4) n;
insert into auth.users (id, email, raw_app_meta_data) values
  ('a7800000-0000-4000-8000-000000000009', 'head@mail.edu', '{"provider":"google"}');
update public.profiles set role = 'admin', full_name = 'Ada Head' where id = 'a7800000-0000-4000-8000-000000000009';
-- s1 has a phone in French; the others have no device.
insert into public.device_tokens (school_id, user_id, token, platform, locale) values
  ('10000000-0000-4000-8000-000000000078', 'a7800000-0000-4000-8000-000000000001', repeat('t', 40), 'android', 'fr');
insert into public.semesters (id, school_id, name, year, start_date, end_date) values
  ('c7800000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000078', 'fall', 2026, current_date - 30, current_date + 60);
insert into public.stops (id, school_id, name, location) values
  ('d7800000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000078', 'Mile 4', extensions.st_point(11.5, 3.9)::extensions.geography);
insert into public.subscriptions (id, school_id, student_id, semester_id, stop_id, status, review_note, reviewed_at)
select ('b7800000-0000-4000-8000-00000000000' || n)::uuid, '10000000-0000-4000-8000-000000000078', ('a7800000-0000-4000-8000-00000000000' || n)::uuid,
  'c7800000-0000-4000-8000-000000000001', 'd7800000-0000-4000-8000-000000000001', 'approved', null, now()
from generate_series(1, 4) n;
delete from private.email_outbox; -- whatever the fixtures queued

create temporary view queued as
  select o.kind, o.priority, o.locale, o.to_email, o.payload, o.status, right(o.user_id::text, 1) as who
  from private.email_outbox o order by o.id;

create function pg_temp.push(p_user int, p_kind text) returns void language sql as $$
  insert into private.notification_outbox (school_id, user_id, kind, ref_id)
  values ('10000000-0000-4000-8000-000000000078', ('a7800000-0000-4000-8000-00000000000' || p_user)::uuid, p_kind,
          ('b7800000-0000-4000-8000-00000000000' || p_user)::uuid);
$$;

-- ---------------------------------------------------------------- push events that also email
select pg_temp.push(1, 'subscription_approved');
select is((select count(*)::int from queued where kind = 'subscription_approved' and who = '1'), 1, 'an approval queues one email');
select is((select locale from queued where kind = 'subscription_approved'), 'fr', 'in the language of the person''s phone');
select is((select priority from queued where kind = 'subscription_approved'), 'essential', 'a decision is essential');
select pg_temp.push(2, 'subscription_revoked');
select is((select count(*)::int from queued where kind = 'subscription_stopped' and who = '2'), 1, 'a revocation queues the stopped email');
select is((select locale from queued where kind = 'subscription_stopped'), 'en', 'English without a phone');
select pg_temp.push(2, 'installment_paid');
select pg_temp.push(2, 'bus_near_stop');
select is((select count(*)::int from queued where who = '2'), 1, 'an installment accepted and the bus alerts stay push only');

-- Installments: s3 has a part due in 3 days and one due today, both reminded today.
insert into public.subscription_installments (id, school_id, subscription_id, student_id, seq, percent, amount_xaf, due_date, status, reminded_on)
values
  ('97800000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000078', 'b7800000-0000-4000-8000-000000000003', 'a7800000-0000-4000-8000-000000000003', 1, 50, 25000, (now() at time zone 'Africa/Douala')::date, 'due', (now() at time zone 'Africa/Douala')::date),
  ('97800000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000078', 'b7800000-0000-4000-8000-000000000003', 'a7800000-0000-4000-8000-000000000003', 2, 50, 25000, (now() at time zone 'Africa/Douala')::date + 3, 'due', (now() at time zone 'Africa/Douala')::date);
select pg_temp.push(3, 'installment_due');
select is((select payload ->> 'installmentId' from queued where kind = 'installment_due'), '97800000-0000-4000-8000-000000000002',
  'the reminder emails only the part due in three days');
select is((select priority from queued where kind = 'installment_due'), 'useful', 'a reminder is useful, not essential');
update public.subscription_installments set reminded_on = null where id = '97800000-0000-4000-8000-000000000002';
select pg_temp.push(3, 'installment_due');
select is((select count(*)::int from queued where kind = 'installment_due'), 1, 'the reminder on the day stays push only');
update public.subscription_installments set status = 'rejected', review_note = 'The receipt is blurred.', reviewed_at = now()
where id = '97800000-0000-4000-8000-000000000001';
select pg_temp.push(3, 'installment_rejected');
select is((select payload ->> 'installmentId' from queued where kind = 'installment_rejected'), '97800000-0000-4000-8000-000000000001',
  'a refused receipt emails about that part');

-- ---------------------------------------------------------------- invitations
insert into public.staff_invites (email, school_id, role, invited_by)
values ('new.driver@mail.edu', '10000000-0000-4000-8000-000000000078', 'staff', 'a7800000-0000-4000-8000-000000000009');
select is((select to_email from queued where kind = 'invite'), 'new.driver@mail.edu', 'an invitation is emailed to the invited address');
update public.staff_invites set role = 'admin' where email = 'new.driver@mail.edu';
select is((select count(*)::int from queued where kind = 'invite'), 1, 'changing an invitation without sending it again emails nothing');
update public.staff_invites set created_at = now() + interval '1 minute' where email = 'new.driver@mail.edu';
select is((select count(*)::int from queued where kind = 'invite'), 2, 'sending it again emails again');

-- ---------------------------------------------------------------- deletion
update public.profiles set deletion_requested_at = now(), deletion_due_at = now() + interval '7 days', deletion_by = 'self'
where id = 'a7800000-0000-4000-8000-000000000004';
select is((select count(*)::int from queued where kind = 'deletion_requested' and who = '4'), 1, 'asking for deletion queues its email');
select pg_temp.push(4, 'subscription_approved');
select public.erase_account('a7800000-0000-4000-8000-000000000004');
select is((select to_email from queued where kind = 'account_deleted'), 's4@mail.edu', 'the erasure queues the last email, with the address kept on its row');
select is((select payload ->> 'askedBy' from queued where kind = 'account_deleted'), 'self', 'and what it needs');

-- s2 asks, then cancels before the email goes.
update public.profiles set deletion_requested_at = now(), deletion_due_at = now() + interval '7 days', deletion_by = 'self'
where id = 'a7800000-0000-4000-8000-000000000002';
update public.profiles set deletion_requested_at = null, deletion_due_at = null, deletion_by = null
where id = 'a7800000-0000-4000-8000-000000000002';

-- ---------------------------------------------------------------- who may claim
set local role authenticated;
select throws_ok($$select * from public.claim_emails(10)$$, '42501', null, 'people cannot read the outbox');
select throws_ok($$select public.platform_email_health()$$, '42501', null, 'only BusIn sees the email counts');
reset role;

-- ---------------------------------------------------------------- the claim's rules
update private.email_settings set enabled = false;
set local role service_role;
select is((select count(*)::int from public.claim_emails(100)), 0, 'the switch off: nothing goes');
reset role;
update private.email_settings set enabled = true, daily_budget = 3;
insert into private.email_suppressions (email, reason) values ('new.driver@mail.edu', 'bounced');

set local role service_role;
create temporary table claimed on commit drop as select * from public.claim_emails(100);
reset role;
select is((select count(*)::int from claimed), 3, 'no more than the daily budget');
select is((select count(*)::int from claimed c join private.email_outbox o on o.id = c.id where o.priority <> 'essential'), 0, 'essential emails first');
select is((select count(*)::int from queued where kind = 'invite' and status = 'skipped'), 2, 'a bounced address is skipped');
select is((select count(*)::int from queued where kind = 'deletion_requested' and who = '2' and status = 'skipped'), 1, 'a cancelled deletion is not emailed');
select is((select count(*)::int from queued where kind = 'subscription_approved' and who = '4' and status = 'skipped'), 1, 'an erased account gets only its last email');
select is((select data ->> 'stop' from claimed where kind = 'subscription_approved'), 'Mile 4', 'the email''s data is read when it is sent');
select is((select data -> 'semester' ->> 'name' from claimed where kind = 'subscription_approved'), 'fall', 'with the semester');
select is((select to_email from claimed where kind = 'subscription_approved'), 's1@mail.edu', 'to the person''s address');

-- Sent, then failed for now.
select public.complete_email(min(id), 're_1', null) from claimed;
select is((select count(*)::int from private.email_outbox where status = 'sent' and to_email is null and payload is null and provider_id = 're_1'), 1,
  'sent: the address and the data kept for it are cleared');
select public.complete_email(max(id), null, 'timeout') from claimed;
select is((select status from private.email_outbox where id = (select max(id) from claimed)), 'queued', 'a failure for now is tried again later');

-- The budget counts what was sent today: 3 allowed, 1 sent, so 2 more at most.
set local role service_role;
select is((select count(*)::int from public.claim_emails(100)), 2, 'the budget counts what was already sent today');
reset role;

-- The reminder left is not essential: with no non-essential email allowed per person per day it waits, with one it goes.
update private.email_settings set daily_budget = 100, per_person_daily = 0;
set local role service_role;
select is((select count(*)::int from public.claim_emails(100)), 0, 'the per-person limit holds a reminder back');
reset role;
update private.email_settings set per_person_daily = 1;
set local role service_role;
select is((select kind from public.claim_emails(100)), 'installment_due', 'and lets it go within the limit');
reset role;

select * from finish();
rollback;
