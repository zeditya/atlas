# Atlas Student Edition — Design Brief (Look and Feel Only)

> Audience: the UI/design agent (Antigravity).
> Scope: **how the product looks, feels, moves, and reads.** Nothing else.
> A different agent builds the data model, attendance math, storage, sync, and tests. You never touch those.

---

## 0. Your job and your boundaries

**You own:** visual design, CSS, markup structure and class names for the new Student screens, icons, spacing, typography, colour, motion, empty/error states, microcopy tone, and static design prototypes.

**You do NOT own, and must not edit:**
- `src/core/**` (attendance math, dates, timetable, share, ics)
- `tests/**`
- `sw.js`, `manifest.webmanifest`
- storage keys, `Store`, backup/import code, anything named `load*`, `save*`, `materialize`, `projectSubject`
- legacy Classic-mode CSS and markup (Classic mode is frozen; do not restyle it)

**If a screen needs a number or a status, you do not compute it.** You receive it from the logic agent through the contract in §8 and you only decide how it looks. If you need a data field that does not exist, write it in `design/REQUESTS.md` and keep designing with a placeholder.

### Working protocol (so two agents don't wreck each other's work)
1. Work on branch `ui/student-design`. Never push to `main` directly. The owner merges.
2. Put all new CSS in **`src/css/student.css`**, scoped under `:root[data-ui="student"]`. The logic agent sets that attribute. Nothing you write may change how Classic mode renders.
3. Build **static prototypes first** in `design/prototype/` (plain HTML + the same `student.css`, fake data hard-coded). Every screen and every state in §5 gets a prototype page. The logic agent will wire real data into your markup later, so keep markup clean, semantic, and stable.
4. Keep a `design/DESIGN_NOTES.md` listing every token, component, and decision, so the logic agent never has to guess.

### Honest warning about the existing code
The current `index.html` carries a mix of styles: a champagne-gold default, a serif display font (Fraunces), a Google Fonts link, aurora/grain/spotlight effects, glass blur, and heavy animation. `PROGRESS.md` describes an "Apple redesign" that does not match what the file actually contains. **Do not inherit the legacy look and do not trust the legacy variable names.** Define a fresh token layer (§2) for Student mode and let it override everything inside it.

---

## 1. Design intent

**The feeling:** *calm, clear, trustworthy.* Students open this app when they are anxious: "Am I about to be debarred? Did I miss something due?" The interface must lower that anxiety and give an answer in seconds.

**Three words:** Calm. Honest. Quick.

**Reference mood:** the restraint of iOS Settings, Apple Weather, and Reminders; the clarity of a good banking app's balance screen. Think "native utility", not "startup landing page".

**Principles**
1. **The answer first.** The most important number or status is the largest thing on screen. Decoration never competes with it.
2. **Status is obvious without colour.** Every status uses an icon and a word as well as colour.
3. **Quiet by default.** Flat surfaces, thin borders, generous space. Colour is spent only on meaning (status, the single accent, primary action).
4. **One tap per daily action.** Buttons for marking a class are large, close together, and impossible to mis-hit.
5. **Never glitchy.** The owner's earlier feedback on this product was "glitchy and ugly". Stability beats flair: no layout shift, no flicker, no animation that replays on re-render.
6. **Phone first.** Design at 390 px wide, then adapt up. Most students will use one hand on a bus or in a corridor.

**Anti-goals (do not do any of these):** gradients as decoration, aurora/mesh backgrounds, film grain, glassmorphism on content cards, glowing orbs, parallax, cursor effects, serif display fonts, ghost numerals, marquees, emoji as icons, stock illustrations, dense dashboards, more than one accent colour.

---

## 2. Foundations

### 2.1 Fonts (no external requests)
Use the **system stack only**. Remove any dependency on Google Fonts for Student mode (it breaks offline use and leaks requests).

```css
--st-font: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
--st-font-num: var(--st-font); /* use font-variant-numeric: tabular-nums on every number */
```

