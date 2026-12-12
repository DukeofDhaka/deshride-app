# Two-phone end-to-end tests

These drive the real app in two (or three) separate browser profiles, each
one standing in for a phone, against a real Supabase stack on your machine.
They catch what unit tests can't: live updates between phones, server rules,
sign-in and sync timing.

| Script | What it checks |
|---|---|
| `two-phones.cjs` | Driver signs up, posts a ride, waits for the ID check; you (as admin) approve; a rider finds it, requests 2 seats; the driver accepts and the rider sees it live; chat both ways with phone numbers hidden; a second rider is declined; the trip can't be completed before departure, then is; both rate each other; a cancelled ride notifies its rider. |
| `offline-start.cjs` | The app opens with the server unreachable: no demo drivers, an offline banner, the sign-up waits on the phone and reaches the server once the connection is back. |

## Run them

Needs Docker, Node 22 and `psql`.

```bash
npx supabase@2.121.0 start          # first time pulls the images (a few minutes)
VITE_SUPABASE_URL=http://127.0.0.1:54321 \
VITE_SUPABASE_ANON_KEY=<anon key printed by "supabase status"> \
  npx vite --port 5173 &
node e2e/two-phones.cjs
node e2e/offline-start.cjs
```

Screenshots of each step land in `e2e/screenshots/` (not committed). The
scripts use Playwright from the environment (`npm i -g playwright` and
`npx playwright install chromium` if you don't have it) and change the local
database directly for two things a person would otherwise do: approving the
driver (`app.review_driver`, as in `docs/backend.md`) and moving the trip's
departure into the past so it can be completed.

Local Supabase allows 30 anonymous sign-ins per hour; each `two-phones` run
uses three. Run `npx supabase@2.121.0 db reset` for a clean database.
