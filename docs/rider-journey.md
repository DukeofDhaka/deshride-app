# Rider journey, end to end

What a passenger does in DeshRide, step by step, and where each step lives. Screenshots of every step are in `docs/screenshots/rider-journey/`.

| # | Step | Screen | Notes |
|---|------|--------|-------|
| 1 | Search by area | Home (`/`) | Pick an area (e.g. Uttara) or a district. The area is kept in the search. |
| 2 | Compare rides | Results (`/results`) | Matching is by district along the route, stopovers included. When searching from an area, each card shows how far the pickup is and results sort by nearest pickup. |
| 3 | Pick a ride | Ride (`/ride/:id`) | Route, driver trust, rules, price for the rider's stretch. Rides that have left show "Bookings closed". |
| 4 | Sign up | `/signup?next=…` | Asked for only when booking. Name and Bangladeshi mobile number, then a 6-digit code. Seats, message and payment choice are kept for the return trip to the ride. |
| 5 | Book or request | Ride | Instant Book confirms at once. Otherwise the driver has 12 hours (or until departure) to answer. |
| 6 | Confirmation | Ride | A banner says what happened and what comes next, with links to chat and My rides. |
| 7 | Notifications | `/notifications` | Request sent, confirmed, declined, expired, trip tomorrow, rate your trip. |
| 8 | Chat | `/chat/:bookingId` | Opens once confirmed. Phone numbers and off-app payment talk are hidden. |
| 9 | My rides | `/rides` | Status, deadline, cancel (with refund rule), receipt, no-show report. |
| 10 | Rate | `/rides` | After the driver marks the trip done, the rider confirms and rates; the fare is released. |
| 11 | Profile | `/profile` | Verification status, travel preferences, alerts, blocked people. Changing the phone number means verifying it again. |

## Demo mode

Without a backend (no Supabase keys) everything runs on one phone. To let one person walk the whole journey:

- The seeded demo rides re-post themselves when their dates pass, so search never goes empty.
- The three demo drivers (Tanim, Mahira, Rafiq) accept a request about 20 seconds after it is sent and mark the trip done 30 minutes after arrival.
- The SMS code is shown on screen, since there is no SMS gateway yet.

## Still to do for launch

- Real SMS codes: Supabase phone auth with a Bangladeshi SMS provider. Only `SignupPage` changes.
- Shared mode: the server's demo drivers don't answer requests yet; the same rule belongs in `app.sweep_lifecycle`.
