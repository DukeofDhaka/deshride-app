# DeshRide

**Intercity carpooling for Bangladesh, inspired by Poparide.** One app, both roles:
drivers post the trip they're already making (any pickup and drop-off in the country —
all 64 districts, or a pin dropped straight on the map), travellers request the empty
seats, the driver approves who rides.

**Payments are escrow-shaped:** the fare is collected via bKash, Nagad or card when
the driver accepts, held, and released to the driver only after the trip completes —
the pattern Bangladesh Bank's Digital Commerce rules already mandate (see
`docs/feasibility/05-escrow-payments-architecture.md`).

## Current state

The full product loop works end to end: post → search → request → accept into escrow → chat → complete → release payment. It runs in one of two modes:

- **On-device demo mode** (no setup). Data lives on the phone through `src/lib/store.ts`.
- **Shared mode** (Supabase). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` and every phone shares rides, bookings, chat and notifications. The server enforces the rules: seat counts, blocks, refunds, and hiding contact details in chat. Setup takes about 10 minutes on Supabase's free plan, and the database stays plain Postgres so it can move to AWS later. See [`docs/backend.md`](docs/backend.md).

Payments are still simulated: escrow states are enforced, but no money moves yet.

## What riders and drivers can do

- **Search** any route in Bangladesh, including pickups and drop-offs at a
  stopover, which pay a distance-based share of the fare. Search by date and
  seat count, filter to Instant Book, and set a **ride alert** for a route.
- **Seat requests:** riders post "I need 2 seats Dhaka → Rajshahi on
  Friday" and drivers on that route can offer a ride.
- **Trip page:** every booking has one page for its whole life — the
  confirmation right after booking, a four-step status tracker, chat, share
  trip and 999, cancellation with the refund shown first, and rating the
  driver once the trip is done. My rides splits into Riding and Driving, and
  the home screen pins your next trip.
- **Book:** use Instant Book or send a request. A driver has 12 hours (or until
  departure, if sooner) to answer before the request expires. Riders pay with
  bKash, Nagad or card into escrow, and every booking gets a receipt.
- **Trust:**
  - NID-verified drivers, with profile photos, bios and travel preferences
  - reviews in both directions, response rate and cancellation history
  - no-show reports, so a driver no-show is refunded in full
  - report and block
  - "Share trip" and one-tap 999 once a seat is confirmed
- **Drive:** post one ride, a return trip or a repeating series (for example
  every Thursday), manage requests, and track earnings after DeshRide's 12% fee.
- **Notifications** for requests, confirmations, reminders and alerts. They are
  in-app for now; push needs the backend.
- Bangla first, with a full English toggle.

## Run locally

Use Node.js 22.13 or later in the Node 22 line (the same major as CI).

```bash
npm ci
npm run dev
```

Then open the local URL shown in the terminal.

## Android app (Capacitor)

The same codebase ships as an Android app (`android/` project, app id
`com.deshride.app`). CI builds a debug APK on every push — grab it from the
repository's Actions tab ("Build Android APK" → `deshride-debug-apk` artifact).
To build locally with Android Studio:

```bash
npm run build
npx cap sync android
npx cap open android   # then Run ▶ or Build > Build APK
```

## Feasibility research

Bangladesh launch research lives in `docs/feasibility/`:

1. `01-regulatory-landscape.md` — BRTA, company setup, VAT, PDPO 2025
2. `02-market-competition-unit-economics.md` — pricing, driver math, competitors
3. `03-android-launch-and-payments.md` — Play Store, SMS/NID, payment rails
4. `04-verdict-and-roadmap.md` — go/no-go verdict and phased launch plan
5. `05-escrow-payments-architecture.md` — hold-and-release payments design

## Deployment

- GitHub Pages workflow in `.github/workflows/deploy-pages.yml` (runs on `main`).
- Android APK workflow in `.github/workflows/android-apk.yml`.
- Standard Vite SPA — also deployable to Vercel as-is.