### 2.2 Type scale (mobile / desktop)
| Token | Size/Line | Weight | Use |
|---|---|---|---|
| `--st-t-display` | 34/40 → 40/46 | 700 | The one hero number or status per screen |
| `--st-t-title` | 24/30 | 700 | Screen titles |
| `--st-t-headline` | 18/24 | 600 | Card titles, subject names |
| `--st-t-body` | 16/24 | 400 | Default text (never below 16 px for inputs, to stop iOS zoom) |
| `--st-t-callout` | 15/22 | 500 | Secondary rows, buttons |
| `--st-t-caption` | 13/18 | 500 | Meta, labels, chips |
| `--st-t-micro` | 12/16 | 600, uppercase tracking +0.04em | Section eyebrows only |

Rules: numbers use `font-variant-numeric: tabular-nums`. Letter-spacing `-0.01em` on display/title only. Never set body text in all caps.

### 2.3 Spacing, radius, elevation
- **4 px grid.** Tokens: `--st-space-1…8` = 4, 8, 12, 16, 20, 24, 32, 48.
- Screen gutter 16 px (mobile), 24 px (≥ 768), content max-width 720 px for single-column screens and 1120 px for the desktop two-column layout.
- Radius: cards 16, inner rows/inputs 12, chips/pills full, sheets 24 (top corners only).
- Elevation: **cards have no shadow**, only a 1 px border. Only overlays (sheets, menus, toasts) get a single soft shadow. Blur (backdrop-filter) allowed **only** on the top bar, bottom nav, and sheet backdrops.

### 2.4 Colour tokens
Provide both modes. **Default follows the system preference**; the existing Dark/Light/System switch keeps working via `:root[data-mode]`. All contrast ratios below were measured against their surface and meet WCAG AA (≥ 4.5:1).

**Light**
```css
--st-bg: #F5F5F7;        --st-surface: #FFFFFF;   --st-surface-2: #F0F0F3;
--st-text: #1D1D1F;      --st-text-dim: #5C5C63;  /* 6.6:1 on white */
--st-border: rgba(0,0,0,.08);  --st-border-strong: rgba(0,0,0,.16);
--st-accent: #0071E3;    /* fills, white text on it = 4.7:1 */
--st-accent-text: #0062CC; /* links/text on white = 5.8:1 */
--st-safe: #1B7F37;   --st-edge: #9A5B00;   --st-below: #C4281C;   --st-nodata: #6B6B73;
```
**Dark**
```css
--st-bg: #000000;        --st-surface: #1C1C1E;   --st-surface-2: #2C2C2E;
--st-text: #F5F5F7;      --st-text-dim: #A1A1A6;  /* 6.6:1 on surface */
--st-border: rgba(255,255,255,.10);  --st-border-strong: rgba(255,255,255,.18);
--st-accent: #0A6FE0;    --st-accent-text: #4DA3FF;
--st-safe: #34C759;   --st-edge: #FFB020;   --st-below: #FF6B61;   --st-nodata: #98989F;
```
Status backgrounds are the status colour at ~12% opacity over the surface (`color-mix` or rgba), text uses the solid status colour.

**Status colour meaning is fixed across the whole product:**
| Status | Meaning | Colour | Icon | Word |
|---|---|---|---|---|
| `safe` | comfortably above the limit | green | check-circle | "Safe" |
| `edge` | above, but almost no margin | amber | alert-triangle (outline) | "Tight" |
| `below` | under the limit, recoverable | red | alert-circle | "Below limit" |
| `unreachable` | cannot recover this term | red, filled style | octagon-alert | "At risk" |
| `nodata` | not enough information | grey | minus-circle | "No data" |

Session states use the same colour logic: `present` green, `absent` red, `cancelled` grey strikethrough, `late` amber outline with a clock icon and the words "Late punch" (it means "waiting for the teacher", not failure), `unmarked` neutral with a dashed outline (it must look "unfinished"). `excused` (blue-grey) exists but is hidden unless the logic agent enables it.

Accent blue is used **only** for: primary buttons, selected tab/segment, links, focus rings. Never for status.

### 2.5 Icons
Inline SVG, 24 px grid, 1.75 px stroke, round caps/joins, `currentColor`. One consistent set, drawn or chosen by you (no icon fonts, no CDN, no emoji). Minimum set: today, attendance, timetable, deadlines, grades, more, check, x, clock, alert, plus, edit, trash, share, download, calendar, bell, wifi-off, undo, chevron-right, chevron-down, book, flask (lab), user. Provide them as a single `<svg>` sprite in `design/icons.svg` using `<symbol>`.

