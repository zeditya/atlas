/* Phase 2A UPES sync: initial import, repeat-sync idempotency, late-punch
   mapping, room/virtual extraction, malformed rejection, PII stripping.
   Payload field names are the owner-confirmed portal fields (plan §4.3);
   the sample values here are synthetic. */
const assert = require("assert");
const Upes = require("../src/core/upes-sync.js");
const Schema = require("../src/core/academic-schema.js");
const Dates = require("../src/core/dates.js");
const Attendance = require("../src/core/attendance.js");

const DROPDOWN = {
  CourseFamilyName: "B.Tech CSE",
  TermDropdownDetailsList: [{
    TermCodeId: 12, TermCode: "Semester 3", IsCurrentTerm: true,
    TermStartDate: "2026-08-03", TermEndDate: "2026-12-19",
    ModuleDropdownDetailsList: [
      { ModuleId: "M-DAA", ModuleName: "Design and Analysis of Algorithms" },
      { ModuleId: "M-DAA-LAB", ModuleName: "Design and Analysis of Algorithms Lab" },
      { ModuleId: "M-OS", ModuleName: "Operating Systems" }
    ]
  }]
};

function summaryPayload(s3Status) {
  return {
    AttendanceSummary: { TotalAttendance: 2, TotalSessionCount: 4, TotalCondonedAttendanceCount: 0, TotalPresentPercentageTermWise: 50 },
    AttendanceInfo: [
      {
        CourseId: "C-DAA", CourseName: "Design and Analysis of Algorithms", TotalPresentPercentageTermWise: 50,
        FacultyNames: ["Dr Secret Faculty"], StudentId: "SECRET12345",
        AttendanceDetails: [
          { SessionId: "S1", SessionDate: "2026-08-03", SessionTime: "09:00-09:50", StudentPunchInTime: "09:02", AttendanceStatus: "Present", SessionType: "Lecture", AdditionalDetails: { Mode: "Class Room" }, ClassRoom: "Room 4A", VirtualRoom: "", SessionStatus: "Completed" },
          { SessionId: "S2", SessionDate: "2026-08-04", SessionTime: "09:00-09:50", StudentPunchInTime: "09:14", AttendanceStatus: "Absent", SessionType: "Lecture", AdditionalDetails: { Mode: "Class Room" }, ClassRoom: "Room 4A", VirtualRoom: "", SessionStatus: "Completed" },
          { SessionId: "S3", SessionDate: "2026-08-05", SessionTime: "09:00-09:50", StudentPunchInTime: "", AttendanceStatus: s3Status || "Absent", SessionType: "Lecture", AdditionalDetails: { Mode: "Class Room" }, ClassRoom: "Room 4A", VirtualRoom: "", SessionStatus: "Completed" },
          { SessionId: "S4", SessionDate: "2026-08-06", SessionTime: "14:00-16:00", StudentPunchInTime: "13:58", AttendanceStatus: "Present", SessionType: "Lab", AdditionalDetails: { Mode: "Hybrid" }, ClassRoom: "Lab 2", VirtualRoom: "https://teams.example/lab", SessionStatus: "Completed" }
        ]
      },
      { CourseId: "C-OS", CourseName: "Operating Systems", AttendanceDetails: [] }
    ]
  };
}

const TIMETABLE = [{
  CourseId: "C-OS", CourseName: "Operating Systems", SessionId: "T-OS-1",
  SessionDate: "2026-08-07", SessionTime: "14:00-16:00", SessionType: "Lab",
  ClassRoom: "Lab 2", AdditionalDetails: { Mode: "Class Room" }, VirtualRoom: ""
}];

const OPTS = { now: 1797000000000, todayKey: "2026-12-12" };
function fresh() { return Schema.createDefaultAcademic(); }
function syncAll(academic, summary) {
  return Upes.syncUpesPayloads(academic, { dropdown: DROPDOWN, summary: summary || summaryPayload(), timetable: TIMETABLE }, OPTS);
}

