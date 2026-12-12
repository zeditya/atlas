# Atlas Student Edition — Step 0 Audit

> **Scope:** audit only, per owner instruction. No code was changed for this
> audit; this file is the only file written. Nothing was committed, pushed,
> or tagged. Phase 0 waits for owner go-ahead.
>
> **Baseline audited:** branch `student-edition` at `7f203b8`
> ("docs: build plan + design brief", 2026-12-12 13:20 +0530), working tree
> clean before this file was written. Local remote-tracking refs at audit
> time: `origin/student-edition` == HEAD, `origin/main` == `main` ==
> `v5.3.0-stable` == `d50e28c`. No `git fetch` was run and live GitHub Pages
> was not checked, so anything below about "main / deployed" is based on
> local refs only.
>
> **Date:** 2026-12-12

## Method (what was actually run)

- Read, in order: `docs/ATLAS_STUDENT_EDITION_BUILD_PLAN.md`, `README.md`,
  `PROGRESS.md`, `sw.js`, `manifest.webmanifest`, skimmed `index.html`
  (6,243 lines, 368,113 bytes, 3 `<script>` blocks, 1 `<style>` block), and
  skimmed §8 of `docs/ATLAS_STUDENT_DESIGN_BRIEF.md` (the `st-` class /
  `data-*` contract; this agent does not own `src/css/student.css` or
  `design/**`).
- `git diff v5.3.0-stable..HEAD --stat -- index.html` (full diff read),
  `git log` / `git show --stat` for the commits between the v5.3.0
  PROGRESS entry and HEAD, per-revision greps (`git show <rev>:index.html`)
  at the v5.0.0 commit (`1aa88ca`), v5.3.0 commit (`ec2d75b`), the tag
  (`d50e28c`), the snapshot (`93a0eff`), and HEAD.
- Content greps over HEAD `index.html` / `PROGRESS.md` / `README.md`
  (counts and line numbers below are HEAD unless stated).
- Disk checks: `ls -lh`, `file`, exact byte sizes for `icons/` and
  `assets/`; `sw.js` ASSETS parsed and checked against disk and against
  `git ls-files`; manifest JSON parsed (`python3 -m json.tool`).
- Syntax only (verification performed for this audit, not a test suite):
  extracted the 3 inline `<script>` blocks from HEAD `index.html` to
  `/tmp/opencode/audit-check/` and ran `node --check` on each plus
  `node --check sw.js` — all passed.

**Not verified in this audit:** any runtime/browser behaviour (no browser
run, no screenshots), live Pages deployment, Grades runtime behaviour at
the tag or at HEAD, and any of the historical test-harness results claimed
in PROGRESS.md (no harness exists in the repo to rerun — see §5).

---

## Executive summary

| Question asked | Answer |
|---|---|
| What are the unreleased `v5.3.0-stable..HEAD` changes to `index.html`? | One commit, `93a0eff` "snapshot: local index.html changes before student edition": **213 insertions, 53 deletions**. It is a large expansion of the Grades/attendance feature (plus backup v2, IDB key fixes, palette/chat hooks). It is **not on `main`** in local refs — consistent with "never deployed". But note the tag itself is not what its name suggests (§1). |
| Does `index.html` match PROGRESS.md's v5.0 "Apple redesign"? | **No — the suspicion is confirmed.** HEAD still has a champagne-gold default, Fraunces via Google Fonts, serif UI type, animated aurora, glass panels with backdrop blur and a gold hairline, pill buttons, spinning orb ring, and (reintroduced after v5.0) cursor spotlight/3D tilt. Some v5.0 removals did stick (grain, marquee, shine, footer wordmark, ghost numerals). Even at the v5.0 commit itself, parts of the PROGRESS claim were overstated (§2). |
| Does PROGRESS.md cover the Grades/attendance feature in code? | **No.** Zero mentions of grade/attendance/CGPA/SGPA/semester in PROGRESS.md (285 lines) or README.md (39 lines). The feature exists at the tag in a statically broken, unwired form, and is substantially expanded by the unreleased snapshot. No PROGRESS entry exists for either step, nor for the two intervening same-day visual commits (§3). |
| Does `icons/` contain all 4 files in `sw.js`? What about `assets/`? | **Icons: yes, all 4**, tracked, correct dimensions. **`assets/`** (2 JPGs, ~711 KB total) is referenced from `index.html` focus-mode CSS but is **not in `sw.js` ASSETS and not in the manifest** — not precached (§4). |
| Are there any tests in the repo? | **No.** No `tests/`, no `src/`, no `test`/`spec` files, no `package.json`; git history search shows test files were never committed. All PROGRESS "harness" results were `/tmp` files, by PROGRESS's own admission lost (§5). |

