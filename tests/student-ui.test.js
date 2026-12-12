/* Phase 2B view models (src/ui/student-ui.js): punch countdown states,
   Today enrichment, attendance verdicts, timetable slots, deadline groups. */
const assert = require("assert");
const M = require("../src/ui/student-ui.js");
const Schema = require("../src/core/academic-schema.js");

const NOW = new Date(2026, 11, 14, 8, 50); /* Mon 2026-12-14 08:50 local */
function academic() {
  return Schema.sanitizeAcademic({
    schemaVersion: 1,
    policy: { ...Schema.DEFAULT_POLICY },
    term: { id: "t1", label: "Semester 3", startsOn: "2026-12-07", endsOn: "2027-01-31", trackingStartsOn: "2026-12-14" },
    holidays: [],
    subjects: [
      { id: "s-daa", code: "DAA", name: "Design and Analysis of Algorithms", credits: 4, color: "#0a84ff", faculty: "", thresholdPct: null, openingHeld: 28, openingAttended: 20, gradesSubjectId: null },
      { id: "s-os", code: "OS", name: "Operating Systems", credits: 4, color: "#30b0c7", faculty: "", thresholdPct: null, openingHeld: 28, openingAttended: 22, gradesSubjectId: null }
    ],
    slots: [
      { id: "sl-daa-mon", subjectId: "s-daa", weekday: 0, start: "09:00", end: "09:50", room: "4A", type: "lecture", periods: 1, validFrom: null, validTo: null },
      { id: "sl-os-mon", subjectId: "s-os", weekday: 0, start: "11:00", end: "12:50", room: "", type: "lab", mode: "Virtual", virtualRoom: "https://teams.example/os", periods: 1, validFrom: null, validTo: null }
    ],
    sessions: [
      { id: "2026-12-14_sl-daa-mon", subjectId: "s-daa", slotId: "sl-daa-mon", date: "2026-12-14", start: "09:00", end: "09:50", periods: 1, status: "unmarked", reason: null, note: "", markedAt: null, isExtra: false, updatedAt: 0 },
      { id: "2026-12-14_sl-os-mon", subjectId: "s-os", slotId: "sl-os-mon", date: "2026-12-14", start: "11:00", end: "12:50", periods: 1, status: "late", reason: null, note: "", markedAt: null, isExtra: false, updatedAt: 0, punchInTime: "11:05", sessionType: "Lab" },
      { id: "2026-12-11_sl-daa-mon", subjectId: "s-daa", slotId: "sl-daa-mon", date: "2026-12-11", start: "09:00", end: "09:50", periods: 1, status: "unmarked", reason: null, note: "", markedAt: null, isExtra: false, updatedAt: 0 }
    ],
    portalSnapshots: [],
    meta: { materializedThrough: "2026-12-14", setupDone: true, lastBackupAt: null }
  });
}
function task(over) {
  return {
    id: "t-x", title: "Task", done: false, progress: 0, sectionId: null, sectionOrder: null,
    priority: "P3", dueAt: null, scheduledFor: null, todayOrder: null, estimateMinutes: null,
    notes: "", subtasks: [], recurrence: "none", dependencies: [], tags: [], energy: "med",
    actualFocusMinutes: 0, createdAt: NOW.getTime(), completedAt: null,
    subjectId: null, kind: "other", weightPct: null, maxMarks: null, submittedAt: null,
    ...over
  };
}
const H = 3600000, D = 86400000;

/* punch countdown states */
{
  const a = academic();
  let p = M.punchFor(a, new Date(2026, 11, 14, 8, 50));
  assert.strictEqual(p.kind, "before");
  assert.strictEqual(p.session.subjectId, "s-daa");
  assert.strictEqual(p.minutesLeft, 10);
  assert.strictEqual(p.punchBy, "09:10");
  assert(p.label.includes("Starts in 10 min"));

  p = M.punchFor(a, new Date(2026, 11, 14, 9, 5));
  assert.strictEqual(p.kind, "open");
  assert.strictEqual(p.minutesLeft, 5);

  p = M.punchFor(a, new Date(2026, 11, 14, 9, 9));
  assert.strictEqual(p.kind, "closing");
  assert.strictEqual(p.minutesLeft, 1);

  p = M.punchFor(a, new Date(2026, 11, 14, 9, 11));
  assert.strictEqual(p.kind, "closed");
  assert.strictEqual(p.session.subjectId, "s-daa", "ongoing class stays the punch subject");

  p = M.punchFor(a, new Date(2026, 11, 15, 8, 0));
  assert.strictEqual(p.kind, "none", "no sessions today on an empty day");
}

