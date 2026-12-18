-- The trip home (owner, 2026-12-15, issue #578). Until now every bus alert was for trips going to school. A trip leaving
-- school now tells students when:
--   trip_home_started  it starts: the day's riders who are not on a bus and have not gone home yet;
--   bus_left_campus    it was at the campus and is now away from it: the same students;
--   bus_near_home      it is within their chosen minutes of their stop: only those scanned on it.
-- The first two come at most once an hour each (several buses often leave together, others later in the day), the third
-- once per trip. They follow the settings students already have: "a bus starts", "stop alerts", "bus near my stop".

alter table private.notification_outbox drop constraint notification_outbox_kind_check;
alter table private.notification_outbox add constraint notification_outbox_kind_check
  check (kind in ('subscription_approved', 'subscription_rejected', 'subscription_revoked', 'subscription_restored', 'school_notice', 'bus_near_stop',
                  'crew_assigned', 'installment_paid', 'installment_rejected', 'installment_due', 'trip_still_running',
                  'payment_completed', 'payment_failed', 'refund_completed', 'refund_failed', 'refund_declined',
                  'trip_started', 'bus_at_stop', 'bus_left_stop', 'bus_at_campus', 'trip_at_campus', 'trip_auto_ended',
                  'trip_home_started', 'bus_left_campus', 'bus_near_home'));

-- A trip leaving school seen at the campus, and when it left. Gone with the trip.
create table private.trip_campus_departures (
  trip_id uuid primary key references public.trips (id) on delete cascade,
  seen_at timestamptz not null default now(),
  left_at timestamptz
);
-- When each student last heard about a trip home, by kind.
create table private.trip_home_sent (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('trip_home_started', 'bus_left_campus')),
  sent_at timestamptz not null default now(),
  primary key (user_id, kind)
);
alter table private.trip_campus_departures enable row level security;
alter table private.trip_campus_departures force row level security;
alter table private.trip_home_sent enable row level security;
alter table private.trip_home_sent force row level security;
revoke all on private.trip_campus_departures, private.trip_home_sent from public, anon, authenticated;

-- Further than this from the campus, the bus has left it (it is "at" it within private.at_campus_m()).
create function private.left_campus_m() returns double precision language sql immutable as $$ select 300::double precision $$;
revoke execute on function private.left_campus_m() from public;

-- Tells the students still waiting to go home, at most once an hour for each kind.
create function private.notify_waiting_home(p_school uuid, p_trip uuid, p_kind text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_zone text := (select sc.timezone from public.schools sc where sc.id = p_school);
begin
  with waiting as (
    select distinct r.student_id
    from private.riders_today(p_school) r
    where case p_kind when 'trip_home_started' then r.trip_started_on else r.stop_alerts_on end
      and not private.on_board_now(r.student_id)
      and not exists (
        select 1 from public.scans s join public.trips t on t.id = s.trip_id
        where s.student_id = r.student_id and t.direction = 'outbound'
          and (s.scanned_at at time zone v_zone)::date = (now() at time zone v_zone)::date)
  ),
  fresh as (
    insert into private.trip_home_sent as h (user_id, kind)
    select w.student_id, p_kind from waiting w
    on conflict (user_id, kind) do update set sent_at = now() where h.sent_at <= now() - interval '1 hour'
    returning user_id
  )
  insert into private.notification_outbox (school_id, user_id, kind, ref_id)
  select p_school, f.user_id, p_kind, p_trip from fresh f;
end;
$$;
revoke execute on function private.notify_waiting_home(uuid, uuid, text) from public;

create function private.notify_trip_home_started() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.status = 'active' and new.direction = 'outbound' and (tg_op = 'INSERT' or old.status <> 'active') then
    perform private.notify_waiting_home(new.school_id, new.id, 'trip_home_started');
  end if;
  return new;
end;
$$;
revoke execute on function private.notify_trip_home_started() from public;

create trigger trips_notify_home_started
  after insert or update of status on public.trips
  for each row execute function private.notify_trip_home_started();

-- Each new position of a bus on a trip leaving school: the campus left, the stops passed (kept for the trip's updates,
-- nobody is told), and the stops of those on board coming up.
create function private.track_trip_home() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_campus extensions.geography;
begin
  if new.trip_id is null or not exists (
    select 1 from public.trips t
    where t.id = new.trip_id and t.school_id = new.school_id and t.status = 'active' and t.direction = 'outbound'
  ) then
    return new;
  end if;

  select sc.campus_location into v_campus from public.schools sc where sc.id = new.school_id;
  if v_campus is not null then
    if extensions.st_dwithin(v_campus, new.location, private.at_campus_m()) then
      insert into private.trip_campus_departures (trip_id) values (new.trip_id) on conflict do nothing;
    elsif not extensions.st_dwithin(v_campus, new.location, private.left_campus_m()) then
      update private.trip_campus_departures d set left_at = now() where d.trip_id = new.trip_id and d.left_at is null;
      if found then
        perform private.notify_waiting_home(new.school_id, new.trip_id, 'bus_left_campus');
      end if;
    end if;
  end if;

  insert into private.trip_stop_visits (trip_id, stop_id)
  select new.trip_id, st.id from public.stops st
  where st.school_id = new.school_id and st.active and extensions.st_dwithin(st.location, new.location, private.at_stop_m())
  on conflict do nothing;
  update private.trip_stop_visits v set left_at = now()
  from public.stops st
  where v.trip_id = new.trip_id and v.left_at is null and st.id = v.stop_id
    and not extensions.st_dwithin(st.location, new.location, private.left_stop_m());

  -- Not while the bus still stands at the campus: a stop close to it would be "coming up" before leaving.
  if exists (select 1 from private.trip_campus_departures d where d.trip_id = new.trip_id and d.left_at is null) then
    return new;
  end if;
  with near as (
    select distinct s.student_id
    from public.scans s
    join public.subscriptions su on su.id = s.subscription_id
    join public.stops st on st.id = su.stop_id
    left join public.notification_preferences n on n.user_id = s.student_id
    where s.trip_id = new.trip_id and s.student_id is not null and coalesce(n.bus_near_on, true)
      and extensions.st_dwithin(st.location, new.location, private.bus_near_reach_m(new.speed_mps, coalesce(n.bus_near_minutes, 5)))
  ),
  fresh as (
    insert into private.bus_near_sent (trip_id, user_id)
    select new.trip_id, near.student_id from near
    on conflict do nothing
    returning user_id
  )
  insert into private.notification_outbox (school_id, user_id, kind, ref_id)
  select new.school_id, f.user_id, 'bus_near_home', new.trip_id from fresh f;
  return new;
end;
$$;
revoke execute on function private.track_trip_home() from public;

create trigger live_positions_track_trip_home
  after insert or update of location on public.live_positions
  for each row execute function private.track_trip_home();
