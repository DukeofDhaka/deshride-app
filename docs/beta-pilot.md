# DeshRide cash beta: pilot and release gates

This is a proposal for the cash beta, not a claim that the beta is ready.
The Play Store beta changes are tracked in PR #11. Use a staging Supabase
project and test accounts; never rehearse deletion against real users.

## What to verify before inviting riders

| Gate | Evidence to capture |
|---|---|
| Two-device booking | A driver posts one seat; two riders request it. One is confirmed, the other gets a clear result, and the seat count matches after both phones reload. Cancel and rebook the freed seat. |
| Cash at pickup | Check the ride details, booking form, notifications, receipt/history, cancellation and completion on both roles in Bangla and English. Show payment at pickup, not money held, refunds or an in-app payout. Test the cash wording on a real device, not just in the test suite. |
| Account lifecycle | Delete a staging rider and a staging driver with upcoming bookings. Verify sign-out, the other party's cancellation notice and that the deleted account cannot sign in again with its former session. Open the published deletion/support instructions in a signed-out browser. |
| Authentication | Confirm a real beta sign-in method, not an on-screen demo code. Test code resend and expired-code recovery using staging accounts. |
| Install and update | Install the signed beta on a clean Android device, upgrade from the previous beta if one exists, and verify first launch, network recovery, and the expected backend. A successful web build is not evidence of an installable release. |
| Privacy and support | Remove the placeholder support address. Use a monitored contact and confirm that the store listing, privacy page and in-app behavior agree before inviting people. |

Record the commit, build, test device/OS, language and outcome. Preserving
a screenshot is optional; keep phone numbers and other private data out of it.

## A known device-timezone case to add to the smoke test

The ride form on the reviewed main/beta snapshots parses the entered date and
time in the device's zone (see `src/pages/PostRidePage.tsx`). For the same
fictional Dhaka departure, 15 Jan 2027 at 07:00, parsing in Bangladesh stores
01:00 UTC while parsing on a Toronto-configured phone stores 12:00 UTC. This is
observable without creating a real ride:

```sh
TZ=Asia/Dhaka node -p 'new Date("2027-01-15T07:00:00").toISOString()'
TZ=America/Toronto node -p 'new Date("2027-01-15T07:00:00").toISOString()'
```

Proposed behavior: label intercity ride time as Bangladesh time everywhere
and use that calendar for posting, return trips, recurring trips, search
dates and trip details. Verify that a Dhaka phone and a phone set to Toronto
show the same local departure for the same ride, including just after
midnight. Don't silently reinterpret existing stored rides.

## One-corridor pilot

1. **Start where you already have drivers.** Pick one direction and two
   departure windows that real drivers already travel. Confirm opted-in
   drivers before inviting riders; don't seed fake supply into a real pilot.
2. **Give both sides one clear pickup point.** Try a landmark and a short
   bilingual meetup instruction in the existing trip screen before adding
   tracking. Ask whether each party found the other without calling support.
3. **Use existing ride requests to see unmet demand.** At the end of the
   week, count route searches or ride requests with no match, requests
   confirmed, confirmed trips completed, and support/no-show cases. Start
   with a small manual tally of counts, not new user tracking. Keep the
   denominator beside each count.
4. **Make the next decision from the results.** If demand is there but
   matching is poor, recruit drivers for the missed departure windows.
   If bookings are confirmed but trips fail, fix pickup and cancellation
   clarity before adding routes. Defer payment integrations and rewards
   until repeat ride completion warrants them.

The first bet is reliable matches for one corridor, not national coverage.
