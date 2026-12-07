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