/* parsers: date/time tolerance + malformed rejection */
{
  assert.strictEqual(Upes.parsePortalDate("2026-08-03T00:00:00"), "2026-08-03");
  assert.strictEqual(Upes.parsePortalDate("03/08/2026"), "2026-08-03", "DD/MM/YYYY");
  assert.strictEqual(Upes.parsePortalDate("28 Saturday Nov 2026"), "2026-11-28");
  assert.strictEqual(Upes.parsePortalDate("Nov 28, 2026"), "2026-11-28");
  assert.strictEqual(Upes.parsePortalDate("garbage"), null);
  assert.deepStrictEqual(Upes.parseTimeRange("10:00 AM - 10:55 AM"), { start: "10:00", end: "10:55" });
  assert.deepStrictEqual(Upes.parseTimeRange("2:00 PM"), { start: "14:00", end: null });

  const badString = Upes.parseUpesAttendanceSummary("{not json");
  assert.strictEqual(badString.ok, false);
  assert(/invalid JSON/.test(badString.errors[0]));
  assert.strictEqual(Upes.parseUpesAttendanceSummary(null).ok, false);
  assert.strictEqual(Upes.parseUpesDropdown({}).ok, false, "missing TermDropdownDetailsList rejected");
  assert.strictEqual(Upes.parseUpesDropdown(JSON.stringify(DROPDOWN)).ok, true, "JSON string input accepted");
  assert.strictEqual(Upes.parseUpesDropdown(DROPDOWN).terms[0].modules.length, 3);
}

/* status mapping */
{
  assert.strictEqual(Upes.mapPortalStatus({ statusRaw: "Absent", punchInTime: "09:14" }).status, "late", "absent + punch = late");
  assert.strictEqual(Upes.mapPortalStatus({ statusRaw: "Absent", punchInTime: null }).status, "absent");
  assert.strictEqual(Upes.mapPortalStatus({ statusRaw: "Present", punchInTime: "09:14" }).status, "present", "portal-present stays present");
  assert.strictEqual(Upes.mapPortalStatus({ statusRaw: "Cancelled" }).status, "cancelled");
  assert.strictEqual(Upes.mapPortalStatus({ sessionStatusRaw: "Cancelled", statusRaw: "Present" }).status, "cancelled");
  assert.strictEqual(Upes.mapPortalStatus({ statusRaw: "Condoned" }).status, "excused");
  const manual = Upes.mapPortalStatus({ statusRaw: "Marked Manually" });
  assert.strictEqual(manual.status, "present");
  assert.strictEqual(manual.manualMark, true);
  assert.strictEqual(Upes.mapPortalStatus({ statusRaw: "Sleeping" }).status, "unmarked");
}

