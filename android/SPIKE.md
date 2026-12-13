# Capacitor login-bridge spike (debug APK)

Goal: prove the on-device bridge — Atlas opens the UPES portal login in a
WebView, the student signs in themselves (reCAPTCHA included), the app
captures the attendance JSON the portal page loads, and hands it to
`window.AtlasUpesSync.importPayloads` in the local Atlas app.

## Privacy rules (hard limits)

- The spike never reads, stores, logs, or transmits the password, cookies,
  or tokens. It does not touch form fields, `document.cookie`, or storage.
- Captured JSON exists only in memory on the device. Nothing is uploaded,
  nothing is written to disk by the bridge, and no real captured JSON is
  ever committed to this repo (tests use synthetic fixtures only).
- The injected fetch/XHR tee only copies response bodies whose URLs mention
  attendance/timetable/dropdown, and the native side keeps only bodies
  shaped like the three known payloads. Faculty names and student IDs in
  those payloads are stripped by the sync mapper (plan §4.3).

## Build

GitHub Actions workflow `android-spike.yml` (Node 24, Java 21, Android SDK
36 — Capacitor 8.7.1; Capacitor 9 needs SDK 37, which the runner
repository does not carry) builds `app-debug.apk` and uploads it as the
`atlas-spike-debug-apk` artifact on the workflow run. Download it from the
run's Artifacts section.

## Owner test steps

1. Install the debug APK (allow installs from this source). Open Atlas.
2. Atlas itself opens first. Tap **Sign in with MyUPES** — only then does
   the portal login open inside the WebView. Sign in yourself, including
   any reCAPTCHA. Do not type your password anywhere except the portal page.
   (The portal host is in Capacitor's `server.allowNavigation`, so the
   post-login redirect to `/connectportal/user/student/home/dashboard`
   stays inside the WebView instead of opening in the system browser.
   A "‹ Back to Atlas" bar at the top — and the Android back button —
   return to Atlas at any time.)
3. As soon as login is detected, sync starts automatically behind a
   "Syncing your semester…" overlay — no taps, and you do not need to open
   Attendance or Timetable yourself: the bridge reuses the page's own
   session to fetch attendancedropdown, studentattendancesummary (full
   term, all courses), and timetable (term start to today+14 days), then
   imports everything at once and lands on Today. If anything is missing
   after 45 seconds you get "Sync incomplete" with Retry, and your earlier
   data is kept untouched. The Atlas sync screen also shows the dev
   request-shape capture (method, path, header names, body field names —
   never values) for the three endpoints.
4. Reopening the app always lands on Atlas (never straight back into the
   portal). Pull down on Today to refresh manually; sync bars show
   "Last synced <time>", and an expired session shows a sign-in prompt.
5. Check Attendance: for every course, compare Atlas's percentage with
   the portal card's percentage (`TotalPresentPercentageTermWise`). They
   should match within 0.01.
6. Report back, per course: portal % vs Atlas %, plus any condoned counts
   shown. Mismatches are expected to be investigated, especially around
   condoned attendance (see the condoned assumption in `upes-sync.js`).

## If login fails in the WebView — STOP, do not work around it

Report the exact symptom instead: blank page, captcha that never completes
or loops, redirect out to the browser, portal error text (copy the wording,
never credentials), or a crash. Do not try to bypass the captcha, change
the user agent to evade bot checks, or automate the login.

## Known spike limits

- Single WebView flow: portal page first, then the local Atlas page is
  loaded for the import. There is no in-app portal tab yet.
- Endpoint matching is by URL substring + response shape, so it tolerates
  path changes but only captures requests the portal page itself makes.
- Endpoint paths in the browser-snippet fallback (web build) are assumed
  relative paths; the APK bridge does not rely on them.
