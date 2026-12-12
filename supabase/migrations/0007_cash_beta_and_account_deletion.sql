-- Cash beta and account deletion.
-- 1. Riders can book with pay_method 'cash' (paid to the driver at pickup)
--    while no payment gateway is connected.
-- 2. delete_my_account(): Google Play requires apps with sign-up to let people
--    delete their account from inside the app.

alter table public.bookings drop constraint if exists bookings_pay_method_check;
alter table public.bookings add constraint bookings_pay_method_check
  check (pay_method in ('bkash', 'nagad', 'card', 'cash'));

-- Cancels what is still ahead (so riders and drivers are told), removes
-- private details and alerts, and anonymises the rest. Past bookings, reviews
-- and safety reports stay, attached to "Deleted user", so other people's
-- history and open reports still make sense.
create or replace function public.delete_my_account() returns void
language plpgsql volatile security definer set search_path = public, app as $$
declare me text := app.require_user(); rid text; bid text;
begin
  for rid in select id from public.rides
    where driver_id = me and status = 'active' and departure > now() loop
    perform public.cancel_ride(rid);
  end loop;
  for bid in select b.id from public.bookings b join public.rides r on r.id = b.ride_id
    where b.guest_id = me and b.status in ('pending', 'accepted') and r.departure > now() loop
    perform public.cancel_my_booking(bid);
  end loop;

  delete from public.profiles_private where id = me;
  delete from public.ride_alerts where user_id = me;
  delete from public.notifications where user_id = me;
  update public.ride_requests set status = 'closed', rider_name = 'Deleted user', note = null
    where rider_id = me;
  update public.profiles set name = 'Deleted user', photo = null, bio = null, prefs = null,
    verified_phone = false, verified_nid = false, is_driver = false, updated_at = now()
    where id = me;
  update public.rides set driver = coalesce(driver, '{}'::jsonb)
      || jsonb_build_object('name', 'Deleted user', 'plate', null, 'bio', null, 'prefs', null, 'photo', null)
    where driver_id = me;
  update public.bookings set guest_name = 'Deleted user', message = null where guest_id = me;
  update public.messages set sender_name = 'Deleted user', text = '[deleted]' where sender_id = me;
  update public.blocks set target_name = 'Deleted user' where target_id = me;

  -- Remove the sign-in itself. auth.users exists on Supabase, not in the
  -- plain-Postgres test database.
  if to_regclass('auth.users') is not null then
    execute 'delete from auth.users where id::text = $1' using me;
  end if;
end $$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
