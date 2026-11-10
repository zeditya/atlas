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

