-- Launch hardening.
-- 1. Driver review. Until now a driver became "NID-verified" the moment they
--    typed an NID into the app. Now DeshRide checks each new driver first:
--    their rides are hidden from riders until the driver is approved with
--    app.review_driver() (run it from the SQL Editor; see docs/backend.md).
--    Turn the gate off with:
--      update app.settings set value = 'false' where key = 'require_driver_review';
-- 2. A trip can only be marked completed once it has left. Before, a driver
--    could "complete" a ride days early, collect points, unlock Instant Book
--    and, with live payments, release fares for a trip that never happened.
-- 3. The phone badge is the app's claim, not a checked fact, until SMS codes
--    come from a real SMS provider; the server no longer lets a client mark
--    its own NID as verified.

create table if not exists app.settings (
  key text primary key,
  value jsonb not null
);
insert into app.settings (key, value) values ('require_driver_review', 'true')
  on conflict (key) do nothing;
revoke all on app.settings from public, authenticated, anon;

create or replace function app.setting_on(k text) returns boolean
language sql stable security definer set search_path = public, app as $$
  select coalesce((select value = 'true'::jsonb from app.settings where key = k), false)
$$;

-- Whether riders may see and book this driver's rides.
create or replace function app.driver_listed(driver text) returns boolean
language sql stable security definer set search_path = public, app as $$
  select not app.setting_on('require_driver_review')
    or coalesce((select verified_nid from public.profiles where id = driver), false)
$$;

-- Avoids a policy loop: bookings' policy already reads rides.
create or replace function app.has_booking_on(ride text, who text) returns boolean
language sql stable security definer set search_path = public, app as $$
  select exists (select 1 from public.bookings where ride_id = ride and guest_id = who)
$$;

grant execute on function app.setting_on(text), app.driver_listed(text), app.has_booking_on(text, text) to authenticated;

-- Riders see a ride when its driver is approved (or they already booked it).
drop policy if exists rides_read on public.rides;
create policy rides_read on public.rides for select to authenticated
  using (
    driver_id = app.current_user_id()
    or (
      not app.is_blocked_between(app.current_user_id(), driver_id)
      and (app.driver_listed(driver_id) or app.has_booking_on(id, app.current_user_id()))
    )
  );

-- The client can no longer approve itself: verified_nid is kept as it was
-- and only app.review_driver() changes it.
create or replace function public.upsert_my_profile(p jsonb) returns public.profiles
language plpgsql volatile security definer set search_path = public, app as $$
declare
  me text := app.require_user();
  drv jsonb := p->'driver';
  row public.profiles;
begin
  insert into public.profiles as pr (id, name, photo, bio, prefs, verified_phone, verified_nid, is_driver, member_since)
  values (
    me,
    left(coalesce(p->>'name', ''), 80),
    p->>'photo',
    nullif(left(app.censor(coalesce(p->>'bio', '')), 200), ''),
    p->'prefs',
    coalesce((p->'verified'->>'phone')::boolean, false),
    false,
    drv is not null,
    coalesce((p->>'memberSince')::timestamptz, now())
  )
  on conflict (id) do update set
    name = excluded.name,
    photo = excluded.photo,
    bio = excluded.bio,
    prefs = excluded.prefs,
    verified_phone = excluded.verified_phone,
    is_driver = pr.is_driver or excluded.is_driver,
    updated_at = now()
  returning * into row;

  insert into public.profiles_private as pp (id, phone, driver)
  values (me, nullif(p->>'phone', ''), drv)
  on conflict (id) do update set
    phone = excluded.phone,
    driver = coalesce(excluded.driver, pp.driver),
    updated_at = now();
  return row;
end $$;

-- Refuse bookings and seat offers for drivers who aren't approved yet, and
-- hold back route alerts for their rides (sent on approval instead).
create or replace function app.guard_unlisted_booking() returns trigger
language plpgsql security definer set search_path = public, app as $$
begin
  if not app.driver_listed((select driver_id from public.rides where id = new.ride_id)) then
    raise exception 'Ride not found';
  end if;
  return new;
end $$;
drop trigger if exists guard_unlisted on public.bookings;
create trigger guard_unlisted before insert on public.bookings
  for each row execute function app.guard_unlisted_booking();

create or replace function app.guard_unlisted_offer() returns trigger
language plpgsql security definer set search_path = public, app as $$
begin
  if not app.driver_listed(new.driver_id) then
    raise exception 'Your driver profile is still being checked.';
  end if;
  return new;
end $$;
drop trigger if exists guard_unlisted on public.ride_request_offers;
create trigger guard_unlisted before insert on public.ride_request_offers
  for each row execute function app.guard_unlisted_offer();

