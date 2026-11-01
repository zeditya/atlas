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

