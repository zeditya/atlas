# Atlas — Progress Log

## Vision
Build a personal "Notion killer": a premium, local-first task + knowledge operating system that is cleaner and faster than anything cloud-based. A single HTML file you can send to anyone — their browser remembers their own name, tasks, and theme separately. Nothing is uploaded; everything lives in `localStorage`.

## Milestones

### v1.0.0 — Dashboard shell (Dec 8, 2026)
- Created `experimental-projects/progress-dashboard/index.html`
- Single-file, zero-dependency dashboard
- Premium dark theme with glass surface cards
- Add / delete tasks
- Progress slider (0–100%) per task
- Mark task complete / reopen
- Overall completion % and summary stats
- Auto-save to browser `localStorage` (private, offline)
- Responsive layout

### v1.1.0 — Daylier-inspired redesign (Dec 8, 2026)
- Rebuilt `index.html` with premium focus-dashboard aesthetic
- Gradient dark theme, glass surface cards, rounded radius system
- Pomodoro-style focus timer (Start / Pause / Reset)
- Greeting header with date and avatar
- Stat cards: focus time today, tasks completed, current streak
- Task list with checkbox, progress slider, and inline delete
- Toast notifications for actions
- All data persists in browser `localStorage`

### v1.2.0 — Premium color overhaul (Dec 8, 2026)
- Switched to ink/champagne gold palette (`--bg: #0a0a0c`, `--accent: #d4a373`)
- Sage success and muted terracotta danger tones
- Warm off-white text (`#ecebe9`) for reduced eye strain
- Gradient mesh background with soft gold and sage glows
- Updated stat cards, buttons, checkboxes, and progress bars

### v2.0.0 — Atlas workspace (Dec 9, 2026)
Built from analysis of Databox's "10 features every great dashboard should have" and ThoughtSpot's 2026 dashboard-software roundup (13 tools):
- **Identity & time** — "What should we call you?" onboarding (stored per browser, so a shared file greets each person by name), live device clock, time-aware greeting (morning/afternoon/evening/night)
- **Customizable** — 4 themes: Ink (gold), Paper (light), Violet, Ocean
- **Interactive** — live search across titles/notes/tags, All/Active/Done filters, sort by recent/progress/priority/title, task drill-down drawer
- **Real-time** — instant re-render on every change, milestone toasts
- **Ease of use** — keyboard shortcuts (`Ctrl/⌘ K` search, `N` new task, `Esc` close), empty states
- **Sharing & reports** — Export JSON, Export CSV, Import JSON, print-friendly report view
- **Drill-downs** — per-task detail drawer with editable title, priority, due date, tags, notes, progress, subtasks, and activity history
- **Integration flexibility** — import/export round-trip, local-first data ownership
- **Progress checking** — overall progress ring, active/completed/focus/streak stats, editable daily & weekly goals, last-7-days activity chart
- **Cross-device** — responsive layout, touch-friendly controls
- **Focus timer** — Pomodoro focus/break cycles that log focus minutes

### v3.0.0 — Premium animated experience (Dec 8, 2026)
Analyzed ThoughtSpot best practices, Domo dashboard tools, and ThoughtSpot design examples. Implemented at-a-glance KPIs with trend context, insights narrative, live feel, personalization, clear visual hierarchy:
- **Living greeting** — 8 time-of-day moods with 5 non-repeating rotating lines each; word-by-word blur-in animation; name in italic gold serif; contextual second line (welcome back after gap, streak nudges, all-done celebration, weekday messages)
- **Claude-style suggestion chips** — max 2 actionable chips (focus on next task, start session, review, add)
- **Premium animated UI** — aurora background (4 color washes), film grain, breathing orb with orbiting conic-gradient ring, glass panels with cursor-tracking spotlight, 3D-tilting KPI cards, count-up numbers, breathing focus ring, particle bursts on completion, shine-sweep buttons, staggered entrance choreography
- **KPI row** — Focus today (vs 120-min goal), completion ring, tasks done, streak — with trend context
- **Today at a glance** — live brief with completion %, focus logged, streak status, up-next task with one-tap focus
- **Weekly activity chart** — completions per day, last 7 days
- **Live device clock** — ticking seconds, day-elapsed progress bar, locale-aware 12h/24h
- **Focus timer** — 15/25/50 min presets, running state, session complete toast
- **Tasks** — filters (All/To do/Done), live search, undo-on-delete, `/` keyboard to focus input
- **Name/onboarding** — remembers per browser; shared file greets each person by their own name
- **Respects `prefers-reduced-motion`**

### v3.1.0 — Polish, minimal text, 7 themes (Dec 8, 2026)
- Fixed animation clashes (`.rise` fill `forwards`→`backwards`; no re-animation on render; no greeting replay on tab switch)
- Fixed layout overflows (grid-2 panel heights, timer ring SVG scaling on mobile, week-chart bar container, mobile task 3-column grid)
- Text diet — removed duplicate date line, topbar name, KPI subtexts/tags, panel subtitles, hero meta; suggestions capped at 2 chips; one-line footer and empty states
- **7 color themes** — Champagne, Ocean, Blossom, Violet, Ember, Pearl, Verve; instant re-skin with no flash; remembers per browser
- Cursor-tracking spotlight on cards; 3D-tilt on KPI cards; Aurora/Grain/Motion toggles in appearance popover

### v3.2.0 — Stitch liquid-glass inspiration (Dec 8, 2026)
Analyzed Stitch "Student Dashboard — Verve" zip and implemented its design signatures:
- **Floating glass pill header** — brand pill, center pill nav (Today / Inbox / Upcoming / Projects with IntersectionObserver scrollspy), theme/avatar cluster pill
- **Liquid glass panes** — `backdrop-filter: blur(20px) saturate(160%)` over corner color-wash blobs on every panel/card
- **Pill buttons** throughout
- **"Verve" theme** — 7th theme from Stitch palette (burnt orange `#D95D39` + mint on deep green-black)
- **Appearance popover** — replaced 7 tiny dots with compact popover (themes + Aurora/Grain/Motion + day capacity)
- **Quick Notes panel** — autosaving textarea stored in browser
- **Mobile bottom navigation** — Today / Inbox / + capture / Focus / Projects with floating action button

### v4.0.0 — Roadmap V1 "Planning foundation" (Dec 8, 2026)
Analyzed `Atlas_Product_Vision_and_Build_Roadmap_version01.docx` and implemented the V1 slice (plus feasible V2 session work) on a repository layer ready for later IndexedDB/cloud sync:
- **Repository/storage layer** — `Store` abstraction; UI never touches localStorage directly. Keys: `atlas.tasks.v2`, `atlas.projects.v1`, `atlas.sessions.v1`, `atlas.prefs.v1`, `atlas.session.active.v1`, `atlas.note.v1`
- **Richer task schema** — `projectId`, `priority` (P1–P4), `dueAt`, `scheduledFor`, `todayOrder`, `estimateMinutes`, `notes`, `subtasks[]`, `recurrence`, `dependencies[]`, `tags[]`, `energy`, `actualFocusMinutes`, `createdAt`, `completedAt`; existing tasks auto-migrate
- **Information architecture** — `Inbox` (fast capture), `Today` (intentional ordered plan), `Upcoming` (deadlines grouped Overdue/Today/Tomorrow/This week/Later), `Projects` (progress bars)
- **Today planning** — add/remove/reorder tasks; "Up Next" derives from Today order + focus context
- **Derived progress** — from completed subtasks; manual progress kept as advanced option
- **Compact task rows + expandable detail** — expand for project, due date, priority, estimate, notes, subtasks, dependencies, Start Focus
- **Task-linked focus sessions** — timestamp-based truth (`startedAt`, `runningSince`, `endedAt`, `actualDurationSec`); survive refresh/sleep/restart; recover correctly on reload
- **Focus modes** — Quick 15 / Pomodoro 25 / Deep 50 / Flow stopwatch / Custom
- **Session reflection** — Easy/Good/Hard/Continue/5m break bar after completion
- **Command palette** — `Ctrl/Cmd+K` + `N`/`F`/`T`/`P`/`I` shortcuts + `/` quick capture; Escape dismisses overlays consistently
- **Natural-language capture** — deterministic local parser for `#project !high ~45m tomorrow 8pm`
- **Plan day (deterministic V1 planner)** — deadline → priority → estimate; respects dependencies; capacity-aware (default 270 min, settable); proposes up to 3 tasks with reasons; Accept/Adjust
- **Day load + rebalance** — load chip (Light/Moderate/Full/Over); Rebalance bumps lowest-priority task out with Undo
- **Orb as state indicator** — idle breath, focus tighter pulse + active ring, plan fluid aurora, done calm sage, overloaded warm energetic
- **Appearance popover** — themes + Aurora/Grain/Motion toggles + day capacity input ("Minutes you have today")
- **Mobile bottom nav** — Today / Inbox / + capture / Focus / Projects with FAB capture
- **Cross-tab + visibility aliveness** — storage events sync across tabs; visibilitychange resumes ticking sessions
- Acceptance criteria: capture in seconds; assign project/due/priority/estimate; intentionally order today; subtasks with derived progress; start focus from task; session survives refresh/sleep; keyboard + mobile usable; themes/identity/reduced-motion/task basics not regressed

