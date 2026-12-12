/* §5.2 timetable.js + §5.7 #10/#11 materialize: idempotent, skips holidays,
   never before trackingStartsOn or after throughKey, catches up gaps,
   never overwrites a marked session, slot versioning leaves history intact. */
const assert = require("assert");
const TT = require("../src/core/timetable.js");
const Schema = require("../src/core/academic-schema.js");

function baseAcademic(overrides) {
  const a = {
    schemaVersion: 1,
    policy: { ...Schema.DEFAULT_POLICY },
    term: { id: "t1", label: "Semester 3", startsOn: "2026-12-07", endsOn: "2026-12-28", trackingStartsOn: "2026-12-14" },
    holidays: [{ date: "2026-12-16", label: "Holiday" }],
    subjects: [
      { id: "s1", code: "DAA", name: "Algorithms", credits: 4, color: "#0a84ff", faculty: "", thresholdPct: null, openingHeld: 0, openingAttended: 0, gradesSubjectId: null },
      { id: "s2", code: "OS", name: "Operating Systems", credits: 4, color: "#30b0c7", faculty: "", thresholdPct: null, openingHeld: 0, openingAttended: 0, gradesSubjectId: null }
    ],
    slots: [
      { id: "sl-mon", subjectId: "s1", weekday: 0, start: "09:00", end: "09:50", room: "", type: "lecture", periods: 1, validFrom: null, validTo: null },
      { id: "sl-wed", subjectId: "s1", weekday: 2, start: "09:00", end: "09:50", room: "", type: "lab", periods: 1, validFrom: null, validTo: null },
      { id: "sl-fri", subjectId: "s2", weekday: 4, start: "11:00", end: "11:50", room: "", type: "lecture", periods: 1, validFrom: null, validTo: null }
    ],
    sessions: [],
    portalSnapshots: [],
    meta: { materializedThrough: null, setupDone: true, lastBackupAt: null }
  };
  return Object.assign(a, overrides || {});
}

/* slotsActiveOn + versioning windows */
{
  const a = baseAcademic();
  assert.strictEqual(TT.slotsActiveOn(a.slots, "2026-12-14").map(s => s.id).join(","), "sl-mon");
  assert.strictEqual(TT.slotsActiveOn(a.slots, "2026-12-15").length, 0, "no Tuesday slots");
  const versioned = [
    { id: "old", subjectId: "s1", weekday: 0, start: "09:00", end: "09:50", type: "lecture", periods: 1, validFrom: null, validTo: "2026-12-14" },
    { id: "new", subjectId: "s1", weekday: 0, start: "10:00", end: "10:50", type: "lecture", periods: 1, validFrom: "2026-12-15", validTo: null }
  ];
  assert.strictEqual(TT.slotsActiveOn(versioned, "2026-12-14")[0].id, "old");
  assert.strictEqual(TT.slotsActiveOn(versioned, "2026-12-21")[0].id, "new");
}

/* expandOccurrences: holidays + term bounds */
{
  const a = baseAcademic();
  const occ = TT.expandOccurrences(a.slots, a.term, a.holidays, "2026-12-07", "2026-12-20");
  assert(!occ.some(o => o.date === "2026-12-16"), "holiday occurrence skipped");
  assert(occ.every(o => o.date >= "2026-12-07" && o.date <= "2026-12-20"));
  assert(occ.every(o => o.periods === 1), "every occurrence is one class");
  const sorted = occ.slice().sort((x, y) => (x.date + x.start) < (y.date + y.start) ? -1 : 1);
  assert.deepStrictEqual(occ.map(o => o.date + o.start), sorted.map(o => o.date + o.start), "sorted by date then start");
  assert.strictEqual(TT.expandOccurrences(a.slots, a.term, a.holidays, "2026-12-29", "2027-01-05").length, 0, "outside term");
  assert.strictEqual(TT.isHoliday(a.holidays, "2026-12-16"), true);
  assert.strictEqual(TT.isWithinTerm(a.term, "2026-12-28"), true);
  assert.strictEqual(TT.isWithinTerm(a.term, "2026-12-29"), false);
  assert.strictEqual(TT.isWithinTerm(a.term, "2026-12-06"), false);
}

