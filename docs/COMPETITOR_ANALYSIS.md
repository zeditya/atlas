# Competitor analysis: "UPES Tracker" (tracker.buildpod.tech)

Source: the owner's five screenshots (Dec 2026). Written so the logic agent can understand the target without seeing the site. **Do not visit the site, do not log in anywhere with the owner's credentials, do not try to reverse-engineer its API or copy its code, text, branding or layout.** Atlas learns from the feature list below and builds its own design (see the design brief).

## 1. What it does (observed)

**Login:** the student signs in with their university (MyUPES) credentials. A Terms & Institutional Disclaimer modal must be accepted first (four clauses: independent, non-affiliated student utility; "strictly read-only client-side viewer" using the student's own authenticated session; official portal records always take precedence and calculations are estimates; developers accept zero liability).

**Navigation (sidebar):** Bunks, Home, Schedule, Squad Sync, Course Selection, LMS Portal, Profile, Settings, Install App (PWA), Logout.

**Home:**
- A "today" banner (for example "Weekend Recharge · University Off, no classes scheduled today").
- "Attendance streams" section with a courses count chip ("7 courses").
- One card per course showing: course name, a CORE tag, faculty names, a circular percentage ring (79%, 90%, 76%…), **"Classes attended 46 / 58"**, a status chip ("SAFE BUFFER"), a one-line verdict ("Can safely skip 3 classes", or "At 75% criteria baseline" when the margin is 0), a **"Recent sessions, last 4"** strip of green/red dots, and a **"Check punch logs"** button.

**Class telemetry (punch log) modal:** header with session count (58 sessions) and faculty; three tallies (46 attended, 12 absent, 1 manual mark); then a list of every class: weekday chip, date, faculty, PRESENT/ABSENT badge, **punch time** (for example 16:02), a "Marked manually" tag for manual marks, and one amber ABSENT row that has a punch time (11:01) plus a lock tag **"72H WINDOW CLOSED"** (a late punch that was recorded as absent and can no longer be corrected). Two classes can occur on the same day for the same subject.

**Settings:** daily 7:00 AM email briefing with danger alerts, sent to the student's university email; "Send test email"; **direct device web push** for class cancellations, room changes and attendance drops, with a subscription status and an "Enable device push alerts" button; the danger threshold is shown as synced with the profile.

**Profile:** the full student record pulled from the portal (name, university ID, programme, semester, school, email, phone, date of birth, campus, batch, status) and a **target attendance selector (70 / 75 / 80 / 85 / 90%)** with a slider.

**Not observed in the screenshots:** deadlines/assignments/tests tracking, manual one-tap marking by the student, a way to work without giving credentials, offline use, data export. (Absence in screenshots is not proof of absence in the product.)

## 2. Observations and inferences

- **Its numbers match Atlas's formula.** For six visible courses the "can safely skip" values equal `floor(attended/0.75 - held)`: 46/58 → 3, 61/77 → 4, 28/31 → 6, 31/40 → 1, 41/54 → 0 ("at baseline"), 35/45 → 1. Use these as extra test cases for the attendance engine.
- **The portal exposes per-class data** (date, status, punch time, manual-mark flag), not just percentages. That is why the "paste from portal" route can reach the same richness if the student copies the per-class page (see Phase 1b second parser).
- **Inference (not verified):** daily 7 AM emails and background push alerts cannot run from a closed browser, so its server very likely keeps a credential or login token for each student. That conflicts with the "client-side only" wording in its terms. Atlas must not do this.
- **A correction-window rule probably exists** (72 hours). See COLLEGE_RULES.md "Still unknown".
- It is attendance-centric. Weekly deadlines, tests and assignments (the owner's other big pain point) are not visible in it.

## 3. What Atlas should do about it

**Match (users will expect these):**
- Per-subject card with `attended / held` prominent, a ring or bar, a plain verdict ("You can miss 3 more" / "At the edge"), and a recent-classes strip.
- A per-class log for each subject (date, status, punch time if known, manual-mark flag).
- A configurable target (default 75; keep it per subject-capable).
- A bunk/what-if calculator.
- Installable PWA.

**Beat it (Atlas's real advantages):**
1. **No credentials, ever.** Auto-sync is its strength; trust is its weakness. Atlas's pitch: "Your university password never goes anywhere near us."
2. **Deadlines, tests and assignments** in the same app (the other half of the problem).
3. **One-tap manual marking + honest "unmarked" handling,** works offline and on slow campus Wi-Fi when the portal is down.
4. **Late-punch handling with a correction countdown** ("Late punch in DAA, 41 h left to ask your teacher"), once the owner confirms the window rule.
5. **Privacy:** data stays on the device; optional sync later.

**Skip for now:** Squad Sync, Course Selection, LMS Portal links, push and email briefings (server needed; Phase 7/8 only if students ask).

**Friction gap to close:** typing/pasting setup data is the cost of not using credentials. Reduce it with portal paste (Phase 1b/1c), shareable section timetables (Phase 5) and a one-tap-a-day habit loop (Phase 3).

## 4. Legal/ethical guardrails
- Learn from features; do not copy pixels, copy text, code, or branding.
- Never collect, store or transmit university credentials; never automate a login to the university portal.
- Keep an "Unofficial, not affiliated with the university; the portal is the source of truth" notice (Phase 9).
