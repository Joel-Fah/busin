begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- Trips leaving school: who hears that one starts, that it left the campus, and that their stop is coming up.
insert into public.schools (id, name, timezone, campus_location, campus_name) values
  ('10000000-0000-4000-8000-000000000076', 'Home School', 'Africa/Douala', extensions.st_point(11.60, 3.90)::extensions.geography, 'Main campus'),
  ('10000000-0000-4000-8000-000000000077', 'No Campus School', 'Africa/Douala', null, null);
insert into public.school_domains (domain, school_id) values
  ('home.edu', '10000000-0000-4000-8000-000000000076'), ('nocampus.edu', '10000000-0000-4000-8000-000000000077');
insert into auth.users (id, email, raw_app_meta_data)
select ('a7600000-0000-4000-8000-00000000000' || n)::uuid, 's' || n || '@home.edu', '{"provider":"google"}' from generate_series(1, 6) n;
insert into auth.users (id, email, raw_app_meta_data) values
  ('a7600000-0000-4000-8000-000000000009', 'driver@home.edu', '{"provider":"google"}'),
  ('a7700000-0000-4000-8000-000000000001', 's1@nocampus.edu', '{"provider":"google"}'),
  ('a7700000-0000-4000-8000-000000000009', 'driver@nocampus.edu', '{"provider":"google"}');
update public.profiles set role = 'staff' where id in ('a7600000-0000-4000-8000-000000000009', 'a7700000-0000-4000-8000-000000000009');
insert into public.semesters (id, school_id, name, year, start_date, end_date) values
  ('c7600000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000076', 'fall', 2026, current_date - 30, current_date + 30),
  ('c7700000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000077', 'fall', 2026, current_date - 30, current_date + 30);
-- Stop N is 0.5 km from the campus (within the 300 m to 15 km reach at once), stop F about 11 km away.
insert into public.stops (id, school_id, name, location) values
  ('d7600000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000076', 'Stop N', extensions.st_point(11.5955, 3.90)::extensions.geography),
  ('d7600000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000076', 'Stop F', extensions.st_point(11.50, 3.90)::extensions.geography),
  ('d7700000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000077', 'Stop X', extensions.st_point(11.50, 3.90)::extensions.geography);
-- s1 waits; s2 turned "a bus starts" off; s3 turned stop alerts off; s4 (near stop) and s5 (far stop) board; s6 boards
-- with "bus near my stop" off.
insert into public.subscriptions (id, school_id, student_id, semester_id, stop_id, status)
select ('b7600000-0000-4000-8000-00000000000' || n)::uuid, '10000000-0000-4000-8000-000000000076', ('a7600000-0000-4000-8000-00000000000' || n)::uuid,
  'c7600000-0000-4000-8000-000000000001', case when n in (4, 6) then 'd7600000-0000-4000-8000-00000000000a'::uuid else 'd7600000-0000-4000-8000-00000000000b'::uuid end, 'approved'
from generate_series(1, 6) n;
insert into public.subscriptions (id, school_id, student_id, semester_id, stop_id, status) values
  ('b7700000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000077', 'a7700000-0000-4000-8000-000000000001', 'c7700000-0000-4000-8000-000000000001', 'd7700000-0000-4000-8000-00000000000a', 'approved');
insert into public.notification_preferences (user_id, school_id, riding_days, trip_started_on, stop_alerts_on, bus_near_on)
select ('a7600000-0000-4000-8000-00000000000' || n)::uuid, '10000000-0000-4000-8000-000000000076', 127, n <> 2, n <> 3, n <> 6 from generate_series(1, 6) n;
insert into public.notification_preferences (user_id, school_id, riding_days) values
  ('a7700000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000077', 127);
insert into public.buses (id, school_id, plate, capacity)
select ('e7600000-0000-4000-8000-00000000000' || n)::uuid, '10000000-0000-4000-8000-000000000076', 'H-' || n, 40 from generate_series(1, 4) n;
insert into public.buses (id, school_id, plate, capacity) values ('e7700000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000077', 'X-1', 40);
insert into public.trips (id, school_id, bus_id, driver_id, direction, status, scheduled_start)
select ('f7600000-0000-4000-8000-00000000000' || n)::uuid, '10000000-0000-4000-8000-000000000076', ('e7600000-0000-4000-8000-00000000000' || n)::uuid,
  'a7600000-0000-4000-8000-000000000009', 'outbound', 'scheduled', now() from generate_series(1, 4) n;
insert into public.trips (id, school_id, bus_id, direction, status, scheduled_start) values
  ('f7700000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000077', 'e7700000-0000-4000-8000-000000000001', 'outbound', 'scheduled', now());

create temporary view sent as
  select o.ref_id, o.kind, string_agg(right(o.user_id::text, 1), ',' order by o.user_id) as who
  from private.notification_outbox o
  where o.school_id in ('10000000-0000-4000-8000-000000000076', '10000000-0000-4000-8000-000000000077')
  group by o.ref_id, o.kind;

-- ---------------------------------------------------------------- it starts
update public.trips set status = 'active', started_at = now() where id = 'f7600000-0000-4000-8000-000000000001';
select is((select who from sent where kind = 'trip_home_started'), '1,3,4,5,6', 'a trip home starting tells the day''s riders, not those who turned it off');
select is((select count(*)::int from sent where kind = 'trip_started'), 0, 'it is not announced as a trip to school');
update public.trips set status = 'active', started_at = now() where id = 'f7600000-0000-4000-8000-000000000002';
select is((select count(*)::int from sent where kind = 'trip_home_started'), 1, 'a second bus leaving with it says nothing more');