### 2.6 Layout and navigation
- **Mobile:** fixed bottom nav with 5 items: Today · Attendance · Timetable · Deadlines · More. Height 56 px + safe-area inset, icon above a 12 px label, active item uses accent colour and a filled icon. The bar is the only fixed bottom element. Floating action buttons are not used.
- **Top bar (mobile):** large title that collapses to inline on scroll is optional; keep it simple: left title, right 1–2 icon buttons. 52 px high, blurred translucent background.
- **Desktop (≥ 1024):** left vertical sidebar (240 px) replaces the bottom nav; Today becomes a two-column layout (timeline left, risk and deadlines right).
- Safe areas: respect `env(safe-area-inset-*)`. Declare `viewport-fit=cover` expectations in `DESIGN_NOTES.md` for the logic agent.
- Touch targets ≥ 44×44 px, spacing between adjacent targets ≥ 8 px.

---

## 3. Motion and feedback

Motion exists to **confirm an action or explain a change**, never to decorate.

| Event | Behaviour | Duration |
|---|---|---|
| Tap on a button | Press state: scale .98 + surface darkens | 80 ms |
| Mark a class present/absent | Row status chip cross-fades; subject percentage numerals tick (count) only when value changed | 180 ms |
| Sheet open/close | Slide up with ease-out, backdrop fades | 240 ms |
| Toast with Undo | Slides in from the bottom, stays 5 s, Undo is a text button | 200 ms |
| View change | Content fades (opacity only), no slide, no stagger | 120 ms |
| Punch-window countdown | Numerals update in place; no pulsing glow. Last 2 minutes the text colour shifts to amber, last 30 s red | none |

Rules:
- Use `transform` and `opacity` only. No animating layout properties.
- Every animation is a one-shot triggered by user action or a state change. **Nothing animates on re-render, scroll, or idle.** No infinite loops except a spinner (and local data should never need a spinner).
- Respect `prefers-reduced-motion` and the in-app Motion toggle: when reduced, replace motion with instant state change (`animation: none`, `transition: none`). Never use a near-zero duration (it causes strobing).
- No skeleton shimmer. Local data appears immediately.

---

## 4. Components (design each one with all listed states)

For every component, provide light + dark, default / pressed / focus-visible / disabled, and the edge cases named.