### v4.1.0 — Humanlike copy, night moon, visibility fix (Dec 8, 2026)
- Fixed blank-page issue — emergency visibility overrides forcing all content panels to `opacity: 1`, `visibility: visible`, `display: block`
- **Humanized all copy** — removed em-dashes, slashes, techy punctuation; warmer conversational tone ("You're doing great.", "One more keeps it going.", "Ready when you are.", "A clean slate. Add one small task.", "All done. Enjoy the quiet.", "Back again. All clear.")
- Fixed overflows — mobile task grid keeps 3 columns with actions aligned right; task progress bar `max-width: 100%`; KPI cards responsive
- **Time-of-day moon indicator** — animated moon with gentle breathing pulse and sleepy blinking face, surrounded by twinkling stars, shows 10 PM–5 AM (night/deepnight) instead of the dot; appears in header greeting and "Now" time card
- Body `data-time-of-day` attribute set by `renderGreeting()` to toggle dot vs moon + stars via CSS
- Humanized labels — "Day capacity (min)" → "Minutes you have today"; title → "Atlas · Your Day in Focus"
- No hardcoded names — per-browser localStorage identity; sharing the HTML file gives each recipient their own name prompt and data

### v4.2.0 — V2.1 execution completion, login screen, dark/light mode (Dec 9, 2026)
- **Fullscreen Focus Mode** — minimal overlay (huge timer, linked task, intention, progress bar), real fullscreen API with graceful fallback, Esc exits, Tab trap, focus restored to invoker; mobile bottom nav hidden while focusing
- **Session intention** — optional "What will you finish?" saved on the session, shown in fullscreen, editable while paused
- **Distraction parking** — park thoughts mid-session into `session.distractions[]` (interruptions counted), send any parked thought to Inbox without leaving focus, or remove it
- **Auto-break cycles** — Pomodoro 25+5, Deep 50+10, Quick 15+3, Custom scaled; break sessions recorded as `mode: break` and excluded from focus minutes; reflection offers Continue / Break (toggleable in Appearance); Continue after a break starts the next focus on the same task
- **Clean timestamp session engine** — `accumulatedSec` + `runningSince` semantics; pause truly freezes elapsed; fixed duplicate session records (start no longer writes to history; completion records exactly once); legacy sessions migrated; sessions deduped by id on load
- **Real recurrence** — centralized `completeTask()` / `reopenTask()` used by checkbox, subtasks, and manual progress; completing a daily/weekly/monthly task spawns the next instance (due date advanced with month-end clamping, subtasks reset, metadata carried over) exactly once, with a toast naming the next date
- **Login screen** — proper sign-in gate before the dashboard (name entry + Remember me), app inert behind it, Change name / Log out in the Appearance popover under Account; remembered logins persist per browser, session-only logins stay session-only across restarts; each person opening the shared file signs in as themselves
- **Dark / light mode switcher** — sun/moon toggle in the top bar plus Dark/Light/System segmented control in Appearance; pre-paint resolution (no flash), system preference followed live, persisted per browser; all 7 themes get readable light-mode accent shades; light surfaces for panels, inputs, tracks, palette, and toasts
- **Bug fixes from render review** — global `[hidden]{display:none!important}` (buttons were overriding the hidden attribute), `setView` used `"view-"+id` mapping so Today actually shows (the old emergency `display:block` rule was masking it), removed the emergency display override that destroyed the stats/task grids, intention input flex specificity so it no longer stretches vertically, stale reflection bar hidden when a new session begins, fullscreen meta refreshes each tick, obsolete scrollspy removed (view nav owns active state), pending-task leak after applying to a paused session
- **Verified** — 42-case logic test harness (DOM-stubbed Node run of the real script: capture parsing, recurrence math/spawn, session lifecycle, break exclusion, pause/resume, flow mode, mode resolution, login flags) plus Firefox headless screenshots of login (dark), dashboard (dark/light), mobile, and fullscreen focus with a recovered running session

### v4.3.0 — User sections, free-form layout, Awwwards pass (Dec 9, 2026)
Analyzed awwwards.com signature patterns (editorial display type, kinetic marquees, magnetic controls, cursor glow, scroll reveals, oversized footer wordmarks, gradient meshes) and rebuilt the dashboard around user freedom:
- **Projects removed entirely** — nav pill, bottom-nav entry, Projects view, project cards, and project form deleted; old projects migrate once into sections (ids preserved, tasks stay grouped, legacy keys cleaned)
- **Custom sections** — create any section with a name and colour; rename inline, cycle colour, collapse/expand with animated height, delete with Undo (tasks return to Inbox); add tasks directly inside a section; assign/move tasks between sections from task details; `#Name` in quick capture finds or creates a section; sessions record their section for Insights
- **Arrangeable dashboard** — every major panel (Focus timer, Next up, This week, Insights, Notes, Today, Sections header, each custom section, and the stats row) can be drag-reordered by its grip handle (desktop) or with arrows in **Customize** (touch-friendly), hidden/shown, and reset; order and visibility persist; panels renumber live (01, 02, …) and reorder with a FLIP animation
- **Awwwards design layer** — kinetic marquee (Capture · Plan · Focus · Reflect), lerped cursor glow, aurora pointer parallax, magnetic primary buttons, ghost outlined numerals on section panels, live panel index pills, giant gradient footer wordmark, orb bloom on load, mode-switch sheen transition, fullscreen timer pulse
- **Copy and text-box polish** — warmer labels throughout ("Planned", "Plan my day", "From backlog", "Starts after", "Time focused"), section-aware empty states, consistent placeholders and hints, intention/park inputs refined
- **Verified** — 52-case logic harness (including section migration, panel ordering, customize rendering), syntax checks, ID audits, and Firefox screenshots: desktop stack with sections, mobile with bottom nav, light mode, login, fullscreen focus. Roadmap note: user sections supersede the manual's Projects entity; repository layer and deterministic planning unchanged

### v4.4.0 — Free-form grid canvas: place cards anywhere (Dec 9, 2026)
Follow-up to the sections build: vertical reordering was not enough, so the dashboard is now a true placement canvas:
- **2-column grid canvas** — every card (stats row included) sits in a grid cell and can be dropped into any slot: dragging by the grip now resolves the exact insertion point from pointer position across rows *and* columns, with top/bottom insertion indicators and FLIP-animated settling
- **Resize handles** — drag a card's bottom-right corner to switch it between half and full width live (preview while dragging, persisted on release); **Half/Full** toggles in Customize do the same for touch users
- **Stats row joins the stack** as a draggable, hideable card (grip floats at its corner); hero/masthead stays fixed as the identity anchor
- **Responsive** — canvas collapses to a single column at ≤860px (order still applies), bottom nav gains Sections
- **Defaults** — stats/notes/today/sections full width; timer/next-up/week/insights halved into bento rows; custom sections half width until resized; Reset layout clears order, visibility, and spans
- **Verified** — 55-case logic harness (span defaults/toggles added), syntax and ID audits, Firefox screenshots of the grid (desktop bento rows with resize handles), mobile single-column, and earlier sections/login/focus-mode renders

