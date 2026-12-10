# Atlas

A private, local-first progress workspace in a single HTML file. No installation, account, or internet connection required.

## Open it

Double-click `index.html`, or run:

```bash
xdg-open index.html
```

Or open the hosted copy: **https://zeditya.github.io/atlas/** — same local-first behavior (your data stays in your own browser), installable as a web app over HTTPS, and it works offline once loaded. Every change to this repo is committed and pushed to `main`, and GitHub Pages redeploys automatically.

## First run

Atlas asks **"What should we call you?"** and stores your name in this browser only. It then greets you by name based on your device's local time and shows a live clock. You can share the file with someone else: on their device they get their own name prompt and their own data.

## Features

- Tasks with progress sliders, priorities, due dates, tags, notes, and subtasks
- Task detail drawer with activity history
- Search, filters (All / Active / Done), and sorting
- Overall progress ring, active/completed stats, focus minutes, and streak
- Editable daily and weekly goals, plus a 7-day activity chart
- Pomodoro focus/break timer
- Reflection panel: 12-week focus heatmap, weekly review with week-over-week deltas, strongest focus window, estimate accuracy, and what is coming up. Cards can be dragged anywhere, resized, hidden, and reset from Customize
- Seven colour themes with dark, light, and system modes
- Calendar import (.ics) shown in Upcoming, with today's largest free block
- Optional AI step suggestions per task (your own endpoint, off by default) with on-device suggestions as fallback
- Installable PWA (offline shell) on the hosted copy, plus opt-in notifications for finished sessions
- Export JSON / CSV, import JSON backup, print-friendly report
- Keyboard shortcuts: `Ctrl/⌘ K` search, `N` new task, `Esc` close
- Responsive on desktop and mobile

## Privacy

Everything is stored in your browser's `localStorage`. Nothing is uploaded. Clearing site data removes saved tasks, so export a JSON backup first if you need one.