1. **Status badge** — pill with icon + word, 5 statuses (§2.4). Sizes: small (inline) and regular.
2. **Percentage figure** — large tabular number with a small `%`. Variants: display (hero), headline (cards). Shows `—` when no data.
3. **Margin indicator** — a compact line like "Can miss 3 more" / "Attend next 4 in a row". Text first, small bar optional. Must read as information, not encouragement to skip.
4. **Attendance bar** — thin 6 px track with a tick mark at the threshold (default 75%). Fill colour follows status. The threshold tick is always visible.
5. **Subject chip / dot** — colour dot (12 px) + subject name. Subject colours come from a fixed 10-colour palette that works in both modes and never collides with the status colours (avoid pure red/green/amber; use blue, indigo, purple, pink, teal, cyan, brown, slate, olive, orange-brown).
6. **Session row (class row)** — time column, subject chip, room, and the two primary actions **Present / Absent** as large segmented buttons (≥ 44 px, equal width), plus an overflow "⋯" for Cancelled / Late punch / Note / Reset. A late class offers a one-tap "Teacher marked me present". Lab classes show a small "Lab" tag (display only). States: upcoming, ongoing (with punch countdown), past-unmarked (dashed), present, absent, late, cancelled. A marked row collapses its actions into a status chip with an "Edit" affordance.
7. **Punch countdown card** — the hero of Today: "NEXT CLASS", subject, room, time, and a status line: "Starts in 12 min" → "Punch in by 09:10 · 7 min left" → "Punch window closed". Prominent but calm: surface card, not a coloured banner, except last-30-second red text.
8. **Subject attendance card** — name, `attended/held`, percentage, status badge, attendance bar with threshold tick, margin line, remaining classes, expandable what-if stepper (– / + control with live result), and a **recent-classes strip**: the last 4 classes as small markers (present = check, absent = x, late punch = clock, never colour alone) with a "View class log" action that opens the subject log. The card's headline line is the plain-language margin ("You can miss 3 more").
9. **Risk list item** — compact row: status icon, subject, percentage, one-line action ("Attend next 3 in a row").
10. **Deadline row** — subject dot, title, kind chip (assignment/test/quiz/lab/exam/viva/project), due countdown ("in 2 days", "due 5 h ago"), weight chip, checkbox (44 px target). Overdue rows get a red left rule and red countdown, not a red background.
11. **Exam countdown tile** — large day count ("12 days") with subject and date; horizontally scrollable strip of up to 3.
12. **Form controls** — text input, number input (with steppers on desktop only), time input, select, segmented control, toggle, day-of-week tabs, colour swatch picker. 48 px tall fields, 16 px text, visible labels (not placeholder-only), inline validation message below the field in red with an icon.
13. **Bottom sheet** — used for add/edit slot, mark options, catch-up, share, confirm. Drag handle, title, content, sticky primary action at the bottom. On desktop becomes a centred modal (max 560 px).
14. **Toast** — message + optional Undo; sits above the bottom nav; max one visible at a time.
15. **Banner (inline)** — for "6 classes unmarked — fix", "2 late punches — ask your teacher", "Last backup 9 days ago", "Offline". Neutral surface with an icon and one action; dismissible only where noted. Never full-width coloured blocks.
16. **Empty state** — small icon, one sentence, one button. No illustrations.
17. **Wizard step shell** — progress indicator ("Step 3 of 7" with a thin bar), one task per screen, Back and Next/Skip, sticky bottom action.
18. **Share/Import preview card** — read-only summary (term, subject list with dots, slots per day) with two actions: "Use this setup" / "Merge into mine".
19. **Timeline** — vertical list of today's sessions with a "now" marker line between past and upcoming classes.
20. **Segmented control / tabs** — for All / At risk / Unmarked and Mon–Sat day tabs. Selected = filled surface-2 with text, not accent-coloured text on accent.

---

## 5. Screens to design (each at 390 px and 1280 px, light and dark)

For every screen, design the **populated**, **empty**, and any noted **special** states.

### 5.1 Today (home)
Order: greeting + date → **Punch countdown card** → Today's timeline (session rows) → day-end prompt (when relevant) → Attendance risk list → Due soon (max 3) → banners (unmarked / backup).
- The first screenful must answer: *what's next, am I safe, what's due.*
- Day-end prompt: "Attended all 5 classes today?" with **Yes, mark all present** and **Review**.
- States: class in progress (punch window open), between classes, all classes done, no classes today (holiday/weekend: calm message + next class date), before first class, first run with nothing set up (leads into setup), offline banner.

### 5.2 Attendance
College rule that shapes this screen: each subject has ONE combined percentage (lecture and lab classes together, same weight), per subject, never split into theory vs lab and never an overall card by default.

Overall card on top (only if the policy includes an overall rule) → filter segmented control (All / At risk / Unmarked) → list of subject attendance cards sorted worst-first.
- Special states: every subject safe (calm confirmation line), a subject with `unreachable` (clear, non-alarming explanation text block), no data yet, unmarked-classes banner.
- **Subject log (drill-down):** header with the card summary, then sessions grouped by week, newest first; each row editable inline via the same Session row component.

### 5.3 Timetable
- Day tabs Mon–Sat (Sun optional), list of slots for the selected day sorted by time, "Add class" button.
- **Add/Edit slot sheet:** subject select, start, end, room, class type segmented (Lecture / Lab / Tutorial), validation states (end before start, overlap warning).
- Week overview for wide screens: 6 columns grid with colour-coded blocks.
- **Term & rules section:** term dates, holiday list (add/remove), threshold, punch window, "unmarked counts as" setting.
- States: empty timetable, many slots, overlap warning, holiday day.

