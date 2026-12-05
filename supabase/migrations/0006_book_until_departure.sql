-- Bookings close at departure time. 0004 accepted a request up to 12 hours
-- after a ride left; the app stops offering the form at departure, so the
-- server now refuses at the same moment. Only that one line differs from 0004.

create or replace function public.request_booking(p jsonb) returns public.bookings
language plpgsql volatile security definer set search_path = public, app as $$
declare
  me text := app.require_user();
  prof public.profiles;
  r public.rides;
  b public.bookings;
  seats int := coalesce((p->>'seats')::int, 0);
  last int;
  pickup int := (p->>'pickupIdx')::int;
  dropoff int := (p->>'dropoffIdx')::int;
  is_segment boolean;
  instant boolean;
begin
  if seats <= 0 then raise exception 'Seats requested must be greater than zero.'; end if;
  select * into r from public.rides where id = p->>'rideId' for update;
  if r.id is null or r.status <> 'active' then raise exception 'Ride not found'; end if;
  if r.driver_id = me then raise exception 'You can''t book your own ride.'; end if;
  if app.is_blocked_between(me, r.driver_id) then raise exception 'You can''t book this ride.'; end if;
  if r.departure <= now() then raise exception 'This ride has already left.'; end if;
  if exists (select 1 from public.bookings x where x.ride_id = r.id and x.guest_id = me and x.status in ('pending', 'accepted')) then
    raise exception 'You already have a request on this ride.';
  end if;
  if app.seats_left(r.id) < seats then raise exception 'Not enough seats left.'; end if;
  select * into prof from public.profiles where id = me;

  last := jsonb_array_length(app.route_points(r)) - 1;
  is_segment := pickup is not null and dropoff is not null and pickup >= 0 and dropoff <= last
    and pickup < dropoff and (pickup > 0 or dropoff < last);
  instant := r.instant_book;

  insert into public.bookings (id, ride_id, guest_id, guest_name, seats, pay_method, status, pay_status,
    message, pickup_idx, dropoff_idx, fare_per_seat, expires_at, via_request)
  values (
    app.pick_id(p->>'id', 'bk'),
    r.id, me, coalesce(nullif(prof.name, ''), 'Guest'), seats,
    coalesce(p->>'payMethod', 'bkash'),
    case when instant then 'accepted' else 'pending' end,
    case when instant then 'held' else 'unpaid' end,
    nullif(app.censor(btrim(coalesce(p->>'message', ''))), ''),
    case when is_segment then pickup end,
    case when is_segment then dropoff end,
    case when is_segment then app.segment_fare(r, pickup, dropoff) end,
    case when instant then null else least(now() + interval '12 hours', r.departure) end,
    not instant
  )
  returning * into b;
  perform app.notify(r.driver_id, 'requestNew', b.id, r.id);
  return b;
end $$;