-- s4, s5 and s6 board the first bus.
insert into public.scans (school_id, trip_id, student_id, subscription_id, scanned_by)
select '10000000-0000-4000-8000-000000000076', 'f7600000-0000-4000-8000-000000000001', ('a7600000-0000-4000-8000-00000000000' || n)::uuid,
  ('b7600000-0000-4000-8000-00000000000' || n)::uuid, 'a7600000-0000-4000-8000-000000000009' from generate_series(4, 6) n;

-- ---------------------------------------------------------------- at the campus, then away from it
insert into public.live_positions (bus_id, school_id, trip_id, location) values
  ('e7600000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000076', 'f7600000-0000-4000-8000-000000000001', extensions.st_point(11.6001, 3.90)::extensions.geography);
select is((select count(*)::int from sent where kind in ('bus_left_campus', 'bus_near_home')), 0, 'standing at the campus: nothing, even for a stop close by');
update public.live_positions set location = extensions.st_point(11.598, 3.90)::extensions.geography where bus_id = 'e7600000-0000-4000-8000-000000000001';
select is((select count(*)::int from sent where kind = 'bus_left_campus'), 0, 'about 220 m away: not left yet');
update public.live_positions set location = extensions.st_point(11.597, 3.90)::extensions.geography where bus_id = 'e7600000-0000-4000-8000-000000000001';
select is((select who from sent where kind = 'bus_left_campus'), '1,2', 'over 300 m away: those not on board with stop alerts on');
select is((select who from sent where kind = 'bus_near_home'), '4', 'the stop coming up: only who is on board, gets off there and wants it');
update public.live_positions set location = extensions.st_point(11.5956, 3.90)::extensions.geography where bus_id = 'e7600000-0000-4000-8000-000000000001';
select is((select count(*)::int from private.notification_outbox where ref_id = 'f7600000-0000-4000-8000-000000000001' and kind in ('bus_left_campus', 'bus_near_home')), 3, 'each once');
select is((select count(*)::int from sent where kind in ('bus_at_stop', 'bus_left_stop', 'bus_near_stop', 'bus_at_campus', 'trip_at_campus')), 0, 'none of the alerts for trips to school');
select is((select count(*)::int from private.trip_stop_visits where trip_id = 'f7600000-0000-4000-8000-000000000001' and left_at is null), 1, 'the stop reached is kept');
update public.live_positions set location = extensions.st_point(11.51, 3.90)::extensions.geography where bus_id = 'e7600000-0000-4000-8000-000000000001';
select is((select count(*)::int from private.trip_stop_visits where trip_id = 'f7600000-0000-4000-8000-000000000001' and left_at is not null), 1, 'and when it left it');
select is((select who from sent where kind = 'bus_near_home'), '4,5', 'then the far stop');

-- ---------------------------------------------------------------- later buses
insert into public.live_positions (bus_id, school_id, trip_id, location) values
  ('e7600000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000076', 'f7600000-0000-4000-8000-000000000002', extensions.st_point(11.55, 3.90)::extensions.geography);
select is((select count(*)::int from sent where kind = 'bus_left_campus'), 1, 'a bus never seen at the campus did not leave it');
update public.trips set status = 'completed', ended_at = now() where id = 'f7600000-0000-4000-8000-000000000001';
update private.trip_home_sent set sent_at = now() - interval '61 minutes';
update public.trips set status = 'active', started_at = now() where id = 'f7600000-0000-4000-8000-000000000003';
select is((select who from sent where kind = 'trip_home_started' and ref_id = 'f7600000-0000-4000-8000-000000000003'), '1,3', 'an hour later it is said again, not to those already taken home');

-- ---------------------------------------------------------------- a school without a campus on the map
update public.trips set status = 'active', started_at = now() where id = 'f7700000-0000-4000-8000-000000000001';
select is((select who from sent where kind = 'trip_home_started' and ref_id = 'f7700000-0000-4000-8000-000000000001'), '1', 'the start is said all the same');
insert into public.scans (school_id, trip_id, student_id, subscription_id, scanned_by)
values ('10000000-0000-4000-8000-000000000077', 'f7700000-0000-4000-8000-000000000001', 'a7700000-0000-4000-8000-000000000001', 'b7700000-0000-4000-8000-000000000001', 'a7700000-0000-4000-8000-000000000009');
insert into public.live_positions (bus_id, school_id, trip_id, location) values
  ('e7700000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000077', 'f7700000-0000-4000-8000-000000000001', extensions.st_point(11.501, 3.90)::extensions.geography);
select is((select who from sent where kind = 'bus_near_home' and ref_id = 'f7700000-0000-4000-8000-000000000001'), '1', 'the stop coming up too');
select is((select count(*)::int from sent where kind = 'bus_left_campus' and ref_id = 'f7700000-0000-4000-8000-000000000001'), 0, 'but not leaving a campus it does not know');

set local role authenticated;
select throws_ok($$select private.notify_waiting_home('10000000-0000-4000-8000-000000000076', 'f7600000-0000-4000-8000-000000000001', 'trip_home_started')$$, '42501', null, 'the app cannot send them');
select throws_ok($$select * from private.trip_home_sent$$, '42501', null, 'nor read who was told');
reset role;

select * from finish();
rollback;