/* Today model */
{
  const tasks = [
    task({ id: "t-due", title: "DAA Assignment 2", kind: "assignment", subjectId: "s-daa", dueAt: NOW.getTime() + D }),
    task({ id: "t-far", title: "Later thing", kind: "test", subjectId: "s-os", dueAt: NOW.getTime() + 30 * D })
  ];
  const m = M.buildTodayModel(academic(), tasks, { now: NOW });
  assert.strictEqual(m.sessions.length, 2);
  assert.strictEqual(m.sessions[0].subjectName, "Design and Analysis of Algorithms");
  assert.strictEqual(m.sessions[0].type, "lecture");
  assert.strictEqual(m.sessions[0].room, "4A");
  assert.strictEqual(m.sessions[0].displayState, "upcoming");
  assert.strictEqual(m.sessions[1].type, "lab");
  assert.strictEqual(m.sessions[1].virtualRoom, "https://teams.example/os");
  assert.strictEqual(m.sessions[1].displayState, "late");
  assert.strictEqual(m.latePending, 1);
  assert.strictEqual(m.catchUp.length, 1);
  assert.strictEqual(m.catchUp[0].date, "2026-12-11");
  assert.strictEqual(m.dueSoon.length, 1, "only the within-a-week task is due soon");
  assert.strictEqual(m.dueSoon[0].id, "t-due");
  assert(m.riskList.some(r => r.subjectId === "s-daa" && r.status === "below" && r.verdict.includes("next 4")), "DAA in risk list needing 4");
  assert.strictEqual(m.setupDone, true);
}

/* Attendance model: verdicts, overall gating, ordering */
{
  const m = M.buildAttendanceModel(academic(), { todayKey: "2026-12-14" });
  const daa = m.cards.find(c => c.subjectId === "s-daa");
  assert.strictEqual(daa.displayPct, 71.4);
  assert.strictEqual(daa.status, "below");
  assert.strictEqual(daa.verdict, "Attend the next 4 in a row to reach 75%.");
  assert.strictEqual(daa.held, 28, "past unmarked excluded from held");
  const os = m.cards.find(c => c.subjectId === "s-os");
  assert.strictEqual(os.held, 29, "late session counts held");
  assert.strictEqual(os.attended, 22);
  assert.strictEqual(m.overall, null, "scope=subject has no overall card");
  assert.strictEqual(m.totals.late, 1);
  assert.strictEqual(m.totals.unmarked, 2);
  assert.strictEqual(m.cards[0].subjectId, "s-daa", "worst first");

  const both = academic();
  both.policy.scope = "both";
  assert(M.buildAttendanceModel(both, { todayKey: "2026-12-14" }).overall !== null, "scope=both adds overall");
}

/* Deadlines grouping partitions exactly */
{
  const tasks = [
    task({ id: "od", title: "Overdue", dueAt: NOW.getTime() - 2 * D, kind: "assignment", subjectId: "s-daa" }),
    task({ id: "td", title: "Today", dueAt: NOW.getTime() + 3 * H, kind: "quiz" }),
    task({ id: "sn", title: "Soon", dueAt: NOW.getTime() + 2 * D, kind: "test", subjectId: "s-os" }),
    task({ id: "wk", title: "Week", dueAt: NOW.getTime() + 6 * D, kind: "assignment" }),
    task({ id: "lt", title: "Later", dueAt: NOW.getTime() + 20 * D, kind: "exam" }),
    task({ id: "nd", title: "No date", kind: "other" }),
    task({ id: "dn", title: "Done", done: true, completedAt: NOW.getTime() - D, kind: "test" })
  ];
  const m = M.buildDeadlinesModel(tasks, academic(), { now: NOW });
  assert.strictEqual(m.groups.overdue[0].id, "od");
  assert.strictEqual(m.groups.overdue[0].urgency, "overdue");
  assert.strictEqual(m.groups.today[0].id, "td");
  assert.strictEqual(m.groups.soon[0].id, "sn");
  assert.strictEqual(m.groups.week[0].id, "wk");
  assert.strictEqual(m.groups.later[0].id, "lt");
  assert.strictEqual(m.groups.nodate[0].id, "nd");
  assert.strictEqual(m.groups.done[0].id, "dn");
  const total = Object.values(m.groups).reduce((n, g) => n + g.length, 0);
  assert.strictEqual(total, 7, "every task in exactly one group");
  assert.strictEqual(m.exams[0].id, "sn", "next test/exam in the strip");
  assert.strictEqual(m.exams[0].daysLeft, 2);
  assert.strictEqual(m.groups.overdue[0].subjectName, "Design and Analysis of Algorithms");
  assert.strictEqual(m.groups.today[0].subjectName, "No subject");
}

/* Timetable model */
{
  const m = M.buildTimetableModel(academic(), 0);
  assert.strictEqual(m.weekdayLabel, "Monday");
  assert.strictEqual(m.slots.length, 2);
  assert.strictEqual(m.slots[0].subjectName, "Design and Analysis of Algorithms");
  assert.strictEqual(m.slots[1].type, "lab");
  assert.strictEqual(m.slots[1].virtualRoom, "https://teams.example/os");
  assert.strictEqual(M.buildTimetableModel(academic(), 2).slots.length, 0);
  assert.strictEqual(m.subjects.length, 2);
}

console.log("student-ui: all assertions pass");
