/* §4.2 legacy Grades migration + schema sanitizers + storage round-trip.
   Uses the committed v5.3 fixture (tests/fixtures/backup-v5.3.json). */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const Schema = require("../src/core/academic-schema.js");

const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "backup-v5.3.json"), "utf8"));
const legacyGrades = fixture.data.grades;

function fakeStore(seed) {
  const data = { ...(seed || {}) };
  return {
    data: data,
    read(k, fb) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : fb; },
    write(k, v) { data[k] = v; }
  };
}

/* Migration: same opening balances as legacy attendance (§4.2) */
{
  const mig = Schema.migrateFromLegacyGrades(legacyGrades);
  assert.strictEqual(mig.subjects.length, 2, "both fixture subjects have held > 0");
  const daa = mig.subjects.find(s => s.gradesSubjectId === "gsub-fixture-1");
  const os = mig.subjects.find(s => s.gradesSubjectId === "gsub-fixture-2");
  assert(daa && os, "gradesSubjectId links present");
  assert.strictEqual(daa.openingHeld, 28);
  assert.strictEqual(daa.openingAttended, 22);
  assert.strictEqual(os.openingHeld, 24);
  assert.strictEqual(os.openingAttended, 20);
  assert(!("kind" in daa), "no subject kind (combined theory+lab)");
  assert.strictEqual(daa.thresholdPct, null, "legacy target not carried as override");

  /* idempotent: running twice creates no duplicates and changes nothing */
  const again = Schema.migrateFromLegacyGrades(legacyGrades, mig);
  assert.strictEqual(again.subjects.length, mig.subjects.length);
  assert.deepStrictEqual(again.subjects, mig.subjects);

  /* matched subjects are left alone even if legacy numbers later change */
  const edited = JSON.parse(JSON.stringify(mig));
  edited.subjects[0].openingAttended = 25;
  const changedLegacy = JSON.parse(JSON.stringify(legacyGrades));
  changedLegacy.subjects[0].attendance.attended = 1;
  const after = Schema.migrateFromLegacyGrades(changedLegacy, edited);
  assert.strictEqual(after.subjects.find(s => s.gradesSubjectId === "gsub-fixture-1").openingAttended, 25);

  /* held=0 legacy subjects are not migrated (§4.2) */
  const withZero = Schema.migrateFromLegacyGrades({
    subjects: [{ id: "gsub-zero", name: "Empty", credits: 4, attendance: { held: 0, attended: 0 }, components: [] }]
  });
  assert.strictEqual(withZero.subjects.length, 0);

  /* garbage in -> default out, no throw */
  assert.strictEqual(Schema.migrateFromLegacyGrades(null).subjects.length, 0);
  assert.strictEqual(Schema.migrateFromLegacyGrades({}).subjects.length, 0);
  assert.strictEqual(Schema.migrateFromLegacyGrades("junk").subjects.length, 0);
}

/* Storage round-trip: save then load is lossless (acceptance) */
{
  const store = fakeStore();
  const mig = Schema.migrateFromLegacyGrades(legacyGrades);
  mig.term = { id: "t1", label: "Semester 3", startsOn: "2026-08-03", endsOn: "2026-12-19", trackingStartsOn: "2026-12-14" };
  mig.slots = [{ id: "sl1", subjectId: mig.subjects[0].id, weekday: 0, start: "09:00", end: "09:50", room: "", type: "lecture", periods: 1, validFrom: null, validTo: null }];
  mig.sessions = [{ id: "2026-12-14_sl1", subjectId: mig.subjects[0].id, slotId: "sl1", date: "2026-12-14", start: "09:00", end: "09:50", periods: 1, status: "present", reason: null, note: "", markedAt: 1, isExtra: false, updatedAt: 2 }];
  const saved = Schema.saveAcademic(store, mig);
  assert(store.data["atlas.academic.v1"], "written under atlas.academic.v1");
  const loaded = Schema.loadAcademic(store);
  assert.deepStrictEqual(loaded, saved, "load(save(x)) === sanitize(x)");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(loaded)), loaded, "JSON round-trip lossless");

  /* empty store -> sane default */
  const fresh = Schema.loadAcademic(fakeStore());
  assert.strictEqual(fresh.policy.thresholdPct, 75);
  assert.strictEqual(fresh.policy.latePunchCountsAs, "absent");
  assert.strictEqual(fresh.policy.allowExcused, false);
  assert.strictEqual(fresh.policy.severeCaseThresholdPct, 70);
}