### 5.4 Setup wizard
Seven short screens (welcome, share link/paste, term & rules, subjects, timetable, portal numbers, tracking start/done). One decision per screen, big type, obvious Skip. The **portal numbers** screen shows the live percentage under the two inputs ("22 of 28 = 78.6%"). The final screen is a small celebration without confetti: a check icon, "You're set up", and a button to Today.
- Must feel like a 2–3 minute task. Show progress at all times.

### 5.5 Deadlines
Exam countdown strip on top → groups: Overdue · Today · Next 3 days · This week · Later · Done recently. Group headers are micro eyebrows with counts. Add-deadline is a sheet (title, subject, kind, due date/time, weight) plus a single-line quick-capture field at the top of the screen.
- States: empty, everything overdue, long list, completed items collapsed.

### 5.6 Grades (existing feature, restyle only inside Student mode)
Make it match the new token layer: subject cards, component rows as a tidy table-like list, projected result as a headline figure. Do not change what it shows.

### 5.7 More
Simple grouped list (iOS-style inset groups): Backup & restore, Share my timetable, Export calendar (.ics), Appearance (mode, theme-less: Light/Dark/System, Motion toggle), Feedback, About/Privacy. Legacy features (Inbox, Board, Focus, Sections) appear in a "Classic tools" group.

### 5.8 Sheets and overlays
Catch-up sheet (unmarked sessions grouped by day with "All present" per day), Mark options menu, Confirm delete, Backup reminder, iOS "Add to Home Screen" instruction card, Import share link preview, Crash/recovery screen ("Something went wrong. Download your data, then reload.").

### 5.9 System states (design each once, reuse everywhere)
Offline banner, saving/saved micro-confirmation (text only, no spinner), validation errors, destructive confirmation, and a generic error card.

---

## 6. Voice and microcopy

Write all copy; the logic agent will paste it in. Keep a copy deck in `design/COPY.md`.
- **Plain, warm, short.** Sentences a tired student can read in one second.
- **Answer-first.** "You can miss 3 more." not "Margin: 3".
- **Never scold, never cheer on skipping.** Neutral, factual: "At the edge. One more absence puts you below 75%."
- **Honest about uncertainty:** "6 classes unmarked, numbers may change."
- **No jargon, no exclamation marks, no emoji, no all-caps sentences.**
- Use "class" (not "session") in the UI. Use "portal" for the university system.
- Use the user's configured threshold in text; never hard-code "75%".
- Buttons are verbs: "Mark present", "Add class", "Use this setup".
- Late punch wording: "Late punch. Ask your teacher to mark you present." Never say the student is absent for a late punch; say it is pending until the teacher confirms.
- Example set to include: punch states, all five attendance statuses with action lines, empty states, wizard titles/helpers, error and recovery messages, backup nudge, iOS install card, share/import preview, sync-with-portal wording ("Atlas says 22/28, portal says 21/28. Update to match the portal?").

---

## 7. Accessibility and quality bar

- Contrast ≥ 4.5:1 for text, ≥ 3:1 for icons and UI boundaries, in both modes (verify every token pair you add).
- Visible `:focus-visible` ring: 2 px accent outline with 2 px offset on every interactive element.
- Colour never the only signal (icon + word on every status).
- Targets ≥ 44 px; no hover-only controls; works with one thumb.
- Support Dynamic Type-like scaling: layouts must survive browser text size at 130% without clipping.
- Screen-reader friendly structure: real `<button>`, `<nav>`, `<main>`, `<section aria-labelledby>`, `<ul>` for lists; icon-only buttons have `aria-label`; countdowns use `aria-live="polite"` at low frequency (not every second).
- Layouts tested at 320, 360, 390, 430, 768, 1024, 1280 px wide. No horizontal scroll at any width except intentional strips.
- No layout shift when numbers change (tabular numerals and fixed-width containers).
- Print is not required for Student screens.

---

## 8. Handoff contract with the logic agent