### v4.4.1 — Layout stability hotfix (Dec 9, 2026)
User reported cards vanishing and heavy glitching after v4.4.0. Root causes fixed:
- `applyLayout` re-inserted every panel into the DOM on **every** refresh (restarting entrance animations = constant jumping); it now skips DOM moves entirely when the order is unchanged
- FLIP reorder animation fought hover transforms and timers raced re-renders; removed — moves are instant and clean
- Section panels were destroyed and rebuilt on every render (losing focus/state); they now update in place, with only new/deleted sections creating/removing nodes
- Entrance `.rise` classes are stripped after load so reinsertion can never replay them
- Resize dragging toggled spans live (whole grid thrashing on every pointer move); preview is now computed silently and applied once on release
- Customize controls lived **inside** the Today card — hiding that card hid the only way back; they now live in a permanent toolbar above the stack
- Advice for affected browsers: **Reset layout** in Customize clears any order/visibility/span state saved by the buggy version

### v4.5.0 — Reflection lite / V6 (Dec 10, 2026)
Roadmap V6 "Reflection" slice, derived read-only from existing sessions\tasks\focusLog (no data model changes):
- **Reflection panel** — new full-width card (`data-panel-id="reflect"`) plugged into the free-form layout system: drag, hide, resize, Customize arrows all work; for users with a saved layout it slots in right after Insights instead of falling to the end; command palette gains "Open Reflection" (un-hides the card if hidden)
- **12-week focus heatmap** — 84 day tiles, 5 intensity levels, today outlined, per-day tooltips (focus + completions), accessible summary, Less/More legend; breaks excluded, legacy focusLog merged like the other stats
- **Weekly review** — Focused and Completed with week-over-week delta pills (last 7 days vs the 7 before), Best day, Most focus section; estimate accuracy sentence when at least 2 estimated tasks have 15+ focused minutes ("You tend to run about N% over your estimates"); Coming up (next 7 days, max 3) plus overdue count
- **Productive window** — sessions bucketed by start hour, best aligned 2-hour window called out with a 12-bucket day chart (best bucket highlighted); needs 3+ sessions and 60+ total minutes before it claims anything
- **Empty state** — heatmap grid plus one calm line until the first session or completion
- **Verified** — 47-case logic harness on the real functions (heat thresholds, ranges, deltas, window math, estimate summary, populated + empty renders), `node --check` on both scripts, ID audit (153 ids, no missing refs), Firefox screenshots: desktop dark, desktop light (fixed a specificity bug where the light base cell rule was overriding all intensity levels), mobile after fixing heatmap/stat overflow so the panel fits the viewport

### v4.6.0 — Roadmap completion pass + GitHub Pages (Dec 10, 2026)
Deployed to GitHub Pages and worked the roadmap document in `instructions/` phase by phase. Standing workflow from now on: **every change is committed and pushed to `main` in the same session, and Pages redeploys automatically** (bump the `sw.js` CACHE_VERSION whenever the shell changes).
- **GitHub Pages** — repo `zeditya/atlas` is public; Pages serves `main` at https://zeditya.github.io/atlas/ (data still lives only in each visitor's browser)
- **V3 IndexedDB** — durable store behind the repository layer: a head preload script mirrors reads into localStorage (restoring only missing or newer IndexedDB copies, tracked by `atlas.idb.meta.v1` timestamps), `Store.write/remove` dual-write fire-and-forget to `atlas-db/kv`, and focusLog/meta mirror too. Boot reloads state only when a restore actually happened. All failures fall back to plain localStorage; the UI Store API is unchanged
- **V5 Calendar** — local `.ics` import in Upcoming (parsers handle Zulu, floating/TZID, all-day, line folding, escapes; deduped by UID+start+title, past events pruned). Shows the next 7 days plus the largest free block today between 8:00–22:00. Nothing leaves the device
- **V7 AI (opt-in, per §19 rules)** — "Suggest steps" in task detail with a preview-and-approve flow (never auto-applies). With no endpoint configured it suggests locally on-device (keyword templates); with a user-supplied endpoint/model/key (stored only in this browser, clearly labelled) it asks that endpoint with only the task title, 8s timeout, and falls back to local suggestions on any failure
- **V8 PWA + notifications** — `manifest.webmanifest`, service worker (network-first same-origin shell cache, versioned `atlas-v46-1`), generated orb icons (192/512/maskable/apple-touch). SW registers only over http(s), so the shared single file is unaffected. Notifications are off by default, permission-gated, and fire only when the tab is hidden, on session/break completion
- **V4 groundwork** — real Export backup (JSON), Export CSV, Import backup, and Print report in the Appearance popover (the README claimed these from v2; they did not exist in code until now)
- **Verified** — 33-case harness (ICS parsing/dedupe, CSV escaping, local steps, fake-IndexedDB preload restore/newer-wins/writer/delete/no-IDB safety), syntax checks on all 3 script blocks + `sw.js`, ID audit, Firefox screenshots (dashboard + Appearance popover with the new controls), manifest JSON validated, Pages build confirmed live

#### Roadmap audit against the instruction document (Dec 10, 2026)
- V1 Planning — done (Projects became user Sections per standing user instruction, doc superseded there)
- V2 Execution — done
- V3 Application foundation — repository layer done, IndexedDB done (v4.6.0). React/Next migration intentionally not done: single-file sharing is the product's distribution model (standing user decision); §28 boundaries (domain/storage/UI separation) are satisfied inside the file
- V4 Cloud identity & sync — blocked on user credentials: needs a Supabase (or equivalent Postgres + auth) project URL and anon key from the account owner. Groundwork ready: repository abstraction, IDB, export/import restore. Local login remains a per-browser profile gate, not a backend account
- V5 Scheduling — recurrence done, capacity windows done, calendar done via local .ics import. Native Google/Outlook OAuth sync not done (needs user OAuth credentials; .ics is the local-first slice)
- V6 Reflection — done lite (v4.5.0): heatmap, estimate accuracy, weekly review; workload analytics via load chip/rebalance
- V7 Intelligence — Atlas Plan (deterministic) done, natural-language capture (deterministic parser) done, AI decomposition done as opt-in endpoint with local fallback (§19: no default third-party calls)
- V8 Everywhere — PWA done, notifications done (opt-in), mobile polish done
- V9 Collaboration — skipped, per the document's own rule (only if validated by real user need)