create or replace function app.hold_unlisted_alerts() returns trigger
language plpgsql security definer set search_path = public, app as $$
begin
  if new.kind = 'alertMatch' and new.ride_id is not null
     and not app.driver_listed((select driver_id from public.rides where id = new.ride_id)) then
    return null;
  end if;
  return new;
end $$;
drop trigger if exists hold_unlisted_alerts on public.notifications;
create trigger hold_unlisted_alerts before insert on public.notifications
  for each row execute function app.hold_unlisted_alerts();

-- A trip is marked completed only after it has left.
create or replace function app.guard_early_completion() returns trigger
language plpgsql security definer set search_path = public, app as $$
begin
  if new.status = 'completed' and old.status <> 'completed' and new.departure > now() then
    raise exception 'This trip hasn''t started yet.';
  end if;
  return new;
end $$;
drop trigger if exists guard_early_completion on public.rides;
create trigger guard_early_completion before update of status on public.rides
  for each row execute function app.guard_early_completion();

-- Drivers waiting for a check, newest first. Read it in the SQL Editor:
--   select * from app.driver_review_queue;
create or replace view app.driver_review_queue as
  select p.id, p.name, pp.phone,
    pp.driver->>'ownerNid' as owner_nid,
    coalesce((pp.driver->>'ownerIsDriver')::boolean, true) as owner_drives,
    pp.driver->>'driverNid' as driver_nid,
    pp.driver->>'plate' as plate,
    pp.driver->>'carColor' as car_color,
    (pp.driver ? 'carPhoto') as has_car_photo,
    (select count(*) from public.rides r where r.driver_id = p.id and r.status = 'active' and r.departure > now()) as upcoming_rides,
    p.updated_at
  from public.profiles p join public.profiles_private pp on pp.id = p.id
  where p.is_driver and not p.verified_nid
  order by p.updated_at desc;
revoke all on app.driver_review_queue from public, authenticated, anon;

-- Approve (or withdraw approval from) a driver after checking their NID and
-- plate. Approval marks their rides verified, makes them visible, tells the
-- driver, and sends the route alerts that were held back.
--   select app.review_driver('<driver id>', true);
create or replace function app.review_driver(uid text, approve boolean) returns text
language plpgsql volatile security definer set search_path = public, app as $$
declare r public.rides; a public.ride_alerts; n int := 0;
begin
  update public.profiles set verified_nid = approve, updated_at = now() where id = uid and is_driver;
  if not found then raise exception 'No driver with id %', uid; end if;
  update public.rides set driver = driver || jsonb_build_object('verified', approve)
    where driver_id = uid;
  perform app.notify(uid, case when approve then 'driverApproved' else 'driverNotApproved' end);
  if approve then
    for r in select * from public.rides x where x.driver_id = uid and x.status = 'active' and x.departure > now() loop
      n := n + 1;
      for a in select * from public.ride_alerts where user_id <> uid loop
        if app.route_indices(r, a.from_district, a.to_district) is not null
           and not app.is_blocked_between(uid, a.user_id) then
          perform app.notify(a.user_id, 'alertMatch', null, r.id);
        end if;
      end loop;
    end loop;
  end if;
  return case when approve then format('approved; %s upcoming ride(s) now visible', n) else 'approval withdrawn' end;
end $$;
revoke all on function app.review_driver(text, boolean) from public, authenticated, anon;

-- Drivers who were "verified" by the old self-approval keep their status
-- only if a person reviews them: reset everyone except the demo drivers.
-- (Run once; app.settings marks that it has happened.)
do $$ begin
  if not exists (select 1 from app.settings where key = 'self_approval_reset') then
    update public.profiles set verified_nid = false where id not like 'drv-%';
    update public.rides set driver = driver || '{"verified": false}'::jsonb where driver_id not like 'drv-%';
    insert into app.settings (key, value) values ('self_approval_reset', 'true');
  end if;
end $$;

-- What the app shows a driver about their review:
--   'none' (not a driver), 'pending', 'approved', or 'listed' (gate off).
create or replace function public.my_driver_status() returns text
language sql stable security definer set search_path = public, app as $$
  select case
    when not coalesce(p.is_driver, false) then 'none'
    when p.verified_nid then 'approved'
    when not app.setting_on('require_driver_review') then 'listed'
    else 'pending'
  end
  from (select app.require_user() as me) m
  left join public.profiles p on p.id = m.me
$$;
revoke all on function public.my_driver_status() from public;
grant execute on function public.my_driver_status() to authenticated;