/* initial import */
{
  const res = syncAll(fresh());
  assert.strictEqual(res.ok, true, JSON.stringify(res.errors));
  assert.deepStrictEqual(res.warnings, [], "totals agree, no warnings expected: " + res.warnings.join("; "));
  const a = res.academic;

  assert.strictEqual(res.report.subjectsCreated, 2, "DAA (theory+lab unified) + OS");
  const daa = a.subjects.find(s => s.portalCourseIds.includes("C-DAA"));
  const os = a.subjects.find(s => s.portalCourseIds.includes("C-OS"));
  assert(daa && os, "both courses mapped");
  assert.deepStrictEqual(daa.portalModuleIds.slice().sort(), ["M-DAA", "M-DAA-LAB"], "lab module merged into the one DAA subject");
  assert.strictEqual(a.subjects.length, 2);

  assert.strictEqual(a.term.label, "Semester 3");
  assert.strictEqual(a.term.startsOn, "2026-08-03");
  assert.strictEqual(a.term.endsOn, "2026-12-19");
  assert.strictEqual(a.term.trackingStartsOn, "2026-08-03", "tracking starts at earliest synced session");

  const byPortal = id => a.sessions.find(s => s.portalSessionId === id);
  assert.strictEqual(byPortal("S1").status, "present");
  assert.strictEqual(byPortal("S1").punchInTime, "09:02");
  assert.strictEqual(byPortal("S1").room, "Room 4A");
  assert.strictEqual(byPortal("S1").mode, "Class Room");
  assert.strictEqual(byPortal("S2").status, "late", "absent with 09:14 punch maps to late");
  assert.strictEqual(byPortal("S2").punchInTime, "09:14");
  assert.strictEqual(byPortal("S3").status, "absent");
  assert.strictEqual(byPortal("S4").status, "present");
  assert.strictEqual(byPortal("S4").sessionType, "Lab");
  assert.strictEqual(byPortal("S4").mode, "Hybrid");
  assert.strictEqual(byPortal("S4").room, "Lab 2");
  assert.strictEqual(byPortal("S4").virtualRoom, "https://teams.example/lab");

  const osSlot = a.slots.find(s => s.subjectId === os.id);
  assert(osSlot, "timetable entry created an OS slot");
  assert.strictEqual(osSlot.weekday, Dates.weekdayMon0("2026-08-07"));
  assert.strictEqual(osSlot.start, "14:00");
  assert.strictEqual(osSlot.end, "16:00");
  assert.strictEqual(osSlot.room, "Lab 2");
  assert.strictEqual(osSlot.type, "lab");
  const osSession = a.sessions.find(s => s.subjectId === os.id);
  assert.strictEqual(osSession.status, "unmarked", "timetable-only session starts unmarked");

  const daaCounts = Attendance.subjectCounts(daa, a.sessions, a.policy);
  assert.strictEqual(daaCounts.held, 4);
  assert.strictEqual(daaCounts.attended, 2, "late counts as absent by default");
  assert.strictEqual(daaCounts.late, 1);

  assert.strictEqual(a.portalSnapshots.length, 1, "one snapshot (OS has no counted classes yet)");
  assert.strictEqual(a.portalSnapshots[0].held, 4);
  assert.strictEqual(a.portalSnapshots[0].attended, 2);

  const serialized = JSON.stringify(a);
  assert(!serialized.includes("Dr Secret Faculty"), "FacultyNames stripped");
  assert(!serialized.includes("SECRET12345"), "student id stripped");
  assert(!serialized.includes("FacultyNames"), "faculty field never stored");
}

/* repeat sync: fully idempotent */
{
  const first = syncAll(fresh()).academic;
  const second = syncAll(first);
  assert.strictEqual(second.ok, true);
  assert.deepStrictEqual(second.academic, first, "second identical sync changes nothing");
  assert.strictEqual(second.report.subjectsCreated, 0);
  assert.strictEqual(second.report.slotsCreated, 0);
  assert.strictEqual(second.report.sessionsCreated, 0);
  assert.strictEqual(second.report.sessionsUpdated, 0);
  assert.strictEqual(second.report.snapshotsAdded, 0);
}

/* repeat sync with a corrected status updates in place, never duplicates */
{
  const first = syncAll(fresh()).academic;
  const res = syncAll(first, summaryPayload("Present"));
  assert.strictEqual(res.ok, true);
  const a = res.academic;
  assert.strictEqual(a.sessions.filter(s => s.subjectId !== a.subjects.find(s => s.portalCourseIds.includes("C-OS")).id).length, 4, "still 4 DAA sessions");
  const daa = a.subjects.find(s => s.portalCourseIds.includes("C-DAA"));
  const c = Attendance.subjectCounts(daa, a.sessions, a.policy);
  assert.strictEqual(c.attended, 3, "correction S3 absent->present reflected");
  assert(res.report.sessionsUpdated >= 1, "update counted");
  assert(res.warnings.some(w => w.includes("total attended")), "portal-total mismatch warned");
}

/* malformed sync is rejected atomically */
{
  const base = fresh();
  const res = Upes.syncUpesPayloads(base, { summary: "{not json" }, OPTS);
  assert.strictEqual(res.ok, false);
  assert(res.errors.length >= 1);
  assert.deepStrictEqual(res.academic, Schema.sanitizeAcademic(base), "academic unchanged on malformed input");

  const noPayload = Upes.syncUpesPayloads(base, {}, OPTS);
  assert.strictEqual(noPayload.ok, false);
}