---

## 1. `git diff v5.3.0-stable..HEAD -- index.html` — the unreleased changes

### 1.1 Stat and where the commits sit

```
$ git diff v5.3.0-stable..HEAD --stat -- index.html
 index.html | 266 +++++++++++++++++++++++++++++++++++++++++++++++++------------
 1 file changed, 213 insertions(+), 53 deletions(-)

$ git diff v5.3.0-stable..HEAD --stat        (full range)
 docs/ATLAS_STUDENT_DESIGN_BRIEF.md        | 317 ++++++++++++++++
 docs/ATLAS_STUDENT_EDITION_BUILD_PLAN.md | 616 +++++++++++++++++++++++++++++++
 index.html                               | 266 ++++++++++---
 3 files changed, 1146 insertions(+), 53 deletions(-)
```

HEAD is exactly 2 commits ahead of the tag (`git describe`: `v5.3.0-stable-2-g7f203b8`):

- `93a0eff` (2026-12-12 13:04) "snapshot: local index.html changes before student edition" — the 213+/53− `index.html` diff;
- `7f203b8` (2026-12-12 13:20) "docs: build plan + design brief" — the two docs, no `index.html` change.

`git log main..HEAD` shows only those two commits, so in local refs the
snapshot is only on `student-edition` (and the identically-pointing
`ui/student-design` branch). That supports "never deployed" for the
snapshot itself. Live Pages was not checked in this audit.

### 1.2 Important caveat: the tag is not the PROGRESS v5.3.0 state

`v5.3.0-stable` points at `d50e28c` (2026-12-12 12:16), **not** at
`ec2d75b` ("Atlas v5.3.0…", 2026-12-12 11:39), which is the commit the
v5.3.0 PROGRESS entry describes. Between `ec2d75b` and the tag there are
three further commits, none of which has a PROGRESS entry and none of
which bumped the service-worker cache version:

| Commit | Time (Dec 12) | What it did (`git show --stat`) |
|---|---|---|
| `9eff3cc` | 11:41 | Docs only: record harness re-run after `/tmp` wipe |
| `8a7c95b` | 12:05 | "UI: comprehensive visual overhaul, unified themes, and balanced dashboard layout" — `index.html` 625+/678−. This is the commit that reverted the v5.0 Apple tokens back to champagne-gold (details in §2.3). |
| `13c52f4` | 12:12 | "Remove Stitch inspiration zip" |
| `d50e28c` | 12:16 | "UI: add Web Audio soundscapes, 3D tilt spotlights, bespoke focus canvas, and shortcuts modal" — `index.html` 594+/8− **plus new `assets/ambient-silk.jpg` and `assets/atlas-crest.jpg`**, plus a first version of Grades (§3). This commit is tagged `v5.3.0-stable` and equals local `main`/`origin/main`. |

So the diff in §1.3 is measured against the `d50e28c` baseline (gold
default, tilt/spotlight, assets, rudimentary Grades), not against the
PROGRESS v5.3.0 tree. `sw.js` is byte-identical between the tag and HEAD
(`CACHE_VERSION = "atlas-v53-1"` in both), i.e. neither `d50e28c` nor the
snapshot bumped it — the fetch handler is network-first for same-origin
GETs, which mitigates online, but the precache/install story in §4
stands.

### 1.3 What the snapshot (`93a0eff`) actually changes in `index.html`

Grouped by area (HEAD line numbers):

**a) IndexedDB preload keys (L19).** The head preload `KEYS` array grows
from 9 to 15 keys, adding `atlas.grades.v1`, `atlas.chat.v1`,
`atlas.user.v1`, `atlas.theme.v1`, `atlas.mode.v1`, `atlas.greet.v1`.
The first is load-bearing for Grades durability; the rest mean chat,
identity, theme, mode, and greeting keys are now also mirrored/restored
via the boot preload (previously they were written by `Store` but not in
the preload restore list).

