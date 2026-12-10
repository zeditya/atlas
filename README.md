# Atlas

A private, local-first progress workspace in a single HTML file. No installation, account, or internet connection required.

## Open it

Double-click `index.html`, or run:

```bash
xdg-open index.html
```

Or open the hosted copy: **https://zeditya.github.io/atlas/** — same local-first behavior (your data stays in your own browser), installable as a web app over HTTPS, and it works offline once loaded. Every change to this repo is committed and pushed to `main`, and GitHub Pages redeploys automatically.

## First run

Atlas opens with a friendly sign-in asking your name, which is remembered in this browser only. It then greets you by name based on your device's local time and shows a live clock. You can share the file (or the link) with someone else: on their device they sign in as themselves and get their own data.

## Features

- Tasks with priorities, due dates, tags, notes, estimates, and subtasks (progress derives from subtasks, with an optional manual slider)
- Expandable task detail: section, priority, due date, estimate, notes, and subtasks
- Inbox search and a command palette, plus keyboard shortcuts (`Ctrl/⌘ K` palette, `N` new task, `F` focus, `T` today, `I` inbox, `/` quick capture, `Esc` close)
- Focus minutes against a 120-minute goal, planned load vs your editable daily capacity, tasks done, and streak
- A 7-day activity chart and a live clock with day progress
- Pomodoro focus/break timer
- Reflection panel: 12-week focus heatmap, weekly review with week-over-week deltas, strongest focus window, estimate accuracy, and what is coming up. Cards can be dragged anywhere, resized, hidden, and reset from Customize
- Seven colour themes with dark, light, and system modes
- Calendar import (.ics) shown in Upcoming, with today's largest free block
- Kanban board (Backlog, Today, Later, Done) with drag and drop plus move buttons for touch
- Ask Atlas chat panel that answers from your own data on this device (due, overdue, focus, streak, estimates), with an optional AI endpoint you configure yourself
- Optional AI step suggestions per task (your own endpoint, off by default) with on-device suggestions as fallback
- Installable PWA (offline shell) on the hosted copy, plus opt-in notifications for finished sessions
- Export JSON / CSV, import JSON backup, print-friendly report
- Responsive on desktop and mobile, with a bottom navigation bar on small screens

## Privacy

Everything is stored in your browser only (`localStorage`, mirrored to IndexedDB). Nothing is uploaded. Clearing site data removes saved tasks, so export a JSON backup first if you need one.