/* Hostile-input sanitizers */
{
  const dirty = Schema.sanitizeAcademic({
    policy: { thresholdPct: "bogus", scope: "everywhere", punchWindowMin: -5, unmarkedCountsAs: "maybe", latePunchCountsAs: "present", allowExcused: "yes", severeCaseThresholdPct: 999, safetyBuffer: 999, notes: "x".repeat(900) },
    term: { id: "bad id!", label: "y".repeat(200), startsOn: "2026-02-30", endsOn: "2026-12-19", trackingStartsOn: null },
    subjects: [
      { id: "good-1", code: "DAA", name: "<script>alert(1)</script>", kind: "theory", credits: 99, color: "red", openingHeld: 10, openingAttended: 99, thresholdPct: 500, gradesSubjectId: "gsub-1" },
      { id: "bad/slash", name: "Slashy", openingHeld: 5, openingAttended: 5 },
      { name: "", openingHeld: 3 },
      null, 42
    ],
    slots: [
      { id: "sl-ok", subjectId: "good-1", weekday: 0, start: "09:00", end: "09:50", type: "lab", periods: 5, validFrom: null, validTo: null },
      { id: "sl-backwards", subjectId: "good-1", weekday: 1, start: "10:00", end: "09:00", type: "lecture", validFrom: null, validTo: null },
      { id: "sl-orphan", subjectId: "ghost", weekday: 1, start: "09:00", end: "10:00", type: "lecture", validFrom: null, validTo: null },
      { id: "sl-badday", subjectId: "good-1", weekday: 9, start: "09:00", end: "10:00", type: "lecture", validFrom: null, validTo: null }
    ],
    sessions: [
      { id: "2026-12-14_sl-ok", subjectId: "good-1", slotId: "sl-ok", date: "2026-12-14", start: "09:00", end: "09:50", periods: 7, status: "late", reason: "sick", note: "n", markedAt: 5, isExtra: true, updatedAt: 6 },
      { id: "bad-date", subjectId: "good-1", slotId: null, date: "2026-02-30", start: "09:00", end: "10:00", status: "present" },
      { id: "unknown-status", subjectId: "good-1", slotId: null, date: "2026-12-15", start: "09:00", end: "10:00", status: "sleeping" }
    ],
    holidays: [{ date: "2026-12-25", label: "Christmas" }, { date: "2026-12-25", label: "Dup" }, { date: "nope", label: "Bad" }],
    portalSnapshots: [{ id: "p1", subjectId: "good-1", date: "2026-12-20", held: 40, attended: 99 }],
    meta: { materializedThrough: "2026-12-14", setupDone: true, lastBackupAt: "soon" }
  });

  assert.strictEqual(dirty.policy.thresholdPct, 75, "bogus threshold -> 75");
  assert.strictEqual(dirty.policy.scope, "subject");
  assert.strictEqual(dirty.policy.punchWindowMin, 0, "clamped at 0");
  assert.strictEqual(dirty.policy.unmarkedCountsAs, "excluded");
  assert.strictEqual(dirty.policy.latePunchCountsAs, "present");
  assert.strictEqual(dirty.policy.allowExcused, false, "only boolean true enables excused");
  assert.strictEqual(dirty.policy.severeCaseThresholdPct, 100, "clamped to 100");
  assert.strictEqual(dirty.policy.safetyBuffer, 50, "clamped to 50");
  assert.strictEqual(dirty.policy.notes.length, 500, "notes sliced");

  assert.strictEqual(dirty.term.id, "t1", "invalid term id -> t1");
  assert.strictEqual(dirty.term.label.length, 60);
  assert.strictEqual(dirty.term.startsOn, null, "2026-02-30 rejected");

  assert.strictEqual(dirty.subjects.length, 2, "nameless/garbage subjects dropped; bad-id subject kept with generated id");
  const g = dirty.subjects.find(s => s.openingHeld === 10);
  assert.strictEqual(g.openingAttended, 10, "attended clamped to held");
  assert.strictEqual(g.credits, 30, "credits clamped");
  assert.strictEqual(g.thresholdPct, 100, "override clamped");
  assert(!("kind" in g), "kind stripped by sanitizer");
  assert(/^#[0-9a-f]{6}$/.test(g.color), "bad colour replaced with palette hex");
  assert.strictEqual(g.name, "<script>alert(1)</script>".slice(0, 80), "name kept as inert text (UI escapes)");

  assert.strictEqual(dirty.slots.length, 1, "only the valid slot survives");
  assert.strictEqual(dirty.slots[0].periods, 1, "periods forced to 1");
  assert.strictEqual(dirty.slots[0].type, "lab");

  assert.strictEqual(dirty.sessions.length, 2, "bad-date session dropped");
  const late = dirty.sessions.find(s => s.id === "2026-12-14_sl-ok");
  assert.strictEqual(late.periods, 1);
  assert.strictEqual(late.status, "late");
  assert.strictEqual(late.isExtra, true);
  assert.strictEqual(dirty.sessions.find(s => s.id === "unknown-status").status, "unmarked", "unknown status -> unmarked");

  assert.strictEqual(dirty.holidays.length, 1, "holiday deduped by date, bad date dropped");
  assert.strictEqual(dirty.portalSnapshots[0].attended, 40, "snapshot attended clamped to held");
  assert.strictEqual(dirty.meta.lastBackupAt, null);
}

/* Caps: subjects <= 40 */
{
  const many = { subjects: Array.from({ length: 45 }, (_, i) => ({ id: "s" + i, name: "Subject " + i, openingHeld: 1, openingAttended: 1 })) };
  assert.strictEqual(Schema.sanitizeAcademic(many).subjects.length, 40);
}

/* index.html wiring (static contract; runtime behaviour is covered by smoke) */
{
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert(html.includes('"atlas.academic.v1"'), "atlas.academic.v1 must be in the IDB preload KEYS");
  assert(html.includes('src/core/dates.js') && html.includes('src/core/academic-schema.js')
    && html.includes('src/core/timetable.js') && html.includes('src/core/attendance.js'),
    "core modules must be loaded by index.html");
  assert(/data\.academic/.test(html), "buildBackup/applyBackup must carry academic data");
}

console.log("migration: all assertions pass");