**b) Grades storage wiring — fixes a statically dead feature at the tag
(see §3.2).** Adds `const GRADES_KEY = "atlas.grades.v1"` (L2144),
`let grades = loadGrades()` (L2184), `renderGrades()` calls in the
refresh path (L4553 area) and in `setView` dispatch (`effective === "grades"`),
and a `grades = loadGrades()` reload in the IDB-restore block (L6073).

**c) Attendance target preference.** New Appearance-popover row
"Attendance target %" (`#pref-attendance-target`, L1691), persisted as
`prefs.academic.attendanceTargetPct` (default 75, clamped 1–100 in
`loadPrefs`, L2419–2420; wired at L5698/L5721/L5740 and in the IDB-restore
path). `attendanceStatus(att, targetPct = 75)` (L3482) is generalised
from a hard-coded 75% to the configured target, with epsilon guards and
a 100%-target special case; message text now interpolates the target
instead of hard-coded "75%".

**d) Component marks: score out of a max.** `subjectStats` (L3462) now
computes earned marks as `(score / max) * weight` with `max` clamped
0–1000, instead of treating score as a percent. New derived fields:
`error` (weights total > 100), `unallocatedW` (100 − total weights),
`unscoredNoWeight`, and `finalPercent` (only when fully scored and no
weight error). The component grid gains a Max column (CSS L1061/L1070,
row markup L3627 area; default components become Internal 30/30 and
End-semester 70/100).

**e) Semesters.** `loadGrades` (L3521) now parses a `semesters[]` array
(id, label, `active|completed`, validated `startsOn`/`endsOn` via a new
`validDateKey`, `declaredSgpa` 0–10, `declaredCredits` 0–500; capped at
40), auto-creates an active semester if none exists, and stamps each
subject with a `semesterId` (fallback: the active semester). Subjects
cap rises 50 → 100; credits minimum drops 0.5 → 0. `renderGrades`
(L3567) now populates the previously-empty `#sem-strip` (pre-existing
div/CSS from `d50e28c`): semester label editing, Current/Completed chip,
declared SGPA/credits inputs for completed semesters, "Make current",
and a "Start new semester" button that completes the current semester.
Active-semester subjects render as cards; earlier semesters render as
compact archived rows ("Earlier semesters").

**f) CGPA split.** `cgpaOf(subjects, semesters)` (L3494) changes return
shape from `{cgpa, credits, counted}` to
`{declared, declaredCredits, projected, projectedCredits, finalCounted}`:
"declared" counts only finalised subjects (plus completed semesters'
declared SGPA × credits when that semester has no subjects); "projected"
is the old behaviour. Summary strip now shows CGPA (finalised) /
Projected CGPA / Credits counted. Subjects with weight errors or
0 credits are excluded.

**g) Nearest-exam strip.** New `#grades-exam` div (L1996) populated by
`nextExamTask()` (L3560): next undone task tagged `exam` or matching
`exam|mid-sem|end-sem|test|viva` in the title, shown as "in N days".

**h) Backup v2.** `buildBackup()` (L3970) bumps `version: 1 → 2` and now
includes `grades`; `applyBackup()` (L3987) restores `grades.subjects` /
`grades.semesters` and re-sanitises via `loadGrades()`. At the tag,
`buildBackup()` did **not** include grades at all, so even a working
Grades feature there would not have survived a backup round-trip.
Older v1 backups (no `grades`) leave current grades untouched.

**i) Navigation and chat.** Command palette gains "Open grades" and
"Open upcoming" (L5476–5477) with a `school` icon; the local Ask Atlas
answers gain a `grade|cgpa|sgpa|attendance|attend|bunk` intent (L5604)
returning per-subject attendance lines or declared/projected CGPA.

**j) IDB-restore completeness.** The restore block (L6063+) additionally
reloads grades, chat messages (`renderChat()`), theme, dark/light mode,
and user name, and re-applies the attendance-target preference value.

No other files change in the snapshot. `sw.js`, `manifest.webmanifest`,
README, and PROGRESS.md are untouched by it — which is precisely why
§3/§4/§5 findings exist.

---

## 2. Does `index.html` match PROGRESS.md's v5.0 "Apple redesign"?