/* materialize: tracking start, holiday skip, deterministic ids */
{
  const a = baseAcademic();
  const r = TT.materialize(a, "2026-12-18");
  assert.strictEqual(r.added, 2, "Mon 14 + Fri 18 only (Wed 16 holiday, Tue/Thu none): got " + r.added);
  assert.deepStrictEqual(r.academic.sessions.map(s => s.id).sort(), ["2026-12-14_sl-mon", "2026-12-18_sl-fri"]);
  assert(r.academic.sessions.every(s => s.status === "unmarked" && s.periods === 1));
  assert.strictEqual(r.academic.meta.materializedThrough, "2026-12-18");
  assert.strictEqual(a.sessions.length, 0, "input academic untouched (pure)");

  /* before tracking start: nothing created, meta does not move */
  const early = TT.materialize(baseAcademic(), "2026-12-13");
  assert.strictEqual(early.added, 0);
  assert.strictEqual(early.academic.meta.materializedThrough, null);

  /* never after throughKey */
  const one = TT.materialize(baseAcademic(), "2026-12-14");
  assert.strictEqual(one.added, 1);
  assert.strictEqual(one.academic.sessions[0].id, "2026-12-14_sl-mon");
}

/* idempotent + catch-up + never overwrite (#10) */
{
  const first = TT.materialize(baseAcademic(), "2026-12-14").academic;
  const again = TT.materialize(first, "2026-12-14");
  assert.strictEqual(again.added, 0, "second run adds nothing");
  assert.deepStrictEqual(again.academic.sessions, first.sessions, "second run identical");

  const caught = TT.materialize(first, "2026-12-18");
  assert.strictEqual(caught.added, 1, "catch-up adds only the missed Friday (Wed is holiday)");

  caught.academic.sessions.find(s => s.id === "2026-12-14_sl-mon").status = "present";
  const afterMark = TT.materialize(caught.academic, "2026-12-18");
  assert.strictEqual(afterMark.added, 0);
  assert.strictEqual(afterMark.academic.sessions.find(s => s.id === "2026-12-14_sl-mon").status, "present", "marked session never overwritten");
}

/* slot versioning never changes past sessions (#11) */
{
  let a = TT.materialize(baseAcademic(), "2026-12-14").academic;
  const before = JSON.parse(JSON.stringify(a.sessions.find(s => s.id === "2026-12-14_sl-mon")));
  a.slots = a.slots.map(s => s.id === "sl-mon" ? { ...s, validTo: "2026-12-14" } : s);
  a.slots.push({ id: "sl-mon2", subjectId: "s1", weekday: 0, start: "10:00", end: "10:50", room: "", type: "lecture", periods: 1, validFrom: "2026-12-15", validTo: null });
  const r = TT.materialize(a, "2026-12-21");
  const past = r.academic.sessions.find(s => s.id === "2026-12-14_sl-mon");
  assert.deepStrictEqual(past, before, "past session unchanged by slot edit");
  assert(r.academic.sessions.some(s => s.id === "2026-12-21_sl-mon2"), "new slot materializes from its validFrom");
  assert(!r.academic.sessions.some(s => s.id === "2026-12-21_sl-mon"), "closed slot creates nothing new");
}

/* todaySessions preview */
{
  const a = TT.materialize(baseAcademic(), "2026-12-14").academic;
  a.holidays = [];
  const mon = TT.todaySessions(a, "2026-12-14");
  assert.strictEqual(mon.length, 1);
  assert.strictEqual(mon[0].preview, undefined, "materialized day has no preview flags");
  const wed = TT.todaySessions(a, "2026-12-16");
  assert.strictEqual(wed.length, 1);
  assert.strictEqual(wed[0].preview, true, "future day previews from slots");
  assert.strictEqual(wed[0].id, "2026-12-16_sl-wed");
  assert.strictEqual(TT.todaySessions(a, "2026-12-15").length, 0);
}

console.log("timetable: all assertions pass");