### 8.1 Hooks
- `:root[data-ui="student"]` is set by the logic agent when the user is in Student mode. All your CSS is scoped under it.
- Light/dark: `:root[data-mode="light"|"dark"]` already exists; also support the system default when neither is set.
- Class names use a `st-` prefix and BEM-style naming: `st-session`, `st-session__actions`, `st-session--absent`, `st-badge--below`. No IDs for styling. No inline styles except CSS custom properties for dynamic values (for example `style="--st-fill: 78.6%"` on a bar, `--st-subject: #5E5CE6` on a subject dot).
- Dynamic state is carried by **data attributes**, not by generated class combinations:
  - `data-status="safe|edge|below|unreachable|nodata"` on badges, cards, bars
  - `data-session="present|absent|late|cancelled|excused|unmarked|upcoming|ongoing"` on session rows
  - `data-class-type="lecture|lab|tutorial"` on session rows and timetable slots
  - `data-kind="assignment|test|quiz|lab|exam|viva|project|other"` on deadline rows
  - `data-group="overdue|today|soon|week|later|done"` on deadline groups
  - `data-punch="before|open|closing|closed"` on the punch card (`closing` = last 2 minutes)
  - `data-urgency="normal|soon|overdue"` on due countdowns

### 8.2 Markup rules
- Static prototypes use semantic HTML and realistic fake data (6 subjects, 25 slots, 5 deadlines, a mix of every status).
- Every dynamic text node sits in its own element with a stable class (for example `st-subject-card__pct`) so the logic agent can update it without re-rendering the whole card.
- No external requests anywhere (fonts, images, scripts, CDNs). Everything inline or local.
- No JavaScript in prototypes except tiny, clearly commented demo toggles (sheet open/close, tab switch). Real behaviour is the logic agent's job.

### 8.3 Files you deliver
```
design/
  DESIGN_NOTES.md        # tokens, components, decisions, scale, motion table
  COPY.md                # full microcopy deck
  REQUESTS.md            # data/behaviour you need from the logic agent
  icons.svg              # symbol sprite
  prototype/
    index.html           # links to every screen and state
    today.html, attendance.html, subject-log.html, timetable.html,
    slot-sheet.html, wizard-1..7.html, deadlines.html, more.html,
    sheets.html, states.html, components.html (every component, every state)
src/css/student.css      # the single stylesheet; tokens first, then base, then components, then screens
```

---

## 9. Order of work (matches the logic agent's phases)

1. **Foundations:** tokens, type scale, icons sprite, `components.html` showing every component in light and dark. (Needed first; everything else depends on it.)
2. **Setup:** wizard screens, timetable editor, slot sheet, term & rules.
3. **Core daily loop:** Today, session rows, punch card, Attendance, subject log, catch-up sheet. *This is the most important design work. Spend the most care here.*
4. **Deadlines:** list, groups, add sheet, countdown tiles.
5. **Sharing and safety:** share/import preview, backup nudge, iOS install card, recovery screen, More menu.
6. **Polish:** desktop layouts, 320 px and 768 px pass, reduced-motion pass, contrast audit, copy pass.

---

## 10. Acceptance checklist (the owner will review against this)

- [ ] On a 390 px phone, the Today screen answers "what's next, am I safe, what's due" without scrolling.
- [ ] Marking a class takes exactly one tap, and the target is ≥ 44 px.
- [ ] Every status is understandable in greyscale (icon + word present).
- [ ] No gradients, glow, grain, aurora, serif fonts, or emoji icons anywhere in Student mode.
- [ ] No external font, image, script, or CDN request.
- [ ] Light and dark both pass contrast checks; a table of measured ratios is in `DESIGN_NOTES.md`.
- [ ] Reduced-motion mode removes all non-essential motion and does not strobe.
- [ ] Nothing animates on idle, scroll, or re-render. No layout shift when values change.
- [ ] 320 px to 1280 px: no clipping, no unintended horizontal scroll.
- [ ] Classic mode looks exactly as before (verify by diffing screenshots).
- [ ] All screens and states in §5 exist as prototypes in both modes.
- [ ] Copy deck complete; no hard-coded "75%".

---

## 11. Do-nots (final reminder)

Do not edit logic, storage, tests, the service worker, or Classic mode. Do not invent features or screens that are not in §5. Do not add dependencies. Do not add a second accent colour or any decorative effects. Do not push to `main`. When unsure, choose the calmer, simpler option.