**No.** The owner's suspicion is confirmed on every named point, with
one nuance: the regression is mostly *post*-v5.0, but the v5.0 PROGRESS
entry already overstated what its own commit did. PROGRESS v5.0.0 is at
PROGRESS.md:225–233.

### 2.1 HEAD vs each v5.0 claim

| v5.0 PROGRESS claim | HEAD reality (evidence) |
|---|---|
| Default theme = Apple Blue (`#0a84ff` / `#0071e3`), true black `#000000`, `#f5f5f7` text; "All 79 hardcoded champagne-gold values replaced"; theme dot relabelled Apple Blue | Default/fallback theme is `"champagne"` (L7 head script, L6056 `applyTheme(...)` fallback); comment `/* Default theme: Champagne Gold */` (L111) with `--gold: #d6b16a; --gold-2: #f0d7a2; --gold-soft: rgba(214,177,106,.14)` (L112–114); theme dot is `title="Champagne"` with `--dot:#d6b16a` (L1673); light-mode champagne is `#b88a32/#9c7222` (L1325). There is no `--accent` token anywhere (0 hits — accent is still named `--gold`, 14 definitions across the 7 themes). `#0a84ff` occurs only 3 times, none of them a theme default: section-colour palette entry `{name:"Gold", hex:"#0a84ff"}` (L2361) and two particle-burst colour lists (L3312, L5967). `#0071e3`: 0. `--bg: #000000`: 0 (defaults are `#08090d` L105 etc., 8 `--bg` definitions). `#f5f5f7`: 0 (`--text: #f4f2ed`, L108). |
| System-first type; "serif survives nowhere in the UI"; greeting name solid blue, no italic serif, no blur-in | `--sans` is **Inter-first**: `"Inter", -apple-system, …` (L136). Google Fonts is still loaded unconditionally in `<head>` (L99–101: `fonts.googleapis.com` preconnects + `css2?family=Fraunces:ital,opsz,wght@…&family=Inter:…`). `--serif: "Fraunces", "Iowan Old Style", Georgia, serif` (L135) has **15 `font-family: var(--serif)` uses** (brand L273, greeting-adjacent titles L401, brief-next L578, empty states L755, onboarding L824, chat/focus/calendar titles L1021/L1119/L1150, section titles, italic intention inputs L1400/L1417, …). |
| Flat panels: "no backdrop blur, no gradient glass, no top gold hairline, no cursor spotlight"; frosted blur only on chrome/overlays | `.panel` itself is glass: `background: var(--glass)` + `backdrop-filter: blur(24px) saturate(150%)` (L521–526), a gold-gradient hairline in `.panel::before` (L528–532), and a cursor-tracking radial spotlight in `.panel::after` driven by `--px/--py` (L533+). `backdrop-filter` appears 28 times (incl. `-webkit-` duplicates) across ~14 rules (pill bar L254, panels L525, drawers/menus L447/L488, popup L772, login L1373, palette L1218, focus mode L1613, …). `--glass`/`--glass-strong` tokens at L120–121. |
| Aurora is "a static wash"; orb is "a static gradient sphere" (spinning ring removed) | Aurora blobs still animate infinitely: `animation: drift-a 26s/36s ease-in-out infinite alternate` etc. (L213–232, `filter: blur(110px)` L207), plus a pointer-parallax transform on `.aurora` (L198). `.orb-ring` is a conic-gradient ring with `animation: spin 10s linear infinite` (L390–398), durations shortened further by orb state (L1267–1268). Focus-mode `::after` crest additionally spins at 90s (L1589–1600). |
| Buttons are rounded rectangles (13px) instead of pills; radius 18px (KPI 16px) | `border-radius: 999px` occurs **34 times** (skip-link L195, pill bar/nav L253/L259, buttons L425, tracks/chips/badges throughout). `border-radius: 18px` occurs only 3 times (L485, L1092, L1484). |
| Glitch sources removed: grain + toggle, cursor glow, cursor spotlight, 3D tilt, magnetic buttons, pointer-effects JS block and `FINE_POINTER` deleted; footer wordmark, ghost numerals, shine-sweep gone | **Partly true at HEAD:** `grain` 0, `cursor-glow` 0, `FINE_POINTER` 0, `marquee` 0, `shine` 0, `footer-word` 0, `sec-ghost` 0 — those removals stuck. **But spotlight/tilt are back:** `/* Cursor Spotlight & 3D KPI Tilt */ initSpotlightAndTilt()` (L6101–6102) applying `perspective(700px) rotateX/rotateY` transforms to cards (L6117), introduced by `d50e28c` after v5.0. |