/* pre-existing manually-created subject: opening preserved, ids attached */
{
  const base = Schema.sanitizeAcademic({
    ...fresh(),
    subjects: [{ id: "manual-os", code: "", name: "Operating Systems", credits: 4, color: "#0a84ff", faculty: "", thresholdPct: null, openingHeld: 10, openingAttended: 8, gradesSubjectId: null }]
  });
  const res = Upes.syncUpesPayloads(base, { summary: summaryPayload() }, OPTS);
  assert.strictEqual(res.ok, true, JSON.stringify(res.errors));
  const os = res.academic.subjects.find(s => s.id === "manual-os");
  assert(os, "matched existing subject by name");
  assert.strictEqual(os.openingHeld, 10, "opening balance preserved");
  assert.strictEqual(os.openingAttended, 8);
  assert(os.portalCourseIds.includes("C-OS"), "portal id attached for future syncs");
  assert.strictEqual(res.academic.subjects.length, 2, "DAA created, OS matched — no duplicate OS");
}

/* Refinement: single-course summary scopes totals to that course; condoned
   sessions map to excused and count cleanly with allowExcused=false. */
{
  const single = JSON.parse(JSON.stringify(summaryPayload()));
  single.AttendanceInfo = [single.AttendanceInfo[0]];
  single.AttendanceInfo[0].AttendanceDetails[1].AttendanceStatus = "Condoned";
  single.AttendanceSummary = { TotalAttendance: 2, TotalSessionCount: 4, TotalCondonedAttendanceCount: 1 };

  const parsed = Upes.parseUpesAttendanceSummary(single);
  assert.strictEqual(parsed.summaryScope, "course", "single-course payload scopes summary to the course");
  assert.strictEqual(parsed.summaryCourseId, "C-DAA");
  assert.strictEqual(Upes.parseUpesAttendanceSummary(summaryPayload()).summaryScope, "overall", "multi-course stays overall");

  const res = Upes.syncUpesPayloads(fresh(), { summary: single }, OPTS);
  assert.strictEqual(res.ok, true, JSON.stringify(res.errors));
  const daa = res.academic.subjects.find(s => s.portalCourseIds.includes("C-DAA"));
  assert(daa, "single course synced");
  assert(res.warnings.some(w => w.includes("condoned")), "condoned notice surfaced in warnings: " + res.warnings.join("; "));
  let c = null;
  assert.doesNotThrow(() => { c = Attendance.subjectCounts(daa, res.academic.sessions, res.academic.policy); }, "excused sessions never throw with allowExcused=false");
  assert.strictEqual(c.held, 4);
  assert.strictEqual(c.attended, 2, "present S1+S4 attended; condoned counts inside 75% as held-not-attended");
  assert.strictEqual(c.excused, 1);
  assert.strictEqual(res.academic.policy.allowExcused, false);

  const mismatch = JSON.parse(JSON.stringify(single));
  mismatch.AttendanceSummary.TotalSessionCount = 99;
  const res2 = Upes.syncUpesPayloads(fresh(), { summary: mismatch }, OPTS);
  assert(res2.warnings.some(w => w.includes("(single course)") && w.includes("total held is 99")), "single-course mismatch warned per course: " + res2.warnings.join("; "));
}

/* Percentage cross-check: portal TotalPresentPercentageTermWise vs computed (0.01 tolerance) */
{
  const mism = JSON.parse(JSON.stringify(summaryPayload()));
  mism.AttendanceSummary.TotalPresentPercentageTermWise = 66.67;
  mism.AttendanceInfo[0].TotalPresentPercentageTermWise = 66.67;
  const res = syncAll(fresh(), mism);
  assert(res.warnings.some(w => w.includes("portal percentage for") && w.includes("66.67%")), "per-course percentage mismatch warned: " + res.warnings.join("; "));
  assert(res.warnings.some(w => w.includes("portal overall percentage is 66.67%")), "overall percentage mismatch warned");

  const frac = JSON.parse(JSON.stringify(summaryPayload()));
  frac.AttendanceSummary.TotalPresentPercentageTermWise = 0.5;
  frac.AttendanceInfo[0].TotalPresentPercentageTermWise = 0.5;
  const res2 = syncAll(fresh(), frac);
  assert.strictEqual(res2.ok, true);
  assert(!res2.warnings.some(w => w.includes("portal percentage") || w.includes("portal overall percentage")),
    "fraction-scale 0.5 normalized to 50% with no mismatch warning: " + res2.warnings.join("; "));
}

console.log("upes-sync: all assertions pass");
