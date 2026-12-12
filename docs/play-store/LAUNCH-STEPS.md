# Getting DeshRide onto Google Play: what you (Duke) need to do

Everything in the code is ready for a **closed beta**. The steps below need
your accounts, money, identity or judgment, so only you can do them. They are
in the order to do them. Details for several steps are in the other files in
this folder and in `docs/backend.md`.

Checked against Google's rules in December 2026:
- **Testers:** personal developer accounts made after 13 Nov 2023 must run a
  closed test with **at least 12 testers opted in for 14 days in a row**
  before they can apply for production.
  ([Play Console help](https://support.google.com/googleplay/android-developer/answer/14151465))
- **Target API:** new apps must target Android 16 (API 36). DeshRide already
  does (`android/variables.gradle`).
  ([target API rules](https://support.google.com/googleplay/android-developer/answer/11926878))

## Week 1: accounts and the backend (about 2 hours, US$25)

1. **Merge the pull request.** Do this after you've checked it on your phone
   (download the APK from the PR's "Build Android APK" run).
2. **Make the Supabase project.** Follow `docs/backend.md` → *Set up a free
   project*: Singapore region, turn on anonymous sign-ins and pg_cron, paste
   `supabase/setup-all.sql`. **Don't** paste `seed.sql`; that file adds the
   demo drivers.
   - Under **Authentication → Rate limits**, raise *anonymous sign-ins per
     hour per IP* from 30 to about 300. Many Bangladeshi mobile users share
     one public IP (carrier NAT), and at 30 a busy evening would lock people out.
3. **Pick a support email** you will actually read. Put it in
   `public/privacy.html` in place of `CONTACT_EMAIL` (4 places), or tell
   Claude and it will do it.
4. **Create the Play developer account** at
   <https://play.google.com/console/signup>. A *personal* account costs
   US$25 and needs ID verification, which can take a few days.
   - An *organisation* account skips the 12-tester rule but needs a
     D-U-N-S number for a registered company (see
     `docs/feasibility/01-regulatory-landscape.md` for company setup). For a
     beta, personal is fine.
5. **Make the upload key** and **add the GitHub secrets.** Both are in
   `docs/play-store/release.md`, which lists the six secrets, including
   `SUPABASE_URL` and `SUPABASE_ANON_KEY` from step 2.

## Week 1: the store listing (about 2 hours)

6. In Play Console: **Create app** → name *DeshRide*, default language
   Bangla, *App*, *Free*.
7. **Store listing:** copy the Bangla and English text from
   `docs/play-store/listing.md`. You also need:
   - a 512×512 icon, which can be cut from `assets/`;
   - a 1024×500 feature graphic;
   - at least 2 phone screenshots. Take them from the beta APK on your own
     phone, in Bangla, after posting a real ride. Don't use the demo drivers.
8. **Privacy policy URL:** the GitHub Pages address of `privacy.html`
   (`https://dukeofdhaka.github.io/deshride-app/privacy.html` once Pages
   deploys from `main`). Open it signed-out to check it loads.
9. **App content** forms: answers are in `docs/play-store/data-safety.md`.
   They cover Data safety, account deletion, ads (none), content rating and
   target audience (18+).
   - Drivers' NID numbers are declared there as *Personal info → Other info*.
     The driver review means the DeshRide team views them; the privacy
     policy now says so.

## Weeks 1–3: closed test with 12+ people (14 days minimum)

10. **Build the release:** GitHub → Actions → *Build Play release bundle* →
    Run workflow → version `0.1.0`. Download the `.aab` artifact.
11. Play Console → **Testing → Closed testing** → create a track, add testers
    by email (a Google Group is easiest), upload the `.aab`, roll out.
12. **Recruit at least 15 testers**, so that losing one or two doesn't reset
    the 14 days. Real drivers and riders on one corridor are ideal: see
    `docs/beta-pilot.md` for the one-corridor plan and the checks to do.
    Ask them to open the app several times, not just install it. Reviewers
    have rejected tests with near-zero use.
13. **Approve each driver** who signs up (`docs/backend.md` → *Approving
    drivers*). Until you do, riders can't see their rides.
14. Fix what testers report and upload new builds to the same track; the
    14 days keep counting.

## Week 3+: production

15. Play Console → **Apply for production access** (Dashboard). You'll be
    asked about the test, so keep notes. Draft answers are in
    `data-safety.md`. Google's review usually takes a few days.
16. **Production release:** promote the tested build, roll out to
    Bangladesh only at first.

## Before real money or wide launch (not needed for the beta)

These need contracts or money and change the app's promises, so they are
separate decisions for you:

- **Real SMS codes.** Sign-up currently shows the 6-digit code on screen,
  because there is no SMS provider yet. Before a public launch, connect a
  BTRC-enlisted SMS provider (SSL Wireless, Alpha SMS, etc.) through Supabase
  phone auth (about ৳0.25–0.35 per SMS). Then "phone verified" means
  something. The app code change is small; ask Claude when you have the
  account.
- **In-app payments (bKash/Nagad escrow).** The beta is cash at pickup. The
  escrow flow is built and switched off (`VITE_PAYMENTS_LIVE`). Turning it on
  needs a merchant account with a payment aggregator (SSLCommerz, ShurjoPay,
  or bKash PGW) and a trade licence. See
  `docs/feasibility/05-escrow-payments-architecture.md`.
- **Company and regulation.** Carpooling sits near BRTA's ride-sharing
  guideline. Read `docs/feasibility/01-regulatory-landscape.md` and talk to a
  Bangladeshi lawyer before taking a commission.
- **Supabase paid plan (US$25/month)** once real people depend on it. The
  free plan pauses after 7 idle days and has no backups.
- **Push notifications** (Firebase Cloud Messaging). Today notifications only
  show inside the app.

## What's already done in the code

- Targets Android 16 (API 36); signed release bundles are built by CI.
- Cash-only beta wording everywhere: no escrow or refund promises (a test
  guards this).
- Account deletion in the app (Play requirement for apps with sign-up).
- Privacy policy in Bangla and English; listing text; Data safety answers.
- Driver review before rides are shown; phone numbers hidden in chat.
- Sync that survives bad connections: nothing typed is lost, and no fake
  drivers ever appear on a real phone.
- End-to-end tests of the full rider and driver journey on two phones against
  a real Supabase stack (`e2e/README.md`).