The design brief (§0, "Honest warning") already states this mismatch
in general terms; the table above is the line-level confirmation.

### 2.2 Even the v5.0 commit did not fully match its PROGRESS entry

At `1aa88ca` ("Atlas v5.0.0: Apple redesign…") the token change was
real — `--bg: #000000`, `--gold: #0a84ff` (blue values under the legacy
`--gold` variable name), `--text: #f5f5f7`, system-first `--sans`,
light-champagne `--gold: #0071e3`, `--radius: 18px` — but the same tree
still contained: the Fraunces/Inter Google Fonts link, the `--serif`
definition with 13 `var(--serif)` uses (brand, brief-next, empty,
onboarding, chat, focus-card, reflection, fullscreen task/intention,
section titles), animated aurora drift (`drift-a 22s … infinite
alternate`), and 22 `backdrop-filter` hits (mitigated for content cards
by a `.panel, .kpi, .now-card { backdrop-filter: none }` rule, but
present on chrome/overlays). So "serif survives nowhere" and "aurora is
now a static wash" were overstated at the time they were written.
What *was* true at `1aa88ca`: `spotlight` 0, `FINE_POINTER` 0, `grain` 0.

### 2.3 Timeline: the Apple tokens were reverted the next day, undocumented

`8a7c95b` (Dec 12, 12:05, "comprehensive visual overhaul", 625+/678−,
no PROGRESS entry) explicitly replaced, among many values:

- `--bg: #000000` → `#08090d`, `--gold: #0a84ff` → `#d6b16a`
- system-first `--sans` → Inter-first `--sans`
- light champagne `--gold: #0071e3` → `#b88a32`

`d50e28c` (12:16) then added the Web Audio soundscapes (L6127+,
`AudioContext`), reintroduced `initSpotlightAndTilt`, bespoke focus-mode
canvas art (`assets/*.jpg`, §4), and a shortcuts modal. Neither commit
updated PROGRESS.md, README.md, or `CACHE_VERSION`. **Conclusion for
Phase 0 planning:** do not treat Classic mode's current look as "the
Apple redesign" — it is a pre-v5.0 champagne/serif/glass design plus
Dec-12 additions. (§8 of the design brief's fresh-token approach for
Student mode is unaffected; Classic is frozen by decision D5.)

---

## 3. Grades/attendance: in code, absent from PROGRESS.md and README.md

### 3.1 Documentation coverage: zero

Case-insensitive grep over PROGRESS.md (285 lines) and README.md
(39 lines) for `grade`, `attendance`, `CGPA|SGPA`, `semester`, `bunk`:
**0 lines each, in both files.** The last PROGRESS entry is v5.3.0
(Dec 12, `ec2d75b`); everything in §3.2 happened after it, the same day.
README's feature list (last touched Dec 10) likewise never mentions
Grades, despite claiming the shipped feature set.

### 3.2 The feature exists in two steps; the first (on the tag/main) is statically unwired

**Step 1 — `d50e28c` (tag/main baseline).** Static greps of
`d50e28c:index.html` find a Grades view and logic —
`#view-grades` section + nav link, `subjectStats` (score-as-percent),
`attendanceStatus` (hard-coded 75%, `held/attended` counters per
subject), `cgpaOf` returning `{cgpa, credits, counted}`, `loadGrades` /
`saveGrades` / `renderGrades`, `.sem-*` / `.grade-arch-*` CSS and an
empty `#sem-strip` div — **but**:

- `GRADES_KEY` is *used* (L3488/L3506 at that revision) and **never
  defined anywhere** in the file (the `const GRADES_KEY` line only
  appears in the later snapshot);
- there is **no `let grades = …` declaration and no assignment to a
  `grades` variable at all**, and `loadGrades()` is never called at top
  level;
- `renderGrades()` is never invoked from the view-switch path (only
  from inside grade handlers, which themselves reference the undeclared
  `grades`);
- `buildBackup()` at that revision does not include grades.

Static conclusion: at the tag, the Grades code paths would throw
`ReferenceError` if reached; the view presumably rendered empty. I did
**not** run the tag version in a browser for this audit, so the observed
symptom is inferred from the missing declarations, not directly seen.

