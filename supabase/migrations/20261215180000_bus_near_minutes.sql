-- "Bus near my stop" from 5 to 45 minutes before (owner, 2026-12-15; #587), where it was 1 to 30. Phones with an older
-- version still offer 3 minutes: those are kept as 5 instead of being refused.
alter table public.notification_preferences drop constraint notification_preferences_bus_near_minutes_check;
update public.notification_preferences set bus_near_minutes = greatest(5, least(45, bus_near_minutes)) where bus_near_minutes not between 5 and 45;
alter table public.notification_preferences add constraint notification_preferences_bus_near_minutes_check check (bus_near_minutes between 5 and 45);

CREATE OR REPLACE FUNCTION public.set_notification_preferences(p_riding_days smallint, p_morning_on boolean, p_morning_time time without time zone, p_evening_on boolean, p_evening_time time without time zone, p_bus_near_on boolean, p_bus_near_minutes smallint, p_boarding_messages_on boolean, p_trip_started_on boolean DEFAULT NULL::boolean, p_stop_alerts_on boolean DEFAULT NULL::boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_school uuid := private.my_school_id();
begin
  if v_school is null then
    raise exception 'A verified account is required' using errcode = '42501';
  end if;
  insert into public.notification_preferences as n (user_id, school_id, riding_days, morning_on, morning_time, evening_on,
    evening_time, bus_near_on, bus_near_minutes, boarding_messages_on, trip_started_on, stop_alerts_on, updated_at)
  values (v_uid, v_school, p_riding_days, p_morning_on, p_morning_time, p_evening_on, p_evening_time, p_bus_near_on,
    greatest(p_bus_near_minutes, 5::smallint), p_boarding_messages_on, coalesce(p_trip_started_on, true), coalesce(p_stop_alerts_on, true), now())
  on conflict (user_id) do update set
    school_id = excluded.school_id, riding_days = excluded.riding_days, morning_on = excluded.morning_on,
    morning_time = excluded.morning_time, evening_on = excluded.evening_on, evening_time = excluded.evening_time,
    bus_near_on = excluded.bus_near_on, bus_near_minutes = excluded.bus_near_minutes,
    boarding_messages_on = excluded.boarding_messages_on,
    trip_started_on = coalesce(p_trip_started_on, n.trip_started_on),
    stop_alerts_on = coalesce(p_stop_alerts_on, n.stop_alerts_on),
    updated_at = now();
end;
$function$;

-- How far ahead that is: at most 30 km now, as 45 minutes on an open road is further than the 15 km of before.
create or replace function private.bus_near_reach_m(p_speed_mps real, p_minutes integer)
returns double precision
language sql immutable
set search_path = ''
as $$
  select least(30000, greatest(300, coalesce(nullif(p_speed_mps, 0), 5.5) * 60 * p_minutes))::double precision;
$$;
