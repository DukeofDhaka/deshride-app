# Play Console answers: App content, Data safety, production access

Answers for the forms under **Policy → App content**, matching what the app
does as of the cash beta. Update this file if a feature changes what is collected.

## Data safety

**Does your app collect or share any of the required user data types?** Yes.
**Is all user data encrypted in transit?** Yes (HTTPS to Supabase).
**Do you provide a way for users to request that their data is deleted?** Yes:
in the app (Profile → Delete account) and by email, described at the privacy
policy URL.

Nothing is **shared** with third parties (Supabase is a service provider
processing data for us, which Play does not count as sharing).

| Data type (Play's names) | Collected | Required? | Purposes | Notes |
|---|---|---|---|---|
| Personal info → Name | Yes | Required | App functionality, Account management | Shown to matched users |
| Personal info → Phone number | Yes | Required | App functionality, Account management, Fraud prevention/security | Never shown to other users |
| Personal info → Other info | Yes | Optional (drivers only) | Fraud prevention/security | National ID numbers, number plate |
| Location → Approximate location | Yes | Optional | App functionality | Pickup/drop-off points the user picks; device location only on the phone to suggest the nearest area |
| Location → Precise location | No (not stored) | — | — | Device GPS is read on the phone only and not sent; if Play's review disagrees, declare it as Optional / App functionality |
| Messages → Other in-app messages | Yes | Optional | App functionality, Fraud prevention/security | Chat between matched driver and rider |
| Photos and videos → Photos | Yes | Optional | App functionality | Profile photo, car photo |
| App activity → Other user-generated content | Yes | Optional | App functionality | Rides, bookings, reviews, reports |
| Financial info | **No** | — | — | Cash at pickup; no payment details collected |

Data is **not** processed ephemerally only (it is stored), and none of it is
used for advertising or analytics.

## Other App content declarations
- **Privacy policy:** `https://dukeofdhaka.github.io/deshride-app/privacy.html`
- **Ads:** No ads.
- **App access:** Parts of the app need sign-up. Give reviewers instructions:
  "Tap Sign up, enter any name and a Bangladeshi number such as 01700000000;
  the 6-digit code is shown on screen during the beta."
- **Target audience:** 18 and over.
- **Content rating:** see `listing.md` (users interact: yes).
- **News app:** No. **Government app:** No. **Financial features:** None.
- **Health:** No.

## Applying for production (after the 14-day closed test)
Play asks three groups of questions. Draft answers; replace the bracketed parts
with what actually happened in your test.

1. **About your closed test**
   - *How did you recruit testers?* Friends, family and colleagues who travel
     between cities, plus [groups / where].
   - *How easy was it to recruit testers?* [Neither easy nor difficult]
   - *Describe the engagement you received from testers:* Testers posted rides,
     searched routes and booked seats, and used chat on accepted bookings.
     [N] rides were posted and [N] bookings made.
   - *Summarise the feedback and how you collected it:* Through a WhatsApp group
     and in person. Main points: [list]. We fixed [list] in versions [x–y].
2. **About your app**
   - *Intended audience:* Adults in Bangladesh who travel between districts, as
     drivers sharing fuel costs or riders looking for a seat.
   - *How does your app provide value?* It fills empty seats on trips people are
     already making, cheaper than a rented car and more flexible than buses,
     with verified drivers, reviews and in-app chat.
   - *Expected installs in the first year:* [e.g. 1,000–10,000]
3. **Production readiness**
   - *What changes did you make based on the closed test?* [list]
   - *How did you decide the app is ready?* All core flows were used end to
     end by testers on real devices without blocking issues.
