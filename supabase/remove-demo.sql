-- Removes the demo rides and demo drivers that supabase/seed.sql adds.
-- Run once in Supabase → SQL Editor before real riders use a project that was
-- set up with the demo data. Safe to run again.

delete from public.notifications where ride_id like 'ride-seed-%';
delete from public.messages where booking_id in (select id from public.bookings where ride_id like 'ride-seed-%');
delete from public.ride_request_offers where ride_id like 'ride-seed-%';
delete from public.bookings where ride_id like 'ride-seed-%';
delete from public.rides where id like 'ride-seed-%';
-- The demo driver profiles stay (other tables may point at them) but with no
-- rides they appear nowhere in the app.
