-- What happened on a running trip so far (issue #579), so My bus shows it even when the app was closed meanwhile: the
-- start, each stop reached and left, the campus left (trip home) or reached (trip to school), oldest first. The same
-- rule as trip_trail: only for a trip still running, only for someone who may follow the school's buses. Anyone else
-- gets nothing, never an error.
create function public.trip_updates(p_trip_id uuid)
returns table (kind text, stop_id uuid, stop_name text, at timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_school uuid := private.my_school_id();
  v_trip public.trips;
begin
  if v_school is null or p_trip_id is null or not private.can_follow_buses() then
    return;
  end if;
  select * into v_trip from public.trips t where t.id = p_trip_id and t.school_id = v_school and t.status = 'active';
  if not found then
    return;
  end if;
  return query
  select u.kind, u.stop_id, st.name, u.at
  from (
    select 'started' as kind, null::uuid as stop_id, v_trip.started_at as at where v_trip.started_at is not null
    union all
    select 'at_stop', v.stop_id, v.arrived_at from private.trip_stop_visits v where v.trip_id = p_trip_id
    union all
    select 'left_stop', v.stop_id, v.left_at from private.trip_stop_visits v where v.trip_id = p_trip_id and v.left_at is not null
    union all
    select 'left_campus', null, d.left_at from private.trip_campus_departures d where d.trip_id = p_trip_id and d.left_at is not null
    union all
    select 'at_campus', null, a.arrived_at from private.trip_campus_arrivals a where a.trip_id = p_trip_id
  ) u
  left join public.stops st on st.id = u.stop_id
  order by u.at
  limit 200;
end;
$$;

revoke execute on function public.trip_updates(uuid) from public, anon;
grant execute on function public.trip_updates(uuid) to authenticated;