**Step 2 — snapshot `93a0eff` (student-edition only, §1.3).** Wires the
feature up (`GRADES_KEY`, `let grades = loadGrades()`, `setView` +
refresh calls), extends the model (per-component `max`, semesters with
declared SGPA, configured attendance target, nearest-exam strip,
declared-vs-projected CGPA), adds backup-v2 round-trip and IDB
mirroring, palette commands, and chat intents. At HEAD the Grades block
spans roughly L3443–L3790 plus CSS L1034–L1088, view markup L1989–L2005,
nav L1657/L2022. **Runtime-correctness of the snapshot version was not
verified in this audit** (syntax-checked only, §Method) — Phase 1's
migration tests/fixtures should pin this shape down.

### 3.3 Shape Phase 1 must migrate from

Legacy persisted shape at HEAD: store key `atlas.grades.v1` →
`{ semesters: [...], subjects: [{ id, name, credits, target, semesterId,
attendance: {held, attended}, components: [{id, name, weight, score,
max}] }] }`, with `prefs.academic.attendanceTargetPct` alongside. At
the tag the same key held `{subjects: [...]}` with components
`{weight, score}` (score as percent, no `max`, no semesters) — the
snapshot's `loadGrades` defaults `max` to 100, which folds the old
percent model into the new score/max model. Per build-plan §4.2,
`attendance.{held,attended}` counters become `openingHeld/openingAttended`;
note the snapshot also changed the *meaning* of CGPA (declared =
finalised-only), which a migration must not silently reinterpret.

---

## 4. Icons, `assets/`, service worker, manifest

### 4.1 Icons: all 4 present and tracked

`sw.js` ASSETS (7 entries): `./`, `./index.html`, `./manifest.webmanifest`,
`./icons/icon-192.png`, `./icons/icon-512.png`, `./icons/maskable-512.png`,
`./icons/apple-touch-icon.png`. All exist on disk, are `git ls-files`
tracked, and match their declared sizes:

