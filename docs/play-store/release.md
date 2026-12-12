# Releasing DeshRide to Google Play

## One-time setup (Duke)

1. **Play Console account.** Create a *personal* developer account at
   <https://play.google.com/console/signup>. One-time US$25 fee plus ID
   verification. Personal accounts must run a closed test with at least
   12 testers opted in for 14 days in a row before production access.
2. **Upload key.** Run this once on your own computer (needs Java; Android
   Studio includes it) and keep the file and passwords somewhere safe:
   ```bash
   keytool -genkeypair -v -keystore deshride-upload.jks -alias upload \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
   With Play App Signing (the default), Google holds the real signing key and
   this is only the *upload* key. If you lose it, Google can reset it.
3. **Repository secrets.** In GitHub → Settings → Secrets and variables →
   Actions, add:
   | Secret | Value |
   |---|---|
   | `UPLOAD_KEYSTORE_BASE64` | output of `base64 -i deshride-upload.jks` (macOS) or `base64 -w0 deshride-upload.jks` (Linux) |
   | `UPLOAD_KEYSTORE_PASSWORD` | the keystore password |
   | `UPLOAD_KEY_ALIAS` | `upload` |
   | `UPLOAD_KEY_PASSWORD` | the key password (same as keystore if you pressed Enter) |
   | `SUPABASE_URL`, `SUPABASE_ANON_KEY` | from your Supabase project, see `docs/backend.md` |

## Each release

1. GitHub → Actions → **Build Play release bundle** → Run workflow, enter a
   version such as `0.1.0`.
2. Download the `deshride-release-aab-…` artifact and unzip it.
3. Play Console → your app → Testing → Closed testing → Create release →
   upload `app-release.aab`.

The workflow refuses to build without the keystore and Supabase secrets, so a
Play build is never unsigned or stuck in single-phone demo mode. Each run
gets a higher version code automatically.
