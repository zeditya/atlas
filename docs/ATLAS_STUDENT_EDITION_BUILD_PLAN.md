# Atlas Student Edition — Build Instructions for the Coding Agent

> Audience: the AI coding agent working in the `zeditya/atlas` repo.
> Owner: Aditya (BTech CSE student, building this for his college's students).
> Read this whole file before writing any code. Then execute phase by phase.

---

## 0. Ground rules (apply to every phase)

1. **Read first.** Read `README.md`, `PROGRESS.md`, `sw.js`, `manifest.webmanifest`, and skim `index.html` (about 6,200 lines) before changing anything.
2. **One phase at a time.** Finish a phase, run its acceptance checks, update `PROGRESS.md`, commit and push to the **`student-edition` branch** (NOT `main`; GitHub Pages deploys `main`, and real users will be on it; the owner merges to `main` only at milestones), and **tag it** (`v6.0.0-phase0`, `v6.0.0-phase1`, …) so every phase is a rollback point. Never start the next phase with the previous one half-done.
3. **Do not regress existing features.** Tasks, focus timer, sections, kanban, Upcoming/calendar, Grades, backup/import, themes, PWA must keep working. This is additive.
4. **Real users will store real data.** Every schema change needs a migration that is idempotent and non-destructive. Never delete or rewrite a user's existing keys without a backup copy under `atlas.backup.pre-<version>.v1`.
5. **No new runtime dependencies.** Plain JS, no bundler, no framework in this plan. (Exception: Phase 7 may use the Supabase JS client, loaded from an allowed CDN, pinned to an exact version.)
6. **Security habits already in the code, keep them:** escape all user text before `innerHTML` (`escapeHtml`), ids validated with `/^[A-Za-z0-9_-]+$/`, string lengths sliced, imports size-capped, no `eval`/`Function`, API keys never exported.
7. **Test everything pure.** All business logic (dates, attendance math, timetable expansion, share encoding, .ics generation) goes in DOM-free modules with Node tests (see §3). UI code stays thin.
8. **Log your work.** Append a `### v6.x.x — title (date)` entry to `PROGRESS.md` for each phase: what changed, what was verified, known gaps. Be honest about what you did NOT verify.
9. **UI is designed by a different agent.** Visual design lives in `docs/ATLAS_STUDENT_DESIGN_BRIEF.md` and `src/css/student.css` (owned by the UI agent on branch `ui/student-design`). You do NOT invent visual design. Build screens with the `st-` class names and `data-*` attributes defined in §8 of the design brief; until the UI agent's prototypes exist, keep markup clean and unstyled-but-usable. Never edit `src/css/student.css` or `design/**` except to wire real data into markup during an integration pass the owner requests.
10. **If something in this file conflicts with reality in the code, stop and write the conflict in `PROGRESS.md`** rather than guessing silently.

---

## 1. Product definition

**One promise:** *In 10 seconds a student knows: what class is next, whether they are safe on attendance, and what is due this week.*

**Users:** university students (first target: the owner's own college and batch) who:
- must punch an ID card within the **first 10 minutes** of a class or be marked absent,
- are **debarred below 75% attendance** (confirm exact rule, see §11),
- lose track of weekly assignments, tests and the timetable,
- have a slow, glitchy official portal.

**Confirmed college rules (source of truth: `docs/COLLEGE_RULES.md`; read it before Phase 1):** 75% per subject; theory + lab of one subject share one combined percentage; every class counts the same regardless of duration; late punch is not auto-absent (teacher can fix it afterwards); extra/make-up classes count; medical absence is inside the 75% (severe cases may be reviewed to 70%, but plan against 75%).

**What the product is:** a phone-first web app (PWA) with four pillars: **Timetable → Attendance → Deadlines → Grades.**

**Non-goals (do not build):** scraping or logging into the university portal, storing portal credentials, collaboration/chat features, social feeds, a native app, AI features beyond what exists.

**Success metrics for the pilot (Phase 5 alpha):** a classmate can go from opening the link to a correct, useful Today screen in under 3 minutes; they open it on 5+ days out of 7; their attendance numbers match the portal after reconciliation.

---

## 2. Decisions already made (do not relitigate)

| # | Decision | Reason |
|---|----------|--------|
| D1 | **Distribution is by link** (GitHub Pages), not by emailing a single file. Code may now be split into multiple classic `<script src>` files and `.css` files. No ES modules (they fail on `file://`), no bundler. | A single 368 KB file edited by an agent is the main maintainability risk. Classic scripts keep `file://` working when the folder is kept together. |
| D2 | **Strangler refactor.** Leave legacy code in `index.html` alone unless needed. New logic goes into new files under `src/`. Move legacy pieces out only when touching them. | Lowest regression risk. |
| D3 | **Attendance becomes an event log, not two typed counters.** Counts are *computed* from sessions plus an **opening balance** (what the portal already showed when the student started using Atlas). | Enables timetable, corrections, projections. Opening balance is required because students join mid-semester. |
| D4 | **Local-first stays** until Phase 7. Accounts/sync are added later and are optional. | Ship early, learn from real use. |
| D5 | **Two UI modes:** `student` (new default for new profiles) and `classic` (today's UI, unchanged). **Classic mode is frozen: no new features, only fixes for data-loss bugs.** *(Superseded by D9 — student-only.)* | Keeps existing features without cluttering the student experience or eating development time. |
| D6 | Device-local time is used for everything. Dates are `"YYYY-MM-DD"` strings. Weekday numbering is **Mon=0 … Sun=6**. | Simple, avoids timezone bugs for a single-country user base. |
| D7 | **LMS / Moodle sync is deferred to V2.** Out of scope for V1 except an optional external link to `lms.upes.ac.in`. | V1's pain point is attendance + deadlines; LMS integration is a separate, larger surface. |
| D8 | **Primary onboarding is UPES Portal JSON sync**, running on-device: inside a Capacitor WebView on Android, and via JSON/bookmarklet import on desktop web. Manual setup and shareable links remain the offline fallback. Atlas never stores portal credentials; it maps the student's own synced JSON into `atlas.academic.v1` (see §4.3) and strips unused PII (`FacultyNames`, student IDs). | The portal is the source of truth; syncing its JSON beats retyping. On-device mapping keeps the local-first promise (D4). |
| D9 | **Student-only platform.** `data-ui="student"` is locked on boot (saved classic prefs ignored, stored data preserved); Classic mode is retired and archived at tag `v5.3.0-stable`. The shell is the design stylesheet's `.st-shell` layout (desktop `.st-sidebar`, `.st-topbar`, mobile `.st-bottomnav`, `.st-main`) with navigation Today · Attendance · Timetable · Deadlines · Notes · Settings. Classic-only surfaces (Inbox, Upcoming, Board, Grades tab, focus timer/orb/aurora, Ask Atlas) are out of the active UI; their code paths and stored data remain intact underneath for backup/migration safety. | One focused, Notion-like student workspace; maintaining two UIs diluted the product (supersedes D5). |

---

## 3. Repo structure and engineering rules

### 3.1 Target layout (new files only; legacy stays in `index.html`)

```
index.html
sw.js
manifest.webmanifest
icons/
src/
  core/                 # DOM-free, unit-tested, loaded before the legacy script
    dates.js
    academic-schema.js  # load/validate/migrate atlas.academic.v1
    timetable.js        # slot expansion, materialization
    attendance.js       # counts, projection, risk, what-if
    capture.js          # @subject parsing helpers
    share.js            # encode/decode/validate share links
    ics.js              # .ics export
  ui/                   # DOM code for the new screens
    student-shell.js    # student-mode nav + routing hooks
    setup-wizard.js
    timetable-ui.js
    today-ui.js
    attendance-ui.js
    deadlines-ui.js
    sharing-ui.js
  css/
    student.css
tests/
  run-all.js
  dates.test.js
  attendance.test.js
  timetable.test.js
  share.test.js
  ics.test.js
  migration.test.js
  fixtures/
    backup-v5.3.json    # a real v5.3 backup used by migration tests
```

### 3.2 Module pattern (works in browser and Node, no bundler)

```js
(function (root) {
  'use strict';
  const Dates = { /* ... */ };
  if (typeof module !== 'undefined' && module.exports) module.exports = Dates;
  else root.AtlasDates = Dates;
})(typeof window !== 'undefined' ? window : globalThis);
```

Core modules import each other via `require` in Node and via `window.AtlasX` in the browser. Keep a tiny helper at the top of each file: `const Dates = (typeof require === 'function') ? require('./dates.js') : window.AtlasDates;`

### 3.3 Mandatory integration checklist (every new storage key / file)

- [ ] **IndexedDB mirror:** add the new key to the `KEYS` array in the head preload script (currently near line 19 of `index.html`). Keys not in that list are NOT mirrored to IndexedDB and lose durability.
- [ ] **Backup:** extend `buildBackup()` and `applyBackup()` so the new data round-trips. Add a migration test using `tests/fixtures/`.
- [ ] **Service worker:** add every new `src/**` and `icons/**` file to `ASSETS` in `sw.js` and bump `CACHE_VERSION`.
- [ ] **Fix `sw.js` install fragility:** replace `cache.addAll(ASSETS)` with a per-asset `Promise.allSettled(ASSETS.map(a => cache.add(a)))` so one missing file cannot break offline install entirely. Confirm `icons/` is committed.
- [ ] **Test that guards this:** `tests/sw-assets.test.js` parses `index.html` for `<script src>` / `<link href>` and fails if any local file is missing from `sw.js` ASSETS.
- [ ] **Manifest:** update `background_color` / `theme_color` to match the current true-black theme (`#000000`).

### 3.4 Test runner

`node tests/run-all.js` runs every `*.test.js` (plain `assert`, no framework) and exits non-zero on failure. Also run `node --check` on every JS file and on each inline `<script>` block extracted from `index.html`. Commit the tests. (Earlier harnesses lived in `/tmp` and were lost; do not repeat that.)

---

## 4. Data model

New key: **`atlas.academic.v1`** (add to IDB `KEYS`, backup, migrations).

```jsonc
{
  "schemaVersion": 1,
  "policy": {
    "thresholdPct": 75,
    "scope": "subject",            // "subject" | "overall" | "both"
    "punchWindowMin": 10,
    "unmarkedCountsAs": "excluded",// "excluded" | "present"  (see §5.4)
    "latePunchCountsAs": "absent", // "absent" | "present": a late punch is NOT auto-absent at this college; counted as absent until the teacher confirms (see §5.4b)
    "allowExcused": false,         // medical absences count inside the 75% here; hide "Excused" in the UI unless enabled
    "severeCaseThresholdPct": 70,  // INFORMATIONAL ONLY: shown in help text, never used in calculations (see §5.5)
    "safetyBuffer": 2,             // classes of margin considered "comfortable"
    "notes": ""                    // free text, e.g. medical condonation rule
  },
  "term": {
    "id": "t1", "label": "Semester 3",
    "startsOn": "2026-08-03", "endsOn": "2026-12-19",
    "trackingStartsOn": "2026-12-14"   // first day sessions are materialized
  },
  "holidays": [ { "date": "2026-12-25", "label": "Christmas" } ],
  "subjects": [
    {
      "id": "s1", "code": "CSEG3053", "name": "Design and Analysis of Algorithms",
      // No subject-level kind: theory and lab of one subject are ONE subject with ONE combined 75% (docs/COLLEGE_RULES.md)
      "credits": 4, "color": "#0a84ff", "faculty": "",
      "thresholdPct": null,        // per-subject override, null = use policy
      "openingHeld": 28, "openingAttended": 22,  // portal numbers at trackingStartsOn
      "gradesSubjectId": null      // optional link to legacy grades.subjects[].id
    }
  ],
  "slots": [
    {
      "id": "sl1", "subjectId": "s1",
      "weekday": 0,                // Mon=0
      "start": "09:00", "end": "09:50",
      "room": "", "type": "lecture", // "lecture"|"lab"|"tutorial": DISPLAY ONLY, never affects counting
      "periods": 1,                // always 1 at this college (a 2-hour lab = 1 class); hidden in the UI
      "validFrom": "2026-08-03", "validTo": null
    }
  ],
  "sessions": [
    {
      "id": "2026-12-14_sl1",      // DETERMINISTIC: `${date}_${slotId}` (extras use uid())
      "subjectId": "s1", "slotId": "sl1",
      "date": "2026-12-14", "start": "09:00", "end": "09:50",
      "periods": 1,
      "status": "unmarked",        // "present"|"absent"|"late"|"cancelled"|"excused"|"unmarked"
      "reason": null,              // optional: "sick"|"event"|"bunk"|"other"
      "note": "", "markedAt": null, "isExtra": false,
      "updatedAt": 1765555555000
    }
  ],
  "portalSnapshots": [
    { "id": "p1", "subjectId": "s1", "date": "2026-12-20", "held": 40, "attended": 33 }
  ],
  "meta": { "materializedThrough": "2026-12-14", "setupDone": false, "lastBackupAt": null }
}
```

### 4.1 Tasks extension (legacy `atlas.tasks.v2`, additive fields only)

Add to the task schema in `loadTasks()` with safe defaults:

```
subjectId: string|null        // links to academic.subjects[].id
kind: "assignment"|"test"|"quiz"|"lab"|"exam"|"viva"|"project"|"other"  (default "other")
weightPct: number|null        // share of final grade, optional
maxMarks: number|null
submittedAt: number|null      // for assignments; distinct from `done` only if you decide it adds value, otherwise reuse done/completedAt
```

Existing tasks load unchanged (`kind: "other"`, others null). Do not rename or remove existing fields.

### 4.2 Why these choices (so you don't "simplify" them away)

- **Deterministic session ids** (`date_slotId`) prevent duplicate sessions when two devices materialize the same day (matters for Phase 7 sync).
- **Slots are versioned** with `validFrom/validTo`. Editing a timetable mid-term = close the old slot (`validTo = yesterday`) and create a new one. **Past sessions are never recomputed**, because they are materialized into `sessions` and then immutable except by explicit user edit.
- **`periods`** stays in the schema for other colleges but is always 1 here: at this college every class (lecture or lab, any duration) has the same weight. Do not expose it in the UI by default.
- **Opening balance** replaces the legacy `grades.subjects[].attendance {held, attended}` counters. Migration: for each legacy subject with `held > 0`, create an academic subject with `openingHeld/openingAttended` copied from it and set `gradesSubjectId`. Keep the legacy counters untouched (read-only mirror) so Classic mode still works; in Student mode, attendance reads only from the new model.

### 4.3 UPES Portal JSON field mappings (confirmed by the owner)

Primary onboarding (D8) maps two portal payloads into `atlas.academic.v1` via `src/core/upes-sync.js` (Phase 2A: parser + idempotent merge, no UI). Only the fields below are read; everything else — notably `FacultyNames` and any student ID/name fields — is stripped and never stored.

**`attendancedropdown`** (term + modules):
- `CourseFamilyName` — programme/family label (context only; not a subject).
- `TermDropdownDetailsList[]`: `TermCodeId`, `TermCode` (→ `term.label` when empty), `IsCurrentTerm` (select this term), `TermStartDate` (→ `term.startsOn`), `TermEndDate` (→ `term.endsOn`), `ModuleDropdownDetailsList[]`: `ModuleId`, `ModuleName`.
- Each module maps to a subject by `ModuleId`/`ModuleName` (see merge rules below).

**`studentattendancesummary`** (per-session attendance):
- `AttendanceSummary`: `TotalAttendance`, `TotalSessionCount`, `TotalCondonedAttendanceCount` — overall portal totals (used for validation warnings; condoned handling is an explicit, flagged assumption in `upes-sync.js` until the owner confirms its exact meaning).
- `AttendanceInfo[]`: `CourseId`, `CourseName`, `AttendanceDetails[]` with `SessionId`, `SessionDate`, `SessionTime`, `StudentPunchInTime`, `AttendanceStatus`, `SessionType`, `AdditionalDetails.Mode`, `ClassRoom`, `VirtualRoom`, `SessionStatus`.

**Merge rules (Phase 2A):**
- Every `ModuleId`/`CourseId` maps to one unified subject — theory and lab components of the same course are a single subject with one combined 75% (COLLEGE_RULES.md rule 2). Portal ids are remembered on the subject (`portalCourseIds`/`portalModuleIds`) so repeat syncs match instead of duplicating; `SessionType` is display-only.
- Slots/sessions additionally store `room` (`ClassRoom`), `mode` (`AdditionalDetails.Mode`: Class Room / Hybrid / Virtual), and `virtualRoom` (`VirtualRoom` link) where present.
- Per-session records reconcile by `SessionId` first, then by subject+date+start time against materialized sessions; statuses map to present/absent/late/cancelled (an absent record carrying a punch time is a late punch — counted absent by default per college rules, teacher-fixable). Opening balances of pre-existing subjects are never overwritten by a sync; a full downloaded copy is reconciled by Phase 6 portal sync.

---

## 5. Core engine specification

All of this lives in `src/core/*` and is unit-tested.

### 5.1 `dates.js`

`parseKey(str)`, `fmtKey(date)`, `todayKey()`, `addDays(key, n)` (anchor at noon to dodge DST), `weekdayMon0(key)`, `eachDay(fromKey, toKey)` (inclusive), `minutes("HH:MM")`, `isValidKey`, `isValidTime`, `cmpKey`.
Tests: month ends, leap year, Dec→Jan, weekday of known dates, DST-safe `addDays`.

### 5.2 `timetable.js`

- `slotsActiveOn(slots, dateKey)` → slots where `validFrom <= date && (validTo == null || date <= validTo)` and `weekday` matches.
- `isHoliday(holidays, dateKey)`; `isWithinTerm(term, dateKey)`.
- `expandOccurrences(slots, term, holidays, fromKey, toKey)` → list of `{date, slotId, subjectId, start, end, periods}`; skips holidays and out-of-term days; sorted by date then start.
- `materialize(academic, throughKey)` → creates missing `unmarked` sessions from `max(meta.materializedThrough + 1, term.trackingStartsOn)` through `throughKey` (never into the future, never before `trackingStartsOn`), idempotent via deterministic ids, returns a new object plus the count added. Never overwrites an existing session.
- `todaySessions(academic, dateKey)` → sessions for the day (materialized ones, plus future-day preview from slots).

### 5.3 `attendance.js`

```js
subjectCounts(subject, sessions) -> {
  held, attended, absent, late, excused, cancelled, unmarked, pct   // pct = null when held === 0
}
// held     = openingHeld + Σ periods of sessions with status present|absent
//            (+ Σ periods of `unmarked` ONLY if policy.unmarkedCountsAs === "present", counted as attended too)
// attended = openingAttended + Σ periods of present
// cancelled and excused sessions count in neither
// late counts per policy.latePunchCountsAs: "absent" (default) = held+1, attended+0; "present" = held+1, attended+1
// extra/make-up classes (isExtra) count exactly like normal classes
// theory and lab sessions of the same subject are summed into ONE count
```

```js
projectSubject({ counts, futurePeriods, thresholdPct }) -> {
  marginNow,            // floor(attended/T - held)  (extra absences allowed from now, held unchanged); clamp >= 0 for display, keep raw too
  needNow,              // consecutive classes to attend to reach T: ceil((T*held - attended)/(1 - T)) when below T, else 0
  remainingPeriods,     // futurePeriods
  finalHeld,            // held + futurePeriods
  minAttendedFinal,     // ceil(T * finalHeld - 1e-9)
  needFromRemaining,    // max(0, minAttendedFinal - attended)
  canSkipRemaining,     // futurePeriods - needFromRemaining   (NEGATIVE => unreachable)
  maxPossiblePct,       // (attended + futurePeriods) / finalHeld * 100
  status                // see 5.5
}
```

`futurePeriods` = Σ periods of `expandOccurrences` from **tomorrow** through `term.endsOn` (today's unmarked sessions are handled separately in the Today screen), excluding holidays and cancelled/extra overrides.

### 5.4 Unmarked classes (honesty rule)

Default `unmarkedCountsAs = "excluded"`: unmarked past classes are **not** in the numbers, and the UI shows a persistent chip *"6 classes unmarked — fix"* on Attendance and Today. This prevents the app from lying with a rosy percentage. The user may switch to `"present"` (assume present unless I say otherwise); then the chip becomes informational.

### 5.5 Status tiers (per subject; also computed for "overall" if policy.scope includes it)

| Status | Rule | Message pattern |
|--------|------|-----------------|
| `unreachable` | `canSkipRemaining < 0` (when term end known) | "Even attending every remaining class, you'll end at X%. Talk to your faculty/department about condonation. Severe medical cases may be reviewed down to 70% by the university; Atlas still plans against 75%." |
| `below` | `pct < T` but reachable | "Attend the next N classes in a row to get back to T%." |
| `edge` | `0 <= margin <= safetyBuffer` | "Right at the edge. N more absences max." |
| `safe` | margin > buffer | "You can miss N more and stay above T%." |
| `nodata` | `held === 0` | "No classes recorded yet." |

**Display rule:** never show a percentage ≥ threshold when the exact value is below it. Compare with exact fractions; display with `floor` to 1 decimal when below threshold (74.96% shows as 74.9%, not 75.0%).

### 5.6 What-if and per-class verdicts

- `whatIfSkip(counts, periods, thresholdPct)` → `{ newPct, newMargin, newStatus }`.
- For each class on the Today screen compute `skipVerdict`: `"safe"` (margin after skipping still > buffer), `"tight"` (0..buffer), `"no"` (would drop below T or make it unreachable). UI shows it as a small neutral margin indicator ("Margin after: 3"), not as encouragement to skip.

### 5.7 Required unit tests (minimum)

1. 20/28 @75% (71.4%) → below; need = 4 consecutive (verify by simulation loop). Also 22/30 (73.3%) → need = 2, and 22/28 (78.6%) → safe with margin 1.
2. 30/36 @75% → margin = 4 (verify by simulation: 4 more absences stays ≥ 75%, 5 does not).
3. held=0 → `nodata`, no NaN anywhere.
4. threshold 100 and threshold 0 edge cases.
5. Fractional cases where `T*held` is an integer (float epsilon).
6. `canSkipRemaining` negative → `unreachable`; exactly 0 → `edge`.
7. Opening balance plus sessions combine correctly; `periods: 2` counts double.
8. `cancelled` and `excused` change nothing; `unmarked` follows the policy setting; `late` follows `latePunchCountsAs`.
8b. A subject with 10 lecture + 4 lab sessions yields one combined count; a lab session counts as 1 class. Converting a `late` session to `present` raises attended by 1 and leaves held unchanged. Extra/make-up classes count.
9. 74.96% displays as 74.9 and status `below`.
10. `materialize`: idempotent (run twice → same), skips holidays, does not create sessions before `trackingStartsOn` or after today, catches up multi-day gaps, never overwrites a marked session.
11. Slot versioning: closing a slot and adding a new one does not change past sessions.
12. Simulation fuzz: random histories; assert `projectSubject` agrees with brute-force simulation of every skip pattern for small R.

---

## 6. Phases

Estimated effort assumes an agent working in focused sessions with the owner reviewing between phases. **Ship the alpha after Phase 5.**

---

### Phase 0 — Foundations (≈ 2–3 days)

**Tasks**
1. Create the §3.1 folders, `tests/run-all.js`, and the `sw-assets` test. Save a real v5.3 backup as `tests/fixtures/backup-v5.3.json` (generate one from seeded data if none exists).
2. Fix `sw.js` install fragility (§3.3) and manifest colors. Verify `icons/` exists in the repo; if not, regenerate the four icons.
3. Add `prefs.mode` (`"student"|"classic"`). New profiles default to `student`; profiles that already have tasks default to `classic`. Add a segmented control in the Appearance popover: *Atlas mode: Student / Classic*.
4. Student-mode shell (no new features yet): top nav = **Today · Attendance · Timetable · Deadlines · Grades · More**; bottom nav on mobile = **Today · Attendance · Timetable · Deadlines · More**. "More" opens a menu with Inbox, Upcoming, Board, Focus, Sections, Notes, Appearance, Backup. Classic mode keeps the current nav exactly.
5. Set `document.documentElement.dataset.ui = "student" | "classic"` from `prefs.mode` before first paint (in the head script that already sets theme/mode), and load `src/css/student.css` (an empty placeholder is fine until the UI agent delivers). Add it to `sw.js` ASSETS.
5b. In Student mode default Aurora off; hide the focus timer card and orb from the default Today (they remain reachable from More).
6. Create stub views (`view-attendance`, `view-timetable`, `view-deadlines`) with empty states, wired through `setView()`. Update `views` registration, nav active state, and the keyboard shortcuts hint.

**Acceptance**
- `node tests/run-all.js` passes; existing behaviors unchanged in Classic mode (manual click-through: capture a task, start a focus session, open Grades, export/import a backup).
- Fresh profile (cleared storage) lands in Student mode; existing seeded profile stays in Classic.
- Offline load works after first visit (service worker installs even if one asset is missing, verified by temporarily removing one).

---

### Phase 1 — Academic data layer and engines (≈ 5–7 days)

**Tasks**
1. Implement `dates.js`, `academic-schema.js`, `timetable.js`, `attendance.js` exactly per §5, with every test in §5.7.
2. `academic-schema.js`: `loadAcademic()`, `saveAcademic()`, sanitizers for every field (ids regex, string slices, `validKey`/`isValidTime`, numeric clamps, array caps: subjects ≤ 40, slots ≤ 300, sessions ≤ 6000, holidays ≤ 200), and `migrateFromLegacyGrades(grades)` implementing the §4.2 migration (idempotent: running twice creates no duplicates; match via `gradesSubjectId`).
3. Wire storage: `Store.read/write("atlas.academic.v1")`; add to IDB `KEYS`; extend `buildBackup/applyBackup`; migration test with the v5.3 fixture.
4. On app boot (and on `visibilitychange` when the tab becomes visible, since phones keep tabs alive for days), call `materialize(academic, todayKey())`, save if changed, and re-render the active view.
5. Add `window.AtlasAcademic` dev helpers (`seedDemo()`, `reset()`) gated behind `?dev=1` for QA only. Remove or keep gated; never ship active.

**Acceptance**
- All unit tests green, including the brute-force fuzz (§5.7 #12).
- Importing the v5.3 fixture produces an `academic` object with the same opening balances as legacy attendance; exporting then importing again is lossless.
- No UI change required yet beyond not breaking anything.

---

### Phase 1b — Paste from portal (core parser only) (≈ 2–3 days)

**Why:** students should not have to retype numbers, and Atlas must never ask for university credentials or log in anywhere. The student opens their OWN portal, copies the attendance table, pastes it into Atlas, and Atlas reads the text on the device.

**Prerequisite:** the owner must supply an anonymized real sample at `tests/fixtures/portal-attendance-sample.txt` (name, roll number and any IDs replaced with `X`). **If this file does not exist, do not guess the format: skip Phase 1b, say so in your report, and ask for it.** A sample of the timetable page (`tests/fixtures/portal-timetable-sample.txt`) is optional; without it, do not build a timetable parser.

**Known portal facts (from the owner's screenshots of the myUPES student portal, Dec 2026):**
- The **Dashboard → Attendance Summary** lists subject name + percentage (2 decimals) ONLY, with no held/attended counts, colour-coded Ok / Need Attention / Critical. The list scrolls, so more subjects may exist than are visible. Counts are expected on the **"View Student Attendance"** page, whose text format we have NOT seen yet: it needs its own sample.
- Subject names are written the same way on the dashboard and the timetable (for example "Data communication and Networks"), so match by normalized name. Course codes (e.g. `CSEG2080`) appear only on the timetable.
- Never store faculty names, faculty IDs, or meeting links from any pasted text. Drop them at parse time.

**Scope (pure logic, no UI, no network):** `src/core/portal-paste.js`

```js
parseAttendancePaste(text, { existingSubjects }) -> {
  rows: [{ name, code|null, held, attended, pctShown|null,
           estimated: false, match: { subjectId|null, how: "code"|"name"|"none" },
           raw }],
  warnings: [ "..." ],
  ok: boolean
}
```

Rules:
- Tolerant to tabs, runs of spaces, commas, `|`, CRLF, repeated header lines, blank lines, and a totals row (`Total`, `Overall`: ignored with a warning).
- Recognize header keywords case-insensitively: held/delivered/conducted/total, attended/present, absent, `%`/percentage. Handle `attended/held` as one cell (`22/28`).
- If a percentage and `held` are present but `attended` is not, set `attended = round(pct * held / 100)` and mark `estimated: true` (the UI must show it as an estimate).
- **If only a percentage is present (no counts), return the row with `pctOnly: true` and NO `held`/`attended`.** Never invent counts from a percentage alone (77.78% could be 7/9 or 28/36). The UI must tell the student: "This view shows percentages only. Open 'View Student Attendance' for class counts." Percentages are shown to 2 decimals on the portal; keep them as `pctShown`.
- Validation: integers only; `0 <= attended <= held <= 400`; if a percentage is shown, it must agree with `attended/held` within 1 percentage point, otherwise add a warning and keep the row unconfirmed. Reject rows that fail rather than guessing.
- Matching to existing subjects: by code first, then by normalized name (lowercase, strip punctuation and stop-words, token overlap ≥ 0.6). Never auto-merge on ambiguity: return `how: "none"`.
- Safety: cap input at 50 KB, never throw (return `ok: false` with a reason), escape nothing here (the UI escapes), and **never store, log, or transmit the raw pasted text**. Only the parsed numbers may be kept, and only after the student confirms in a preview.
- Tests: the real anonymized sample, plus synthetic cases (extra columns, percent-only, `22/28` cells, CRLF, reordered columns, garbage text, empty string, oversize, script-tag strings in subject names, two subjects with similar names, a totals row).

**Optional second parser, only if `tests/fixtures/portal-session-log-sample.txt` exists** (a copy of the portal's per-class attendance list: date, status, punch time, manual-mark flag): `parseSessionLogPaste(text)` returns dated rows `{ date, status: present|absent, punchTime|null, manual: boolean }` that can pre-fill the session log (so history, last-4 strip and per-class log work from day one). Same safety rules, same confirm preview, same no-guessing rule.

**Where it will be used (later phases, not now):** wizard step 6 "Paste from portal" button (Phase 2), "Sync with portal" (Phase 6). Both must show a **preview the student confirms** before anything is saved.

**Acceptance:** all parser tests pass; the real sample parses with zero warnings or the warnings are explained in the report; `npm run attendance-demo` is unaffected.

---

### Phase 1c — Paste a timetable from the portal (core parser only) (≈ 2 days, optional)

**Prerequisite:** `tests/fixtures/portal-timetable-sample.txt` exists (a real copy-paste of the portal's Academic Timetable page in **Agenda** view, anonymized: faculty names/IDs replaced with `X`). **No sample, no parser: skip and say so.**

**Known format (from screenshots; the real pasted text may order fields differently, so trust the sample over this list):** each row has a date with weekday (`28 Saturday Nov 2026`), a time range (`10:00-10:55`; classes are about 55 minutes with 5-minute gaps), a subject name, `Room :5202`, a faculty line `Name (ID)`, and a long code string ending in a course code such as `..._CSEG1032_3)`. Classes occur on Saturdays too. Colours mean Class Room / Hybrid / Virtual; a virtual class has `Room :MS Teams` and a meeting link. Some rows are slot-based elective/exploratory courses (`SLOT 1-EXPLO-...`).

`src/core/timetable-paste.js`:

```js
parseTimetablePaste(text) -> {
  slots: [{ weekday /*Mon=0*/, start, end, subjectName, code|null, room|null,
            mode: "classroom"|"hybrid"|"virtual"|"unknown", occurrences: n, confidence }],
  oneOffs: [ ... ],          // appeared only once in the pasted range
  warnings: [], ok: boolean
}
```

- The pasted range is a list of DATED classes. Group by (weekday, start, end, subject). A group seen at least twice becomes a weekly slot; a group seen once is listed under `oneOffs` for the student to accept or ignore (could be a make-up class, a swapped day, or a holiday change).
- `type` (lecture/lab/tutorial) is NOT in the portal text: default `lecture` and let the student change it.
- Never throw; cap input at 100 KB; drop faculty names/IDs and meeting links; never store or log raw text; the UI must show a confirm preview before saving.
- Tests: the real sample plus synthetic cases (one week only, four weeks, a holiday week, Saturday classes, virtual class, duplicate rows, garbage, empty).

---

### Phase 2 — Setup: term, subjects, timetable, opening balances (≈ 5–7 days)

This is the most important UX in the product. If setup is painful, nobody gets to the value.

**Setup wizard (Student mode, first run, resumable, every step editable later)**
1. **Welcome / name** (reuse the existing login screen; do not add a second name prompt).
2. **Sync from the UPES portal (primary) or have a share link?** Primary path: UPES Portal JSON sync (D8) — on desktop web via JSON/bookmarklet import, in the Android Capacitor WebView automatically; always with a confirm preview before anything is saved, and only mapped academic data is kept (no `FacultyNames`, no student IDs, §4.3). Fallback: share-link paste field (Phase 5 builds share links; in Phase 2 show a disabled "coming soon" paste box or hide the step).
3. **Term & rules:** term label, start date, end date, holidays (add/remove list), attendance threshold (default 75), scope (per subject / overall / both), punch window (default 10).
4. **Subjects:** quick-add rows (name, optional code, credits). Color auto-assigned. No theory/lab split: one subject, one combined percentage. A subject may have lecture and lab slots.
5. **Timetable:** weekly editor (see below).
6. **Your numbers from the portal:** prefer the synced portal numbers (D8/§4.3, always behind a confirm preview); otherwise offer **"Paste from portal"** (uses `portal-paste.js`, always with a confirm preview) or per subject, two number inputs "Classes held so far" and "Classes you attended" with helper text "Copy these from the university portal." Validate `attended <= held`. Show the computed percentage live as the student types ("22 of 28 = 78.6%. Does this match the portal?"), because a typo here poisons every projection. Skippable (treated as 0/0) with a warning that projections will be inaccurate.
7. **Tracking starts:** default = today; show "Atlas will track classes from [date] onwards. Earlier classes are covered by the numbers you entered."
8. **Done →** Today.

**Timetable editor (`timetable-ui.js`)**
- Mobile-first: day tabs Mon–Sat (Sun optional), list of slots for the chosen day sorted by start time.
- Add/edit slot sheet: subject (select), class type (Lecture / Lab / Tutorial, display only), start, end, room (optional), validate end > start and no overlap with another slot the same day (warn, don't block).
- Actions: copy day to other days, delete slot (confirm with Undo toast), "Make a change from today" which closes the old slot and creates a new one (versioning per §4.2) so history stays intact.
- Week overview grid on wide screens.
- Term/holiday editor and policy editor in the same place (Timetable view has a "Term & rules" section).

**Acceptance**
- A tester can complete the whole wizard on a phone-width viewport (390px) in under 3 minutes using 6 subjects and ~25 slots.
- Editing a slot mid-term never changes yesterday's sessions (test with materialized history).
- All inputs validated; no way to save `attended > held`, `end <= start`, `startsOn > endsOn`.
- Re-running the wizard on a configured profile edits, never wipes. Everything survives refresh, export, import.

---

### Phase 3 — Today screen and Attendance view (≈ 6–8 days)

**Today (Student mode default home, mobile first)**

```
┌───────────────────────────────────────┐
│ Good morning, Aditya        Sat 12 Dec │
├───────────────────────────────────────┤
│ NEXT CLASS                             │
│ Operating Systems · Room 4A · 09:00    │
│ Punch in by 09:10  ● 7 min left        │
├───────────────────────────────────────┤
│ TODAY                                  │
│ 09:00 OS            [Present][Absent]  │
│ 10:00 DAA   Margin after: 3  [..][..]  │
│ 11:00 DCN (cancelled)                  │
│ [Mark all present]                     │
├───────────────────────────────────────┤
│ ATTENDANCE RISK                        │
│ ⚠ DAA 72.1% — attend next 3 in a row   │
│ ● DCN 76.0% — 1 miss left              │
├───────────────────────────────────────┤
│ DUE SOON                               │
│ OS Assignment 2 · tomorrow 11:59 PM    │
└───────────────────────────────────────┘
```

**Behavior**
- **Punch window:** between `start` and `start + punchWindowMin` show a live countdown; after it closes show "Punch window closed". Before start show "Starts in N min". Use `setInterval` at 1s only while the Today view is visible and a class is within ±15 min; otherwise 30s.
- **Marking:** one tap sets status with a toast + Undo (5s). Secondary menu on a session: Cancelled, **Late punch** (sets `status: "late"`; shows "Ask your teacher to mark you present"), add note, reset to unmarked. "Excused" appears only if `policy.allowExcused` is on. When a late class is later fixed by the teacher, the student taps **"Teacher marked me present"** (→ `present`). A chip "N late punches pending" shows on Today and Attendance until resolved.
- **Day-end prompt:** after the last class of the day, a banner "Attended all N classes today?" → **Yes (mark all present)** / **Review**. Never auto-mark.
- **Catch-up:** if past unmarked sessions exist, show a **Catch-up sheet** listing them grouped by day with bulk "all present" per day.
- **Extra class:** "Add extra class" (makeup/swapped timetable) → one-off session with `isExtra: true`.
- **Holiday / no-class day:** friendly empty state. **Surprise holidays:** adding a holiday on a date that already has materialized sessions offers to bulk-cancel them (`status: "cancelled"`, counted in neither held nor attended). Without this, late-declared holidays skew held counts permanently.
- Risk list shows only subjects with status `unreachable|below|edge`, worst first. If none: one calm line "You're safe in every subject."

**Attendance view**
- One card per subject: name, `attended/held` (shown prominently, e.g. "46 / 58"), the last-4-classes strip, percentage (per §5.5 display rule), status badge, message from §5.5, margin from `projectSubject`, remaining classes this term, and a **what-if stepper** ("If I skip N more → X%").
- If `scope` includes `overall`: an Overall card at the top.
- Tapping a subject opens its **log**: sessions newest first, each editable (change status/reason/note). Edits recompute everything instantly.
- Filter chips: All / At risk / Unmarked.
- **Unmarked chip** per §5.4.
- Footer: "Matches your portal? **Sync with portal**" (Phase 6 implements; show disabled/hidden until then).

**Accessibility/perf:** all buttons ≥ 44px tall, `aria-label`s, color is never the only status signal (icon + text), view renders from 1,600+ sessions without noticeable lag (memoize counts per subject per render).

**Acceptance**
- Manual script: set up a subject at 20/28 → Attendance shows below 75% with "attend next 4". Mark 4 present → status flips to safe/edge exactly when the engine says.
- Mark a class absent then Undo → numbers restore exactly.
- Leave the app closed for 3 days, reopen → catch-up sheet lists exactly the missed class days, skipping holidays.
- 390px and 1280px layouts both usable. Works offline.

---

### Phase 4 — Deadlines: assignments, tests, exams (≈ 5–6 days)

**Tasks**
1. Extend task schema (§4.1) and the task detail panel: subject select, kind select, weight %, max marks.
2. **Quick capture grammar:** extend the existing natural-language parser (`#Section !high ~45m tomorrow 8pm`) with `@subject` (match by code or name prefix, case-insensitive; unique-prefix wins; ambiguity → ask in a small chooser) and `&kind` or keywords (`assignment`, `quiz`, `test`, `exam`, `viva`, `lab`). Example: `@daa assignment 3 friday 11pm`. Put pure parsing in `capture.js` with tests.
3. **Deadlines view (`view-deadlines`):** groups Overdue / Today / Next 3 days / This week / Later / Done recently. Each row: subject color dot, title, kind chip, countdown ("in 2 days", "due 5 h ago"), weight chip. **Tests/exams get a distinct "countdown" strip** at the top (next 3 with days remaining).
4. **Overdue honesty:** overdue items stay at the top in red until completed or dismissed; no silent disappearing.
5. **Sunday-evening plan card** on Today (shown Sat–Sun or on demand): "This coming week: N assignments, N tests" with the first 5 items.
6. **Link to marks (lowest priority in this phase; do last or skip):** when a task with `subjectId` and `weightPct` is marked done, offer "Record your score?" → writes into the existing Grades components (creating a component if missing) using the existing `grades` structures. Optional and skippable.
7. Today's **Due soon** block (next 3 items within 7 days) and a badge count on the Deadlines nav item.
8. Existing Inbox/Board/Upcoming keep working with the new fields (Upcoming's calendar should color task dots by subject if cheap).

**Acceptance**
- `@daa assignment 3 friday 11pm` creates a task with correct subject, kind, and due datetime (parser tests include ambiguity, missing subject, no time, "tomorrow", weekday names, Dec→Jan rollover).
- Overdue/Today/Next 3 days grouping partitions exactly (no item in two groups; test with boundary times at 23:59/00:00).
- Existing tasks (no subject) display fine under "No subject".

---

### Phase 5 — Sharing, reminders, backup safety → **ALPHA RELEASE** (≈ 5–7 days)

**5.1 Share a setup (no backend)**
- Format (versioned): 

```jsonc
{ "v": 1, "kind": "atlas-setup",
  "term": {"label":"","startsOn":"","endsOn":""},
  "holidays": [{"date":"","label":""}],
  "policy": {"thresholdPct":75,"scope":"subject","punchWindowMin":10},
  "subjects": [{"ref":"a","code":"","name":"","credits":4,"color":"#..."}],
  "slots": [{"subjectRef":"a","weekday":0,"start":"09:00","end":"09:50","room":"","type":"lecture"}] }
```
  **Never include personal data** (no name, no attendance numbers, no tasks).
- Encode: JSON → (gzip via `CompressionStream` if available, else raw) → base64url → link `https://zeditya.github.io/atlas/#share=<c|r>.<payload>` where `c`=compressed, `r`=raw. Provide **Copy link** and **Share** (`navigator.share` when available, e.g. WhatsApp) buttons.
- Decode on load if the hash starts with `#share=`: **show a preview modal first** (term, subjects list, N slots per day). User picks **"Use this setup"** (new profile) or **"Merge into mine"**. Never auto-apply. After handling, clear the hash with `history.replaceState`.
- **Test the link in WhatsApp specifically** (truncation, preview, copy-paste back into the app), since that is how students will share. Keep a prominent "copy raw code" fallback.
- Validation: version check, decoded size ≤ 20 KB, the same sanitizers as `academic-schema.js`, cap counts, reject unknown `kind`.
- After import, the wizard jumps to **step 6 (enter your portal numbers)**, since opening balances are personal and never shared.
- Tests: round trip, tampered payload, oversize, wrong version, missing CompressionStream fallback, XSS strings in names.

**5.2 `.ics` export (reminders via the phone's own calendar)**
- Timetable → one `VEVENT` per slot with `RRULE:FREQ=WEEKLY;UNTIL=<term end>T235959`, `EXDATE` per holiday, `SUMMARY`=subject name, `LOCATION`=room, **floating local time** (no `Z`, no TZID), and a `VALARM` with `TRIGGER:-PT10M` (user-configurable lead 0/5/10/15/30; default 10 because of the 10-minute punch rule).
- Deadlines → `VEVENT` at the due time with two alarms (`-P1D`, `-PT3H`).
- Rules: CRLF line endings, 75-octet line folding, escape `\ ; , \n`, stable `UID`s (`slot-<id>@atlas`), `DTSTAMP`, `PRODID`. Round-trip test through the existing `.ics` parser in `index.html` (extract the parser into `src/core/ics-import.js` if needed).
- **Honest UI copy:** "Your calendar app decides whether to use these alarms. Apple Calendar normally does. Some apps, including Google Calendar, may apply their own default reminders instead." Do not claim guaranteed alerts. Verify behavior on the owner's actual phone and record the result in `PROGRESS.md`.

**5.3 Data-safety features (high priority, local-first has real data-loss risk)**
- Request `navigator.storage.persist()` after setup completes (ignore failure silently).
- **Backup nudge:** track `meta.lastBackupAt`; show a gentle banner on Today when > 7 days since the last backup (or never) with one-tap "Download backup". "Last backup: N days ago" in the Appearance popover.
- **iOS install prompt:** on iOS Safari (not standalone), after setup show a short how-to: Share → Add to Home Screen. Reason: WebKit can purge site storage for sites not used for several days unless the app is installed to the Home Screen (verify current behavior; keep this note in the README for the owner).
- **Restore safety:** importing a backup first saves the current state under `atlas.backup.pre-import.v1`, with an "Undo import" toast/button.
- **Crash safety:** global `window.onerror` / `unhandledrejection` handler that, on repeated failures, shows a recovery screen: "Something went wrong. Download your data, then reload." Never lose the data path.

**5.4 Feedback loop**
- `FEEDBACK_URL` constant (owner supplies a Google Form or WhatsApp link) and a **Send feedback** item in More. Include app version in the prefilled message.
- A visible app version string `v6.0.0 · <date>` in More.

**Alpha release checklist (all must pass)**
- [ ] Fresh phone (Android Chrome) → open link → full setup with share link in < 3 min.
- [ ] iOS Safari → same, plus Add to Home Screen → opens standalone.
- [ ] Airplane mode after first load: Today, Attendance, Timetable, Deadlines all work; marking attendance works; data persists after closing the tab.
- [ ] Backup → clear site data → restore → everything identical.
- [ ] Numbers verified by hand against a real subject's portal values.
- [ ] README rewritten for the student product (what it does, privacy, how to share, how to back up, known limits).
- [ ] Privacy text in the app: "Your data stays on this device until you choose to back it up. Nothing is sent anywhere."

**Pilot protocol (owner runs this, not the agent):** give the link to 5–10 classmates, ask them to use it for 14 days, then ask: did you open it daily? Which screen did you use most? What did you stop doing and why? Did numbers match the portal? Record answers in `PROGRESS.md`.

---

### Phase 6 — Portal reconciliation and smarter help (≈ 4–5 days)

1. **Sync with portal (manual, per subject or all):** user enters the portal's current held/attended. Compute `diff = portal - computed`. Store a `portalSnapshots` entry. Apply by adjusting `openingHeld/openingAttended` by the diff (never touching sessions) so the numbers match going forward. Show the discrepancy before applying: "Atlas says 22/28, portal says 21/28 — update to match the portal?" Provide history of snapshots and an **Undo**.
2. **Mismatch hints:** if a diff is non-zero twice in a row for the same subject, suggest likely causes (a missed punch, a class not logged, a portal delay). No accusations.
3. **Ask Atlas, attendance-aware:** extend the local chat intents with "Can I skip tomorrow?", "How many classes can I miss in DAA?", "What's due this week?", "Which subject is at risk?" using the engine (word-boundary intent regexes, tests like the existing chat tests). Answers must come from computed numbers, never invented.
4. **Insights (read-only):** absences by weekday and by time slot ("Most of your misses are 8 AM classes"), absences by reason, trend of overall % over time. Reuse the heatmap styling. Minimum data thresholds before showing any claim (≥ 15 sessions).
5. **Semester rollover:** "Start a new term" archives the current academic term (keeps it viewable, read-only) and begins a new one while carrying over policy. Required before the semester ends; test with fixtures.

**Acceptance:** tests for diff math, undo, rollover, intents; manual check that after a portal sync the Attendance numbers equal the portal numbers exactly.

---

### Phase 7 — Accounts and cross-device sync (≈ 8–10 days) — *needs owner's Supabase credentials*

Do this only after the pilot shows real daily use. Local-only must continue to work without an account.

**Owner provides:** Supabase project URL and anon key (public key; security relies on RLS). Store them in `src/config.js` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`), not hardcoded in logic.

**Schema (single generic table keeps sync simple and migration-proof):**

```sql
create table public.records (
  user_id uuid not null references auth.users(id) on delete cascade,
  collection text not null,           -- 'academic','tasks','sections','grades','prefs'...
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  primary key (user_id, collection, id)
);
alter table public.records enable row level security;
create policy "own rows" on public.records
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create index on public.records (user_id, updated_at);
```

**Client sync algorithm (record-level last-write-wins):**
1. Every record carries `updatedAt` (ms) and optional `deleted: true` tombstones (never hard-delete locally before it has synced).
2. Pull: fetch rows with `updated_at > lastPullCursor`; for each, if remote `updatedAt` > local, replace local.
3. Push: send local records changed since `lastPushAt` via `upsert`.
4. Run on app open, on `visibilitychange`, on `online`, and after local writes (debounced 3s). Show a small status: Synced / Syncing / Offline / Error (with retry).
5. Sessions use deterministic ids, so two devices never duplicate a day.
6. Auth: email magic link and/or Google. Signed-out users keep working locally. Signing in on a device that already has local data asks: **Merge** (default) or **Replace with cloud**; always snapshot local first.
7. **Account deletion:** a "Delete my cloud data" button that removes all rows (and explain how to delete the auth user).
8. Test with **two real browsers and two users**: user A can never read user B's rows (try with a forged `user_id`). Write an RLS test script.

**Optional later:** short **timetable codes** (e.g. `UPES-CSE-3A`) stored in a `shared_setups` table so a whole section imports with a code instead of a long link (public read, authenticated write, rate limited).

---

### Phase 8 — Push reminders (optional, ≈ 6–8 days)

Only if students ask for it after the pilot. `.ics` alarms (Phase 5) are the v1 answer. Real "punch in" push notifications need a server: Web Push with VAPID keys, a Supabase Edge Function plus a scheduled job (every minute) that finds sessions starting in N minutes for subscribed users, and subscription storage tied to the user. Notes for the owner: iOS only supports web push for apps **installed to the Home Screen** (iOS 16.4+), it must be requested from a user gesture, and delivery is best-effort. Provide a per-device opt-in and a clear off switch.

---

### Phase 9 — Hardening and launch (≈ 5–7 days)

- **Device matrix:** Android Chrome, iOS Safari (browser and standalone), desktop Chrome/Firefox. Record results in `PROGRESS.md`.
- **Performance:** seed 2 terms × 8 classes/day × 90 days (≈ 1,500+ sessions); Today and Attendance render < 100 ms after first paint; storage write size reasonable (consider trimming `sessions` older than 2 terms into the archived term).
- **Accessibility:** keyboard operation of all new screens, visible focus, `aria-live` for toasts, contrast ≥ 4.5:1 in dark and light, 44px targets.
- **Error handling:** every `JSON.parse`/storage access guarded; corrupt `atlas.academic.v1` falls back to the last good copy (`atlas.academic.v1.prev`, written before each migration) and tells the user.
- **Migration safety:** `schemaVersion` bump procedure documented; fixture tests for v1 → v2 placeholder.
- **Docs:** README (users) and `docs/DEVELOPING.md` (owner): architecture, how to run tests, how to add a field safely (the §3.3 checklist), how to release (bump `CACHE_VERSION`, update `PROGRESS.md`, push).
- **Legal/ethics page** in More: what data is stored, where (device / cloud if signed in), how to delete everything, that Atlas is unofficial and not affiliated with the university.

---

## 7. Student-mode UX principles

1. **Today is the product.** Everything else is a drill-down.
2. **One tap per class per day** is the entire ongoing cost to the user. Protect that; every extra required step kills retention.
3. **Never lie with a number.** Show unmarked counts, show uncertainty, floor percentages below threshold.
4. **Neutral tone.** Margin indicators inform; they don't cheer on skipping or shame absences.
5. **Plain language.** "You can miss 3 more" beats "margin: 3".
6. **Mobile first** (390px), thumb-reachable actions, bottom nav, no hover-only features.
7. **Fast and offline.** No spinners for local data.
8. Reuse the existing Apple-style design tokens (`--accent`, surfaces, radius) in `student.css`; do not introduce a new visual language.

---

## 8. Global QA matrix (run before each release)

| Area | Checks |
|------|--------|
| Attendance math | All §5.7 tests; portal-number comparison by hand |
| Dates | Dec→Jan, leap Feb, holiday on weekend, term start mid-week, clock change by device |
| Offline/PWA | Airplane mode, first-load failure of one asset, SW update path (old cache replaced) |
| Data | Export/import round trip, clear-site-data restore, import of v5.3 fixture, corrupt-storage recovery |
| Multi-tab | Marking in tab A updates tab B (storage event) |
| Input abuse | Names with `<script>`, quotes, 10k chars, emoji; hostile share links |
| Devices | Android Chrome, iOS Safari standalone, small phone 360px, desktop |
| Regression | Classic mode: tasks, focus timer, board, calendar, grades, themes all intact |

---

## 9. Definition of done (per phase)

- Code pushed to `student-edition`, phase tagged, `CACHE_VERSION` bumped. (`main` / GitHub Pages is updated only when the owner merges at a milestone, e.g. the Phase 5 alpha.)
- `node tests/run-all.js` green; syntax checks green.
- `PROGRESS.md` entry with: what changed, what was verified (and how), what was **not** verified, known issues.
- No new console errors on load in Student mode and Classic mode.

---

## 10. Out of scope (explicitly)

Portal scraping, automated logins, or collecting university credentials of any kind (copy-and-paste of the student's own attendance table on their own device IS in scope: Phase 1b); native apps; social/collaboration; payments; AI features beyond the existing opt-in step suggestions and the local Ask Atlas; web push before the pilot proves demand; a framework migration; LMS/Moodle sync (deferred to V2 per D7 — in V1 at most an optional external link to `lms.upes.ac.in`); Classic-mode UI development (retired per D9 — archived at tag `v5.3.0-stable`, student-only shell only).

---

## 11. Things only the owner can do (agent: ask for these, do not invent)

1. **RESOLVED by owner on 2026-12-12 (see `docs/COLLEGE_RULES.md`; still worth confirming in writing from the department).** Original question: is the 75% per subject or overall? Are theory and lab counted separately? Is there medical/condonation relief, and how is it recorded? How are late punches and make-up classes treated? Put the answers in `policy.notes` defaults and adjust §5 if they differ.
2. **Provide real data for testing:** his own timetable, his portal attendance numbers per subject, the semester start/end and holiday dates.
3. **Create the Supabase project** (Phase 7) and supply URL and anon key.
4. **Run the pilot** with classmates (Phase 5 protocol) and report findings.
5. **Provide the `FEEDBACK_URL`** and decide the public product name/branding (default stays "Atlas"; keep it a single constant `APP_NAME`).
6. **Test alarms from the exported `.ics` on his own phone** and report whether his calendar app honors them.

---

## 12. Suggested calendar (≈ 8 weeks)

| Week | Work | Outcome |
|------|------|---------|
| 1 | Phase 0 + start Phase 1 | Foundations, tests, student shell |
| 2 | Finish Phase 1, Phase 2 | Engines proven; setup wizard + timetable editor |
| 3 | Phase 3 | Today + Attendance usable by the owner daily |
| 4 | Phase 4 | Deadlines |
| 5 | Phase 5 | **Alpha to 5–10 classmates** |
| 6 | Pilot feedback fixes + Phase 6 | Portal sync, insights, rollover |
| 7 | Phase 7 (if pilot shows daily use) | Accounts and sync |
| 8 | Phase 9 (+ Phase 8 only if demanded) | Hardening, wider launch |

Dogfood from week 3: the owner uses Atlas for his own classes before anyone else does. Bugs found by daily use beat any test plan.