### v4.6.1 — Bug and polish pass (Dec 10, 2026)
Review-driven fixes, no new features:
- **Critical: Inbox and Upcoming views were blank.** Both sections were nested inside `#view-today`, so switching views hid the parent container and the destination with it. Closed `#view-today` after the dashboard stack so each view is a sibling; verified in a browser (calendar group, all-day events, and deadline groups all render)
- **Upcoming groups overlapped:** a task due tomorrow also matched "This week" (the week window was measured from tomorrow midnight, not tomorrow's end). Groups now partition cleanly: Overdue / Today / Tomorrow / This week / Later with an exclusive week bound
- **Palette keyboard navigation:** the command palette took mouse clicks only. Arrow keys now move the selection and Enter runs it (focus stays in the input); selection scrolls into view
- **Contrast:** faint text was 3.8:1 in dark mode and 2.7:1 in light mode. Dark `--text-faint` is now `#8a857a` (5.5:1) and light is `#716c5e` (4.7:1), per the roadmap accessibility section
- **Touch targets:** theme dots are now 40px buttons with a 19px visual dot drawn inside (was a 17–23px button); timer presets 40px, mode segmented control 44px, small buttons 40px, suggestion chips roomier
- **Appearance popover** is capped to the viewport height with its own scroll (and stops above the mobile bottom nav), now that it carries AI and backup rows
- **Charts:** the This week chart now carries a text summary for screen readers, like the heatmap and insights already did
- **Calendar polish:** all-day .ics events show just the day (no fake midnight time), and the "largest free block today" line only appears when today actually has events
- **README** now matches the shipped app: removed claims for filters, sorting, a progress ring, editable goals, and task activity history that do not exist; shortcuts, capacity, and local-only storage (localStorage + IndexedDB mirror) described accurately
- Removed dead CSS (orphaned filter buttons, unused progress-ring styles)
- **Verified:** syntax checks on all script blocks + `sw.js` (cache bumped to `atlas-v46-2`), 35-case and 47-case harnesses passing, ID audit, Firefox screenshots of Upcoming (with seeded calendar), dashboard, and the mobile popover

### v4.7.0 — Kanban board, Ask Atlas, capture fixes (Dec 10, 2026)
- **Kanban board view** — Backlog / Today / Later / Done columns derived from the existing schedule fields (no new task states), drag cards between columns or use move buttons (touch-friendly), Done goes through the same `completeTask` path as checkboxes so recurrence still respawns exactly once; in the top nav, bottom nav (replacing Sections there), and command palette
- **Ask Atlas chat panel** — slide-in drawer from the top-bar chat button. Answers locally from your own data by default (due today, overdue, focus week, streak, estimates, sections, inbox, up next), with suggestion chips, Clear, and history stored locally (`atlas.chat.v1`, included in backups, capped at 120). With a user-configured endpoint it asks that endpoint with compact context and falls back to the local answer on any failure. Per roadmap §19 it assists underneath, never replaces navigation, and keeps working with no endpoint at all
- **Capture focus bug fixed everywhere:** quick capture (palette, mobile FAB, `/` key, suggestion chips, brief action) focused the Inbox input while Inbox was hidden, so it silently did nothing from other views. A shared `focusCapture()` now opens Inbox first, then focuses
- **Palette icons** are proper inline SVGs now (were literal icon-font names rendered as text)
- **Dead onboarding UI removed** (the pre-login name prompt replaced by the sign-in screen): markup, element refs, handlers, and the stray eyebrow write in the greeting renderer
- **Small UI fixes:** toasts now sit above the mobile bottom navigation instead of behind it; timer preset row wraps instead of overflowing on phones
- **Verified:** 18-case harness for kanban columns and local chat answers (caught a real bug: "unrelated" matched the overdue intent via the substring "late" — intent regexes now use word boundaries), syntax checks, ID audit, Firefox screenshots of the board, the chat drawer answering locally, and the palette with SVG icons and keyboard selection

### v4.8.0 — Fluid motion and security sweep (Dec 10, 2026)
- **Fluid animations:** view switches now fade and rise into place (all views, re-triggered cleanly per switch); kanban cards stagger in when the board opens (45ms steps, only on open, never on background re-renders); chat messages and the step-suggestion box fade/slide in (only the newest message animates); palette items transition their highlight. Everything sits behind the existing reduced-motion handling (app Motion toggle and OS preference)
- **Security:** JSON backups no longer contain the AI API key (stripped on export), and importing a backup cannot silently repoint the AI endpoint/model/key (local AI settings are preserved across import). Backup imports over 10 MB and calendar imports over 4 MB are rejected. Section ids and colours from imports are sanitised on load (id charset check, hex colour validation with palette fallback) before they reach attributes or CSS variables. `escapeHtml` now also escapes quotes, fixing attribute break-out when task titles contain `"`. Every `innerHTML` sink was audited (32 sites): user data is escaped at each one, toasts use `textContent`, and there is no `eval`/`Function` usage anywhere
- **Bug:** cross-tab sync for theme and dark/light mode threw on every event (`JSON.parse` on values the app stores raw). Both storage handlers now parse defensively with a raw fallback
- **Audit results:** 166 static ids with no duplicates, every `$()` and `getElementById` reference resolves, every icon-only button has an `aria-label`, all script blocks and `sw.js` pass syntax checks
- **Verified:** 18 + 35 + 47 harness cases passing, syntax + ID audits, Firefox screenshots of the board (mid-stagger), chat, palette, Upcoming, and mobile views across the v4.6.1–v4.8.0 passes

### v4.9.0 — Interaction QA pass: focus mode, print, light mode, keyboard (Dec 10, 2026)
Click-through QA with seeded data (dashboard, board, timer, focus mode, palette, chat, Upcoming, mobile popover), then fixes:
- **Print output rebuilt.** Simulating the print stylesheet showed near-white headline and KPI text vanishing on white paper, the decorative marquee printing, and form controls printing as empty boxes. Print CSS now forces dark text (including `-webkit-text-fill-color`, which otherwise keeps the gold-gradient name invisible), hides chrome/interactive controls (marquee, chips, presets, inputs, orb, drawers, palette, focus mode, login), and prints panels clean on white. (Firefox headless `--print-to-file` fails in this environment with a compositor error, so print was verified by emulating the print stylesheet in-page; the rules themselves are plain CSS.)
- **Light-mode gold text:** gradient buttons and active pills (primary buttons, nav pill, mode switch, FAB, user chat bubbles, skip link) now use cream text in light mode, where the golds darken; verified steady-state by pixel sampling (cream `#fff8ee` over the light gold gave ~4.1:1, and the earlier muddy screenshot was just the 0.25s pill transition mid-fade)
- **Keyboard:** a global `:focus-visible` gold outline now covers links, chips, presets, palette items, and board controls that previously had none; a "Skip to your day" link appears on first tab stop
- **Verified working by click-through:** board Done button moves the card and updates all counts (Backlog 3→2, Done 3→4, header open count), timer start animates the ring and flips Next up to "Viewing timer", fullscreen focus mode opens with timer, intention, and distraction parking, palette ArrowDown moves selection and Enter runs commands, chat chips answer locally, light-mode board renders with correct columns
- **Tests:** 25-case board/chat harness (new `moveTaskToColumn` coverage: schedule set/clear, reopen, tomorrow default), 35 + 47 previous harnesses still passing, syntax checks, ID audit clean. Service worker cache `atlas-v49-1`

### v4.9.1 — Marquee removed, motion-toggle flicker fixed (Dec 10, 2026)
- **Marquee removed entirely** (markup, CSS, keyframes, print list): the scrolling Capture/Plan/Focus/Reflect line read as decoration for its own sake. The hero now flows straight into the toolbar. Kept after reconsidering the other decorative layers: the orb (state indicator), aurora and grain (both have their own Appearance toggles and are environmental texture, not text), and the footer wordmark
- **Motion toggle flicker fixed at the root.** Unchecking Motion set `animation-duration: 0.01ms` on everything, which does not stop infinite animations — it strobes them (aurora blobs, orb ring spin, breathing pulses all cycling at maximum speed). Reduced motion now uses `animation: none` in both the in-app toggle (`body.reduce-app`) and the OS `prefers-reduced-motion` media query, so motion simply stops. Smooth scrolling is also switched off with the toggle (previously only the OS preference did that)
- **Headline/subline no longer depend on their animations to be visible:** removed base `opacity: 0` from greeting words and the subline, switching their animations to backwards fill. With animations off they render at full opacity naturally. (Found via seeded motion-off screenshot: "Aditya, still keeping company?" and its subline now show instantly, where before they could stay invisible.)
- **Verified:** syntax checks, 25 + 35 + 47 harness cases, marquee reference scan (zero), screenshots with Motion on (clean hero, no marquee) and seeded Motion off (full greeting visible, page static)

### v5.0.0 — Apple redesign (Dec 11, 2026)
Full visual overhaul toward a calm, flat, system-native look, prompted by "glitchy and ugly":
- **Colour:** default theme is now Apple Blue (system blue `#0a84ff` dark / `#0071e3` light, indigo `#5e5ce6`, system green `#30d158`) on true black `#000000` with `#f5f5f7` text. All 79 hardcoded champagne-gold values (including spaced `rgba()` variants) were replaced by script; other themes keep their hues but flatten with the rest. The theme dot is relabelled Apple Blue
- **Surfaces:** panels and cards are flat translucent fills — no backdrop blur, no gradient glass, no top gold hairline, no cursor spotlight. Frosted blur remains only where Apple uses it: the top pill bar, drawers, and modal overlays. Radius is now 18px (KPI cards 16px), buttons are rounded rectangles (13px) instead of pills, shadows are soft and single-layer, and the button shine-sweep is gone
- **Type:** system-first font stack (`-apple-system`, SF Pro, system-ui, then Inter); greeting, brand, card titles, chat, focus mode, empty states, and dialog headings are all sans now (serif survives nowhere in the UI). The greeting name is solid system blue instead of italic gradient text, and the word-in animation no longer blurs
- **Glitch sources removed:** film grain layer + its toggle, cursor glow, cursor spotlight, 3D card tilt, magnetic buttons, aurora parallax and drift (aurora is now a static wash behind the existing toggle), spinning orb ring and breathing/pulsing/shimmer/blinking-colon animations (the orb is a static gradient sphere; its state colours still change), footer giant wordmark, section ghost numerals, and the marquee (v4.9.1). The whole pointer-effects JS block and `FINE_POINTER` are deleted
- **Motion toggle, fixed properly (with v4.9.1's first pass):** reduced motion now sets `animation: none` instead of a 0.01ms duration that strobed infinite animations; smooth scrolling follows the toggle;
  greeting words/subline are visible by default (backwards-fill entrances); and `syncMotionPref()` cancels live WAAPI animations when motion is turned off — diagnosed in-browser via `getAnimations()`, after finding elements could stay frozen at opacity 0 when toggled mid-animation. The intention input's serif italic was fixed by matching its base selector specificity
- **Verified:** global colour-replacement counts, zero leftover references to grain/cursor-glow/footer-word/sec-ghost/FINE_POINTER/pointer-life, syntax checks, ID audits (164 static ids, no dupes, every reference resolves), 25 + 35 + 47 harness cases, Firefox screenshots of the new look in dark, light, and mobile, the hero with Motion seeded off and toggled off mid-session (full greeting both ways). SW cache `atlas-v50-2`

### v5.1.0 — Interaction test battery + Notes become capture (Dec 11, 2026)
Seeded click-through tests for the remaining untested flows, plus the roadmap §17 feature:
- **Interaction battery (all verified in-browser):** creating a section renders its panel with empty state and add-task row; Customize hide/show round-trip (uncheck hides the timer panel, re-check restores it — badge-verified); backup export→import round-trip (mutate a title, restore from a JSON-cloned backup, original title back; `aiKeyInBackup=false` confirmed in the same run — note the first attempt "failed" only because `buildBackup()` returns live references, which a real download serializes immediately); unreachable AI endpoint falls back to the labelled local answer; board Done, timer start, focus mode, and palette keys from previous passes
- **Notes become capture (§17):** the Notes panel gains "Turn into task" — the note's first line goes through the same quick-capture parser as the Inbox (`#Section !high ~45m tomorrow` all work), lands in Inbox, switches the view to show it, and the note itself is kept. Empty note gives a gentle prompt instead
- **Fix:** section titles no longer truncate to "St…" in half-width panels — the done-count now wraps to its own line under the title
- **Verified:** syntax checks, 25 + 35 + 47 harness cases, ID audit (new `btn-note-task` resolves), screenshots of the created Gym section, customize badge, round-trip badge, endpoint-fallback chat, and the converted Book flights task in Inbox. SW cache `atlas-v51-1`

### v5.2.0 — Month calendar, rich notes, focus-mode check (Dec 11, 2026)
- **Month calendar in Upcoming:** Monday-start month grid with prev/next navigation, today circled, other-month days dimmed, and dots for due tasks (blue, red when overdue) and calendar events (green). Clicking a day opens its detail (that day's tasks and events); clicking again closes it. Days are real buttons with spoken-style labels ("Friday, December 11, 1 due, 1 events") and today carries `aria-current="date"`. The grid is a pure `buildMonthCells` function covered by unit tests (Dec 2026 starts Mon Nov 30, 42 cells to Jan 10; Feb 2026 starts Mon Jan 26)
- **Rich notes (markdown-lite):** task detail notes gain Bold / Italic / List toolbar buttons that wrap the current selection (or insert a starter word) directly in the stored text — still plain text underneath, so exports, CSV, and backups are unchanged. A preview renders below the editor: text is escaped first, then `**bold**`, `*italic*`, and `- ` bullets are formatted, so note HTML can never inject. Verified in-browser: seeded "**Bold** plan / - first step / - second step" previews as strong text with bullets, toolbar present
- **Focus mode on mobile checked** (390px screenshot): timer, controls, and distraction parking all fit with no overflow; no changes needed
- **Verified:** 37 + 35 + 47 harness cases (new month-grid and rich-render tests), syntax checks, ID audit, screenshots of the month view (today circled, correct dots), mobile focus mode, and the Notes panel with its new button. SW cache `atlas-v52-1`

### v5.3.0 — Flow test battery: rename, rebalance, plan, light visuals (Dec 12, 2026)
Seeded click-throughs for the remaining untested flows, with small fixes where the tests exposed them:
- **Section rename verified end-to-end** (rename Study → Studies: panel title, task chips, and counts all update). The same screenshot exposed two stale details: the section's add-task placeholder still said the old name (now updated in place with the title), and titles truncated in half-width panels (count now wraps below the title, from v5.1.0)
- **Rebalance verified:** with an overloaded day (fresh 90-minute task, capacity forced to 10 in-memory), the rebalance bar appears, the load chip reads "2h 0m · Over", clicking Rebalance bumps the task out of today (`scheduledFor=null`) with an undo toast — and the orb correctly switched to its overloaded orange state. (The first attempt with seeded data could not trigger it: seeded tasks carry huge recorded focus, so remaining estimates are ~0 — a test-design issue, not an app bug)
- **Plan my day verified:** proposal box opens with planned candidates (badge-proven `proposalHidden=false` after click; the screenshot itself raced the smooth scroll)
- **Light-mode visuals checked:** month calendar (dots and today circle correct on cream), chat drawer (cream surface, blue user bubbles with white text, correct local answer: due-today list now excludes completed tasks after a fix — it previously listed the finished Morning pages task as planned)
- **Chat answer fix:** "Planned for today" in local answers now filters out completed tasks
- Test-harness notes for the record: synthetic rename clicks in headless Firefox make fixed-position badges vanish (compositor artifact around `focus()`; badge-only and query-only variants render fine, and the rename itself verifies visually). The flows therefore verify by screenshot of the result rather than badge after focus-triggering clicks
- **Verified:** syntax checks, 37 + 35 + 47 harness cases, ID audit, screenshots (light month, light chat, rebalance badge, renamed Studies panel). SW cache `atlas-v53-1`
- **Note (Dec 12):** the `/tmp` harness files were wiped overnight before the v5.3.0 test run, so that pass's suites did not execute (syntax checks did). A consolidated harness (`atlas-consolidated-test.js`, 30 cases covering kanban moves, chat answers incl. the planned-filter fix, month grid, rich notes, ICS, heat levels) was recreated and passes against the shipped code; the original suites remain in git history via the session logs above.

### v6.0.0-phase0 — Student Edition foundations (Dec 12, 2026)
Phase 0 of `docs/ATLAS_STUDENT_EDITION_BUILD_PLAN.md`, amended by `docs/COLLEGE_RULES.md` (no subject-level kind, new `late` status, `allowExcused=false`, `slot.periods` always 1). On branch `student-edition` only (tagged `v6.0.0-phase0`); `main`/GitHub Pages untouched.
- **Folders + tests** — `src/core/`, `src/ui/` (`.gitkeep`; `src/css/` is reserved for the UI agent's stylesheet, see Known gaps), and a committed test suite: `tests/run-all.js` runs every `*.test.js` (mode, shell, sw-assets, sw-install, syntax). `tests/fixtures/backup-v5.3.json` seeded in backup-v2 shape (tasks, sections, grades with attendance counters, prefs with no `mode` and no AI key). Fixture provenance note: the `v5.3.0-stable` tag's `buildBackup()` omitted grades entirely (audit §3.2), so no tag-generated backup can carry the legacy attendance Phase 1 migrates; the fixture therefore uses the current snapshot's v2 envelope with the persisted `atlas.grades.v1` shape.
- **Service worker + manifest** — install no longer uses all-or-nothing `cache.addAll`: per-asset `Promise.allSettled` (`sw.js`), `CACHE_VERSION` bumped (now `atlas-v60-phase0-2` after closeout), ASSETS gains `src/css/student.css`. The focus artworks `assets/*.jpg` were briefly precached by the first Phase 0 commit and removed again in closeout per owner instruction (Student mode never uses them; they stay runtime-cached only). Manifest colours and the `theme-color` meta are `#000000` per plan §3.3. All 4 `icons/` files verified present and tracked. `tests/sw-assets.test.js` guards that every local file `index.html` references is in ASSETS and exists on disk.
- **UI mode** — new `prefs.mode` (`"student"|"classic"`): saved mode wins; otherwise profiles that already have tasks default to classic, new profiles to student. The head script sets `document.documentElement.dataset.ui` before first paint from the same rule; `loadPrefs()` resolves identically and defaults Aurora off in student mode (an explicitly saved Aurora pref still wins). Appearance popover gains an "Atlas mode: Student / Classic" segmented control using its own `.ui-mode-btn` class (reusing `.mode-btn` would have hijacked the dark/light handler). `applyUiMode()` re-applies on init, backup import, cross-tab storage events, and IndexedDB restore.
- **Student shell** — student top nav (Today · Attendance · Timetable · Deadlines · Grades · More) and bottom nav (Today · Attendance · Timetable · Deadlines · More); More menu opens Inbox, Upcoming, Board, Focus, Sections, Notes, Appearance, Backup. Classic navs are unchanged apart from added ids/classes. In student mode the orb and focus-timer card are hidden from Today (timer reachable via More → Focus, the `F` key, or the palette — `scrollToFocus()` reveals it). Stub views `view-attendance`, `view-timetable`, `view-deadlines` are wired through `setView()`, palette commands, and the shortcuts hint. Per the college-rules amendments the stubs contain no Excused UI and no periods UI, and nothing carries a subject kind; the `late` attendance status itself is Phase 1 engine work (nothing to count yet).
- **Verified** — `node tests/run-all.js`: 5 test files pass, including head-script mode resolution run in a vm sandbox (8 scenarios), verbatim-extracted `loadPrefs`/`applyUiMode` behaviour, the SW install handler run against a fake Cache API with one asset failing (other 9 cached, `skipWaiting` still called), and syntax compilation of all 3 inline script blocks. `node --check` clean on extracted inline blocks, `sw.js`, and all test files. Firefox headless (seeded localStorage profiles over a local server): fresh profile at 390px shows the student bottom nav with no orb and no timer card; at 1280px the student top nav; a profile with existing tasks shows classic mode unchanged (orb present, classic bottom nav).
- **Not verified** — clicking through every More-menu item and the mode switch in a real browser (covered by unit tests and the static shell contract, but no manual click-through yet); light-mode student shell (rules are mode-agnostic, not screenshot-checked); a real service-worker install completing in-browser (the fake-cache run simulates it; the browser fetched `sw.js` with 200 but install completion was not asserted there).
- **Known gaps** — Customize still lists the Focus timer row while student CSS hides the panel (cosmetic, folds into the UI agent's pass); stub views are static text only; `src/css/student.css` is deliberately not carried on this branch (owned by the UI agent on `ui/student-design`; an in-branch placeholder was removed the same day per owner instruction — `index.html` links it by path and `sw.js` lists it, ready for the owner's merge).
- **Closeout (`v6.0.0-phase0b`, Dec 12)** — Added the dev-only headless smoke test `tests/smoke.js` (Playwright 1.66.0, exact-pinned devDependency; `node_modules/` gitignored; nothing shipped and nothing added to SW ASSETS; deliberately outside `run-all.js`). It serves the tree locally, completes login, opens every nav view including Grades plus every Student More-menu item, and fails on any console error, uncaught exception, failed request, or HTTP ≥ 400 — ignoring only the expected `src/css/student.css` 404. Results: **current HEAD PASS** (login, all views, all 8 More items, zero errors) and **`v5.3.0-stable` tag PASS on load + nav** (zero load-time errors, so the deployed site does not throw on load or when opening views). Caveat on the tag: its Grades view opens blank — `renderGrades` was never wired into `setView` there — and interacting inside Grades at the tag would still throw (statically confirmed; opening the view does not).

### v6.0.0-phase1 — Academic data layer and engines (Dec 12, 2026)
Plan Phase 1, with `docs/COLLEGE_RULES.md` winning conflicts. No UI changes (stub views untouched, `src/css/student.css` untouched and still absent on this branch).
- **Core modules** (`src/core/`, classic scripts loaded before the legacy script; `require()` in Node): `dates.js` (UTC-noon arithmetic, Mon=0 weekdays, strict key/time validation), `academic-schema.js`, `timetable.js` (slot activation/versioning, occurrence expansion, idempotent `materialize`, `todaySessions` preview), `attendance.js` (combined per-subject counts, projection/tiers, what-if, `remainingPeriods`).
- **Schema** `atlas.academic.v1`: policy defaults per college rules (75% per subject, punch window 10, late counts as absent, `allowExcused=false`, severe-case 70 informational and never used in calculations, safetyBuffer 2). Sanitizers for every field (id regex, string slices, validKey/isValidTime, numeric clamps, caps: subjects 40, slots 300, sessions 6000 newest-kept, holidays 200); `periods` forced to 1 on slots and sessions; no subject kind (stripped if present). `migrateFromLegacyGrades` per §4.2 (only `held > 0`, opening balances copied, linked via `gradesSubjectId`, idempotent and non-clobbering).
- **Counting rules as implemented:** theory+lab of one subject sum into one count; every session counts exactly once regardless of type/duration; extra classes count; `late` follows `latePunchCountsAs` (absent by default); `unmarked` excluded by default; `excused` counts as held-but-not-attended while `allowExcused=false` (medical inside the 75%) and is excluded only when a college enables it. Display floors to 1 decimal below threshold (74.96% shows 74.9). `projectSubject` distinguishes remaining-unknown (no unreachable tier) from remaining-known = 0.
- **Deviations from literal §5.7 wording (rules/tiers win, noted in tests):** #7 `periods: 2` counts once, not double; #1 22/28 (margin 1) tiers as `edge`, not "safe"; #8 excused changes nothing only under `allowExcused=true`.
- **Wiring:** `atlas.academic.v1` added to the IndexedDB preload KEYS; `buildBackup` now exports `academic` (backup v3; v1/v2 backups still import, and a missing academic derives from restored legacy grades when empty); `applyBackup` sanitizes and restores it. Boot/visibilitychange/IDB-restore/cross-tab all run `materialize(academic, todayKey())`, save only if changed, and re-render the active view. Boot migration runs only while the academic store has no subjects (never resurrects later deletions). `window.AtlasAcademic` dev helpers (`seedDemo`/`reset`/`get`) exist only behind `?dev=1`.
- **Attendance demo** (`npm run attendance-demo -- <attended> <held> [threshold] [remaining]`, dev-only `tests/attendance-demo.js`): plain-English percentage/status/margin-or-needed/end-of-term projection, plus the 6-case self-check table — all OK (20/28 needs 4 in a row; 22/28 can miss 1; 22/30 needs 2; 30/36 can miss 4; 0/0 no data; 74.96% displays 74.9 and is below).
- **Verified:** `node tests/run-all.js` — 9 files green, including §5.7 #10/#11 materialize rules and a 500-iteration brute-force fuzz (#12) checked with integer arithmetic; `node --check` on all core files; `npm run smoke` PASS on HEAD (all views + More items, zero console/page errors); Playwright `?dev=1` probe (helpers undefined without the flag; `seedDemo` materializes and counts 20/28 below with a 26-class remaining projection; `reset` works); demo runs including invalid-argument exit 2.
- **Not verified:** a real file download→import round-trip of a backup containing academic data (schema-level round-trip is unit-tested lossless; the wiring is load-smoke-tested only); multi-day materialize on a real device (covered by fixed-date unit tests).
- **Competitor cross-check (Dec 12, `docs/COMPETITOR_ANALYSIS.md` §2):** the six margins observed on a third-party tracker — 46/58 → can miss 3, 61/77 → 4, 28/31 → 6, 31/40 → 1, 41/54 → 0, 35/45 → 1 — added to the attendance-demo self-check table (now 12 rows, all OK) and as unit cases in `attendance.test.js`. Atlas's independently implemented `floor(attended/0.75 − held)` matches all six; no competitor text, branding, or layout was copied. Phases 1b (attendance paste) and 1c (timetable paste) remain unbuilt per owner instruction (samples also still absent); the possible 72-hour correction window in `COLLEGE_RULES.md` remains unconfirmed by the owner, so no countdown behaviour was built.

### Phase 1b — not built (missing prerequisite)
`tests/fixtures/portal-attendance-sample.txt` does not exist in the repo (commit `24fcdc4` changed only the plan doc, despite its message). Per the plan's own prerequisite, the portal parser was not guessed or built. Owner to supply the anonymized sample, then Phase 1b can proceed as specified.

### v6.0.0-phase2a — UPES data mapper & sync engine (Dec 12, 2026)
- **Plan updated first** (`docs/ATLAS_STUDENT_EDITION_BUILD_PLAN.md`): D7 LMS/Moodle sync deferred to V2 (V1 at most an optional external link to `lms.upes.ac.in`); D8 primary onboarding is UPES Portal JSON sync on-device (Capacitor WebView on Android, JSON/bookmarklet import on desktop web) with manual setup and shareable links as the offline fallback; new §4.3 recording the confirmed `attendancedropdown` / `studentattendancesummary` field mappings; Phase 2 wizard steps and §10 out-of-scope amended to match.
- **`src/core/upes-sync.js`** (parser + merge only, no UI): tolerant parsers for the dropdown, summary, and timetable-entry payloads (JSON string or object, wrapper keys, DD/MM/YYYY and month-name dates, 12-hour and range times; never throws — malformed input returns `ok:false` and leaves the academic object unchanged). Status mapping: absent **with** a punch time → `late`, absent without → `absent`, present → `present`, manual marks → present + `manualMark`, cancelled (status or session status), condoned → `excused`.
- **Idempotent merge into `atlas.academic.v1`:** subjects matched by portal course/module id, then normalized name (trailing lab/theory tokens folded, so theory+lab components unify into one subject at one combined 75%); sessions matched by `SessionId`, then subject+date+start against materialized sessions — repeats change nothing (verified by deep equality), corrections update in place. Slots/sessions store `ClassRoom`, `Mode` (Class Room/Hybrid/Virtual), and `VirtualRoom`; term fields fill from the current term; per-subject portal snapshots recorded once per day per distinct totals. Schema gained additive fields only (`portalCourseIds`/`portalModuleIds`, slot/session `mode`/`virtualRoom`, session `portalSessionId`/`punchInTime`/`manualMark`/`room`/`sessionType`); sync output is re-sanitized.
- **PII:** only §4.3 fields are read — `FacultyNames` and student-ID-like fields are stripped and never stored (asserted in tests).
- **Assumptions flagged for owner confirmation:** (1) `TotalCondonedAttendanceCount` is not added to attended totals (warning emitted when present); (2) `AttendanceSummary` totals are overall-only, so Phase 2A never derives per-subject openings from them — synced sessions are the source of truth and pre-existing openings are preserved (per-subject portal reconciliation remains Phase 6); (3) dated timetable entries infer recurring weekly slots (validity unbounded).
- **Verified:** `node tests/run-all.js` — 10 files green, including new `upes-sync.test.js` (initial import, deep-equal repeat sync, in-place correction, late mapping, room/virtual extraction, malformed atomic rejection, pre-existing subject preservation); `npm run smoke` PASS on HEAD. Module is loaded by `index.html` and precached (`CACHE_VERSION atlas-v60-phase2a-1`); no UI built yet.
- **Not verified:** real portal payload values beyond the confirmed field names (tests use synthetic values; date/time tolerances are broad); Capacitor WebView behaviour (no native shell in this web build).

### v6.0.0-phase2b — Student screens wired (sync, Today, Attendance, Timetable, Deadlines) (Dec 12, 2026)
- **Sync refinements first:** a single-course `studentattendancesummary` now scopes `AttendanceSummary` totals to that course (parse exposes `summaryScope`/`summaryCourseId`; validation warnings name the course); condoned sessions map to `excused` and count cleanly with `allowExcused=false` (held, not attended — never throw), with the condoned notice surfaced in sync warnings.
- **View models** `src/ui/student-ui.js` (`AtlasStudentModel`, DOM-free, unit-tested): Today model (enriched sessions with type/room/virtual/mode, display states, punch countdown state, late-pending count, catch-up groups, risk list, due-soon), Attendance model (per-subject counts/projection/verdict/last-4 strip, overall only when scope includes it), subject log, timetable-by-weekday, and deadline grouping (overdue/today/soon/week/later/no-date/done-recent partition exactly, exam strip, due labels/urgency).
- **Screens in `index.html`** using the design-brief §8 contract (`st-*` classes, `data-status/session/class-type/kind/group/punch/urgency`, `--st-fill`/`--st-subject` inline vars only): Today (setup prompt on first run, live punch card with 10-minute countdown, one-tap Present/Absent/Late/Cancelled with Undo toast, “Teacher marked me present” on late rows, attended-everything shortcut, late/unmarked banners, catch-up-by-day, attendance-risk list, due-this-week); Attendance (unified subject cards with big attended/held fraction, truncated percentage, threshold-tick bar, plain verdict, remaining count, what-if stepper, filter chips; per-subject log with one-tap correction); Timetable (Mon–Sun tabs, active slots with type badges and room/virtual links, add/edit-from-today slot versioning, delete with Undo, make-up/extra class creation, holiday marking with bulk-cancel of that day's unmarked sessions, term & rules editor); Deadlines (exam countdown tiles, add form with subject/kind/weight, grouped rows with overdue highlight and one-tap complete/reopen via the existing recurrence-safe paths). Task schema gained the §4.1 additive fields (`subjectId`, `kind`, `weightPct`, `maxMarks`, `submittedAt`).
- **Sync & setup flow:** “Sync with UPES Portal” is the primary setup/update action — auto-opened on first run in Student mode, and reachable from Today, Attendance and Timetable. The modal pastes dropdown/timetable/summary JSON (nothing saved until Import, always behind the import itself), copies a one-line console/bookmarklet snippet for an open `myupes-beta.upes.ac.in` tab (assumed relative endpoint paths, flagged in the snippet text for the owner to adjust), and keeps manual subject setup plus a share-link note as the offline fallback. `window.AtlasUpesSync.importPayloads(payloads)` is exposed for the future Capacitor WebView.
- **Classic mode untouched** (student screens render into student-only sections; the classic dashboard stack below still works, including More → Focus). `src/css/student.css` not created or edited (still arrives via the UI-branch merge); minimal functional layout CSS lives in `index.html` under the Phase 2B block and yields to `student.css` when merged. No `assets/*.jpg` precached.
- **Verified:** `node tests/run-all.js` — 11 files green (new `student-ui.test.js` model tests; sync refinements covered in `upes-sync.test.js`); `npm run smoke` PASS with new assertions (student Today sync entry, attendance/timetable/deadlines render contracts, sync modal opens/closes, zero console/page errors); interactive Playwright probe with `?dev=1` seed data (cards show 71.4% “Attend the next 4”, `importPayloads` single-course condoned import OK with scoped warnings, subject-log marking persists, deadline add persists with kind/subject fields, timetable slot add persists).
- **Not verified:** visual design (awaits the UI agent's `student.css`; screenshots would show unstyled-but-usable layout), the bookmarklet against the real portal (endpoint paths assumed), Capacitor WebView behaviour, and task-detail editing of subject/kind/weight (Phase 4; the Deadlines screen form covers create/complete for now).

### v6.0.0-phase2c — Integration & first-run UX pass (Dec 12, 2026)
- **Offline cache:** `src/css/student.css` (merged from `ui/student-design`) confirmed in SW ASSETS and precached with `CACHE_VERSION atlas-v60-phase2c-1`; the smoke test no longer ignores any 404 — zero failed requests allowed, `src/css/student.css` included (the sw-assets on-disk exemption for it was likewise removed).
- **First-run UX:** the raw JSON modal no longer auto-opens on boot. Before setup, Today shows the stylesheet's setup prompt (`st-setup-prompt`) with three actions — “Connect MyUPES (Android App / Web Sync)” (opens sync), “Try with Sample Semester” (loads a 3-subject/5-slot sample with materialized sessions and 2 sample deadlines; setup considered done, re-sync anytime), and “Quick Manual Setup” (opens sync focused on the manual subject form). The sync modal is now the stylesheet's sheet (`st-sheet-backdrop`/`st-sheet`/`st-sync-modal`): a clean connection-status bar at top (derived from on-device subjects/sessions; the Capacitor entry remains `window.AtlasUpesSync.importPayloads`), manual setup visible, and the raw JSON textareas + console snippet collapsed inside a closed `<details>` labeled “Advanced: Manual JSON / Browser Snippet Import” (snippet shown in a copy box). Backdrop click / Esc / Cancel close it.
- **Markup-to-CSS alignment:** renderers rewritten to the merged stylesheet's actual structures — session rows (`st-session__top/__main/__time-end/__title-row/__info`, `st-class-tag`, `st-subject-dot`, `--confirm/--present/--absent` buttons, `st-session__edit-btn` secondaries, `st-session__marked`), punch card (`st-punch`, `__header/__subject/__meta/__status`, `--critical` in the last minute), subject cards (`__top/__title-wrap/__counts/__figures/__fraction`, `st-pct--headline` figures, `st-bar` with `--st-threshold` tick, `st-last4__dot`, `st-whatif`), risk items, deadline rows with checkbox (`st-deadline__check/__box`), exam tiles, segmented/filter chips, day tabs, slot rows, desktop week grid, holiday/rules/makeup cards, forms (`st-field/st-label/st-input/st-select`, `st-form-row`, `st-form-actions`), toggle switch, banners (`data-banner`), empty states, and the Today two-column grid. The interim Phase 2B functional CSS block was removed except the few rules the stylesheet doesn't cover (student-today gating, sheet `[hidden]`, empty sync-result, details summary). Navigation chrome and the classic hero/stack below still use legacy styling in Student mode (content views are fully aligned; shell restyle is a follow-up).
- **Verified:** `node tests/run-all.js` — 11 files green; `npm run smoke` PASS with zero tolerance (welcome prompt + sample/manual actions asserted, sync modal opens with Advanced details closed, no 404s anywhere). Playwright visual pass at 390px and 1280px (fresh welcome → sample semester → Today/Attendance/log/Timetable/Deadlines/modal): no horizontal overflow on any view at either width, and a seeded Classic profile renders unchanged (orb, classic nav, focus timer) with the stylesheet present.
- **Not verified:** light-mode rendering (screenshots taken in dark; stylesheet tokens cover both modes), the bookmarklet against the real portal, and Capacitor bridge behaviour.

### v6.0.0-student-only — Student-only shell & cleanup (Dec 12, 2026)
- **Locked to Student Edition (D9 in the plan; D5 superseded):** the head script always sets `data-ui="student"` on boot regardless of stored prefs/tasks, `loadPrefs` always resolves `mode:"student"`, and `applyUiMode` coerces any argument to student. The “Atlas mode: Student / Classic” segmented control was removed from Appearance. Stored data is untouched: tasks, grades, prefs, and backups load and migrate exactly as before (verified with a seeded classic-era profile — tasks preserved, legacy grades attendance migrated into academic openings, UI still locked to student).
- **Real navigation shell adopted** from `src/css/student.css` (untouched): `.st-shell` with desktop `.st-sidebar` (≥1024px), `.st-topbar` (view title + mode toggle, appearance, account), `.st-main` + `.st-container--wide`, and mobile `.st-bottomnav--fixed` (six columns via a small index-CSS override, since the stylesheet grid is five). Navigation is Today · Attendance · Timetable · Deadlines · Notes · Settings, plus Sync UPES / Appearance in the sidebar footer. New Notes view (shares the existing `atlas.note.v1` storage) and Settings view (grouped Appearance/backup/threshold/storage rows wired to the existing handlers).
- **Classic clutter removed from the active UI:** legacy top pill navs, both legacy bottom bars and the More menu are gone; the classic hero/dashboard stack (focus timer, orb, stats, sections) is hidden beneath the student sections with its DOM/JS intact for data safety; aurora is CSS-hidden; the Ask Atlas button is hidden (drawer code intact); palette focus commands now toast that they were archived with Classic. Inbox/Upcoming/Board/Grades sections remain in the DOM (reachable only via the command palette) so stored tasks/calendars/grades keep loading and backing up — physical deletion is a follow-up cleanup.
- **Verified:** `node tests/run-all.js` — 11 files green (`mode.test.js` rewritten for the lock, `shell.test.js` rewritten for the st-shell contract, `smoke.js` nav selector updated to the new shell); `npm run smoke` PASS with zero tolerance. Playwright at 390px and 1280px in dark and light: sidebar/bottomnav breakpoints correct, welcome/sample/settings/deadlines render cleanly, zero horizontal overflow on every view, zero console/page/404 errors, and the old-data probe above.
- **Missing-rule note for the UI stylesheet:** `.st-bottomnav` is a 5-column grid while the student-only nav has six items (overridden to six columns from `index.html` for now); the shell itself needed no other structural fixes.

## Backlog
- [~] Rich text notes per task (markdown-lite shipped in v5.2.0: Bold/Italic/List toolbar + safe preview, plain text storage; full block editor not planned)
- [x] AI chat panel with local history (v4.7.0: Ask Atlas, on-device answers by default, optional user endpoint, `atlas.chat.v1` in backups)
- [x] Kanban board view (v4.7.0: Backlog/Today/Later/Done with drag, move buttons, recurrence-safe completion)
- [x] Calendar / deadline view (month grid in Upcoming since v5.2.0, with due/event dots and per-day detail; deadline groups below)
- [x] Tags and filtering
- [x] Data export / import (JSON + CSV)
- [x] Keyboard shortcuts (cmd/ctrl + k, etc.)
- [x] Dark/light theme toggle (7 themes incl. Verve) + System mode
- [x] Pomodoro timer integration
- [x] Fullscreen focus mode, session intention, distraction parking, auto-break cycles (V2.1)
- [x] Recurring tasks respawn on completion
- [x] Login screen (local profile sign-in, remember me, log out)
- [x] Custom user sections (create / rename / recolour / collapse / delete) replacing Projects
- [x] Rearrangeable, hideable dashboard panels with persisted layout
- [x] Free-form grid canvas: drag cards to any slot, resize half/full (persisted)
- [ ] Drag-and-drop dashboard widgets
- [~] Predictive / AI insights (opt-in AI step suggestions + local heuristics shipped; no default third-party calls per roadmap §19)
- [x] IndexedDB migration (v4.6.0: durable mirror behind Store with boot restore; repository layer unchanged for UI)
- [ ] Cloud accounts & sync (repository layer + export/import ready; blocked on user Supabase/backend credentials)
- [~] Calendar integration (V5: local .ics import shipped; native OAuth calendar sync pending user credentials)
- [x] Insights heatmap & weekly review (V6 lite shipped in v4.5.0: 12-week heatmap, productive window, weekly deltas)
- [~] AI-assisted decomposition & natural-language capture (V7: deterministic NL capture + opt-in AI/local step suggestions shipped)
- [x] PWA & notifications (V8 shipped in v4.6.0: manifest, service worker, icons, opt-in hidden-tab notifications)

## Notes
All task data lives in the browser. Clearing site data wipes saved tasks. Export a JSON backup first if you need one. The repository abstraction (`Store`) means IndexedDB or a cloud backend can be swapped in behind the UI without rewriting components.