| File | Bytes | Dimensions (`file`) | In manifest? | In index.html? |
|---|---|---|---|---|
| `icons/icon-192.png` | 12,995 | 192×192 PNG | yes (`any`) | yes (favicon L11, notification icon) |
| `icons/icon-512.png` | 44,641 | 512×512 PNG | yes (`any`) | — |
| `icons/maskable-512.png` | 43,406 | 512×512 PNG | yes (`maskable`) | — |
| `icons/apple-touch-icon.png` | 12,013 | 180×180 PNG | no (correct; manifest doesn't use it) | yes (L10) |

So the §3.3 "confirm icons/ is committed" check passes today; the
fragility is in the install code (§4.3), not missing files.

### 4.2 `assets/`: referenced, tracked, but not precached

| File | Bytes | Dimensions | Introduced |
|---|---|---|---|
| `assets/ambient-silk.jpg` | 351,416 | 1344×756 JPEG | `d50e28c` (tag/main) |
| `assets/atlas-crest.jpg` | 359,942 | 1024×1024 JPEG | `d50e28c` (tag/main) |

Both are referenced exactly once each, as focus-mode artwork:
`.focus-mode::before` silk background (L1580) and `.focus-mode::after`
crest (L1587). **Neither is in `sw.js` ASSETS nor in the manifest.**
Consequences:

- First online visit: the SW fetch handler is network-first and
  runtime-caches same-origin GET responses (`cache.put(req, copy)`), so
  the images will usually land in the runtime cache opportunistically.
- Offline-before-online-fetch (e.g. installed via precache, then opened
  offline): the JPGs miss — focus mode silently loses its background
  art. The app shell itself (HTML/icons/manifest) is precached and fine.
- `file://` use still works if the folder is kept together (relative
  URLs), consistent with decision D1.
- Phase 0 must decide: add both files to ASSETS + bump
  `CACHE_VERSION`, or accept runtime-only caching (§3.3 checklist). At
  ~711 KB combined they are by far the largest shell assets.

### 4.3 `sw.js` and manifest leftovers for Phase 0

- `CACHE_VERSION = "atlas-v53-1"` (sw.js:5), unchanged since `ec2d75b`
  despite `8a7c95b`, `d50e28c`, and the snapshot all changing
  `index.html`. Install still uses all-or-nothing `cache.addAll(ASSETS)`
  (sw.js:19) — the §3.3 fragility is unfixed (it succeeds today only
  because every listed file exists).
- Manifest colours are `background_color: #070709`, `theme_color:
  #0a0a0c` — not the `#000000` true-black the build plan §3.3 specifies
  for the current theme, and not HEAD's `--bg: #08090d` either.
  Description still says "progress workspace… Tasks, focus sessions, and
  reflection" (no grades/students). Manifest JSON itself is valid.

---

## 5. Tests: none in the repo

- Tracked tree at HEAD contains no `tests/`, `src/`, or `design/`
  directories (those are Phase 0 / UI-agent deliverables, not yet on
  this branch), no `package.json`, and no `*.test.*` / `*test*` /
  `*spec*` files anywhere (`find` over the worktree, excluding `.git`).
- `git log --all --full-history -- "*test*" "*harness*" "tests/*"
  "package.json"` returns **nothing**: no test file has ever been
  committed in any branch's history reachable here.
- PROGRESS.md nonetheless reports harness results for nearly every
  release (42-case, 52-case, 55-case, 47-case, 33-case, 25+35+47-case
  suites, ID audits, screenshot passes). PROGRESS.md:257 admits the
  `/tmp` harness files "were wiped overnight" before the v5.3.0 run and
  that a recreated consolidated harness (`atlas-consolidated-test.js`,
  30 cases) passes — that file is likewise **not in the repo**. The same
  note claims "the original suites remain in git history via the session
  logs above"; for runnable test files that is not borne out by the
  history search above (only prose logs such as `AI_CHAT_HISTORY.md`
  are tracked).
- Audit-time replacement (this audit only, not committed): `node --check`
  passes on all 3 extracted inline script blocks and on `sw.js`;
  manifest JSON parses. No behavioural test of any kind was possible to
  rerun because none exists — this is exactly the gap build-plan §3.4 /
  Phase 0 item 1 (`tests/run-all.js`, `sw-assets` test, v5.3 fixture)
  is meant to close.

---

## 6. Other observations relevant to Phase 0 (no action taken)

- **Student mode does not exist yet** (expected pre-Phase-0): 0 hits for
  `prefs.mode`, `data-ui`, `student.css`, `atlas.academic.v1`,
  `view-attendance|view-timetable|view-deadlines`. Views at HEAD:
  today, inbox, upcoming, board, grades (+ sections handled specially).
- **Only unconditional external requests** in static HTML are the Google
  Fonts links (L99–101). The `api.openai.com` string is a user-configured
  AI endpoint placeholder, not a load-time request (per PROGRESS v4.6.0).
- **`prefs.academic`** (snapshot) is a naming collision risk for Phase 1:
  the build plan's academic model will live under its own key
  `atlas.academic.v1`, while the snapshot already uses `prefs.academic`
  for the attendance-target setting. Phase 1 should decide explicitly
  whether the target migrates into the academic `policy` (§4 of the
  build plan) — the snapshot shape must be fixture-tested either way.
- **Backup format moved to v2 in the snapshot** with no PROGRESS/README
  note; older backups still import (grades simply absent). Phase 1's
  `buildBackup/applyBackup` extension must preserve v1 and v2 handling.
- The `ui/student-design` branch points at the same commit (`7f203b8`)
  in a separate worktree; its tracked tree is identical to this one at
  audit time. (Untracked UI-agent files in that worktree were not
  audited and were not touched.)

## 7. Recommendation before Phase 0 starts

Nothing here blocks Phase 0 as specified — §3.3/Phase 0 already covers
the SW fragility, manifest colours, `tests/` creation, and
`prefs.mode`. Two items from this audit should be folded into the
owner's Phase 0 go-ahead explicitly, because the plan assumes them
away: (1) the `v5.3.0-stable` tag actually contains the undocumented
`8a7c95b` + `d50e28c` changes (visual revert, soundscapes, tilt, assets,
first Grades), so the Phase 1 v5.3 fixture must be generated from the
**tag tree**, not from PROGRESS v5.3.0 expectations; and (2) `assets/*.jpg`
needs an explicit precache-or-not decision in `sw.js`. Per instructions,
this audit stops here: **no Phase 0 work until owner go-ahead**, and
§11 items (attendance-rule confirmation etc.) remain the owner's.
