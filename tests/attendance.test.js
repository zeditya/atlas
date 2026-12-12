/* §5.3–§5.6 attendance engine + §5.7 required tests (1–9, 12; 10/11 live in
   timetable.test.js). Where §5.7 wording conflicts with COLLEGE_RULES.md or
   the §5.5 tiers, the rules/tiers win (noted inline):
   - #1 "22/28 safe": margin 1 with safetyBuffer 2 is tier "edge" per §5.5.
   - #7 "periods:2 counts double": every class counts as ONE here.
   - #8 "excused changes nothing": only when allowExcused=true; with this
     college's allowExcused=false a medical absence counts as absent. */
const assert = require("assert");
const A = require("../src/core/attendance.js");

function sess(subjectId, status, extra) {
  return { id: "x" + Math.random(), subjectId: subjectId || "s1", slotId: "sl1", date: "2026-12-14", start: "09:00", end: "09:50", periods: 1, status: status, reason: null, note: "", markedAt: null, isExtra: false, updatedAt: 0, ...(extra || {}) };
}
function counts(held, attended, sessions, policy) {
  return A.subjectCounts({ id: "s1", openingHeld: held, openingAttended: attended }, sessions || [], policy);
}
function proj(held, attended, opts) {
  const o = opts || {};
  const c = o.counts || counts(held, attended, o.sessions, o.policy);
  return { c: c, p: A.projectSubject({ counts: c, futurePeriods: o.future, thresholdPct: o.T === undefined ? 75 : o.T, safetyBuffer: o.buffer }) };
}
function atLeast(att, held, Tpct) { return att * 100 >= Tpct * held; }

/* #1: 20/28 below, need 4 in a row (simulation-verified) */
{
  const { p } = proj(28, 20);
  assert.strictEqual(p.status, "below");
  assert.strictEqual(p.needNow, 4);
  for (let n = 0; n < 4; n++) assert.strictEqual(atLeast(20 + n, 28 + n, 75), false, "after " + n + " straight attends still below");
  assert.strictEqual(atLeast(24, 32, 75), true, "4 in a row reaches 75% exactly");
  let sim = proj(30, 22).p;
  assert.strictEqual(sim.needNow, 2, "22/30 needs 2");
  assert.strictEqual(atLeast(23, 31, 75), false);
  assert.strictEqual(atLeast(24, 32, 75), true);
  sim = proj(28, 22).p;
  assert.strictEqual(sim.marginNowRaw, 1, "22/28 margin 1");
  assert.strictEqual(sim.status, "edge", "margin 1 <= safetyBuffer 2 is tier edge (§5.5)");
  assert.strictEqual(sim.needNow, 0);
}

/* #2: 30/36 margin 4 (simulation-verified) */
{
  const { p } = proj(36, 30);
  assert.strictEqual(p.marginNowRaw, 4);
  for (let s = 0; s <= 4; s++) assert.strictEqual(atLeast(30, 36 + s, 75), true, "can miss " + s);
  assert.strictEqual(atLeast(30, 41, 75), false, "5th absence drops below");
}

/* Competitor cross-check (docs/COMPETITOR_ANALYSIS.md §2): six observed
   margins from a third-party tracker, recomputed independently here. */
{
  const cases = [[46, 58, 3], [61, 77, 4], [28, 31, 6], [31, 40, 1], [41, 54, 0], [35, 45, 1]];
  for (const [att, held, miss] of cases) {
    assert.strictEqual(proj(held, att).p.marginNowRaw, miss, att + "/" + held + " can miss " + miss);
    assert.strictEqual(atLeast(att, held + miss, 75), true, att + "/" + held + " survives " + miss + " absences");
    assert.strictEqual(atLeast(att, held + miss + 1, 75), false, att + "/" + held + " fails at " + (miss + 1) + " absences");
  }
  assert.strictEqual(proj(54, 41).p.status, "edge", "41/54 sits at the baseline (margin 0)");
}

/* #3: held=0 -> nodata, no NaN anywhere */
{
  const { c, p } = proj(0, 0);
  assert.strictEqual(c.pct, null);
  assert.strictEqual(p.status, "nodata");
  assert.strictEqual(p.maxPossiblePct, null);
  assert.strictEqual(A.displayPct(c.pct, 75), null);
  assert(!Object.values(p).some(v => typeof v === "number" && isNaN(v)), "no NaN in projection");
  const withFuture = proj(0, 0, { future: 10 }).p;
  assert.strictEqual(withFuture.status, "nodata");
  assert.strictEqual(withFuture.maxPossiblePct, 100);
}

/* #4: threshold 100 and 0 edges */
{
  const perfect = proj(28, 28, { T: 100, future: 5 }).p;
  assert.strictEqual(perfect.needNow, 0);
  assert.strictEqual(perfect.marginNowRaw, 0);
  const slipped = proj(28, 27, { T: 100, future: 5 }).p;
  assert.strictEqual(slipped.needNow, Infinity, "100% with a miss can never be recovered by attending");
  assert.strictEqual(slipped.status, "unreachable");
  const zero = proj(10, 0, { T: 0 }).p;
  assert.strictEqual(zero.marginNow, Infinity);
  assert.strictEqual(zero.needNow, 0);
  assert.strictEqual(zero.status, "safe");
  assert.strictEqual(proj(0, 0, { T: 0 }).p.status, "nodata", "nodata wins even at T=0");
}

/* #5: T*held integer (float epsilon) */
{
  assert.strictEqual(proj(36, 30).p.marginNowRaw, 4, "30/0.75 is exactly 40");
  const p = proj(32, 22).p;
  assert.strictEqual(p.needNow, 8, "22/32: need ceil((24-22)/0.25) = 8");
  assert.strictEqual(atLeast(29, 39, 75), false);
  assert.strictEqual(atLeast(30, 40, 75), true);
}

/* #6: canSkipRemaining negative -> unreachable; exactly 0 (at threshold) -> edge */
{
  const unreach = proj(28, 20, { future: 2 }).p; /* final 30 needs 23 attended, only 22 reachable */
  assert.strictEqual(unreach.canSkipRemaining, -1);
  assert.strictEqual(unreach.status, "unreachable");
  const edge0 = proj(36, 27, { future: 1 }).p; /* 75.0% now; final 37 needs 28 attended */
  assert.strictEqual(edge0.canSkipRemaining, 0);
  assert.strictEqual(edge0.status, "edge");
}

/* #7 (rules-adjusted): opening balance + sessions combine; a raw periods:2
   session still counts as ONE class (COLLEGE_RULES wins over §5.7 wording). */
{
  const c = counts(3, 2, [sess("s1", "present"), sess("s1", "absent"), sess("s1", "present", { periods: 2 })]);
  assert.strictEqual(c.held, 6, "3 opening + 3 sessions, periods:2 counts once");
  assert.strictEqual(c.attended, 4);
}

/* #8: cancelled / excused / unmarked / late policies */
{
  const base = counts(10, 8);
  const withCancelled = counts(10, 8, [sess("s1", "cancelled")]);
  assert.strictEqual(withCancelled.held, base.held);
  assert.strictEqual(withCancelled.attended, base.attended);
  assert.strictEqual(withCancelled.cancelled, 1);

  const excusedAllowed = counts(10, 8, [sess("s1", "excused")], { allowExcused: true });
  assert.strictEqual(excusedAllowed.held, 10, "excused excluded when allowExcused=true");
  const excusedDefault = counts(10, 8, [sess("s1", "excused")]);
  assert.strictEqual(excusedDefault.held, 11, "allowExcused=false: medical absence inside the 75%");
  assert.strictEqual(excusedDefault.attended, 8);
  assert.strictEqual(excusedDefault.excused, 1);

  const unmarkedDefault = counts(10, 8, [sess("s1", "unmarked")]);
  assert.strictEqual(unmarkedDefault.held, 10, "unmarked excluded by default");
  assert.strictEqual(unmarkedDefault.unmarked, 1);
  const unmarkedPresent = counts(10, 8, [sess("s1", "unmarked")], { unmarkedCountsAs: "present" });
  assert.strictEqual(unmarkedPresent.held, 11);
  assert.strictEqual(unmarkedPresent.attended, 9);

  const lateDefault = counts(10, 8, [sess("s1", "late")]);
  assert.strictEqual(lateDefault.held, 11, "late counts as absent by default");
  assert.strictEqual(lateDefault.attended, 8);
  assert.strictEqual(lateDefault.late, 1);
  const latePresent = counts(10, 8, [sess("s1", "late")], { latePunchCountsAs: "present" });
  assert.strictEqual(latePresent.attended, 9);
}

/* #8b: theory+lab combined; lab counts 1; late->present; extras count */
{
  const sessions = [];
  for (let i = 0; i < 10; i++) sessions.push(sess("s1", "present", { slotId: "lec-" + i }));
  for (let i = 0; i < 4; i++) sessions.push(sess("s1", "present", { slotId: "lab-" + i }));
  const combined = counts(0, 0, sessions);
  assert.strictEqual(combined.held, 14, "10 lecture + 4 lab = one combined count of 14");
  assert.strictEqual(combined.attended, 14);

  const lateOne = sess("s1", "late");
  const before = counts(10, 8, [lateOne]);
  const after = counts(10, 8, [{ ...lateOne, status: "present" }]);
  assert.strictEqual(after.held, before.held, "late->present leaves held unchanged");
  assert.strictEqual(after.attended, before.attended + 1, "late->present raises attended by 1");

  const extra = counts(10, 8, [sess("s1", "present", { isExtra: true, slotId: null })]);
  assert.strictEqual(extra.held, 11, "extra/make-up class counts");
  assert.strictEqual(extra.attended, 9);
}

/* #9: 74.96% displays 74.9 and is below */
{
  const { c, p } = proj(2500, 1874);
  assert(Math.abs(c.pct - 74.96) < 1e-9);
  assert.strictEqual(A.displayPct(c.pct, 75), 74.9);
  assert.strictEqual(c.displayPct, 74.9);
  assert.strictEqual(p.status, "below");
  assert.strictEqual(A.displayPct(75.04, 75), 75.0, "above threshold rounds normally");
  assert.strictEqual(A.displayPct(71.4285, 75), 71.4);
}

/* §5.6 whatIfSkip / skipVerdict */
{
  const c = counts(36, 30);
  const w = A.whatIfSkip(c, 1, 75);
  assert.strictEqual(w.newStatus, "safe", "margin 3 after skipping stays above the buffer");
  assert.strictEqual(w.newMargin, 3);
  assert.strictEqual(A.skipVerdict(c, 75), "safe", "margin after skip = 3 > buffer 2");
  assert.strictEqual(A.skipVerdict(counts(28, 22), 75), "tight", "margin after skip = 0, still at/above");
  assert.strictEqual(A.skipVerdict(counts(28, 21), 75), "no", "skipping drops below 75%");
}

/* remainingPeriods: tomorrow..term end, minus cancelled, minus holidays */
{
  const TT = require("../src/core/timetable.js");
  const academic = {
    term: { id: "t1", label: "", startsOn: "2026-12-07", endsOn: "2026-12-18", trackingStartsOn: "2026-12-14" },
    holidays: [{ date: "2026-12-16", label: "h" }],
    slots: [
      { id: "sl-mon", subjectId: "s1", weekday: 0, start: "09:00", end: "09:50", type: "lecture", periods: 1, validFrom: null, validTo: null },
      { id: "sl-wed", subjectId: "s1", weekday: 2, start: "09:00", end: "09:50", type: "lab", periods: 1, validFrom: null, validTo: null },
      { id: "sl-fri", subjectId: "s1", weekday: 4, start: "11:00", end: "11:50", type: "lecture", periods: 1, validFrom: null, validTo: null }
    ],
    sessions: [{ id: "2026-12-18_sl-fri", subjectId: "s1", slotId: "sl-fri", date: "2026-12-18", start: "11:00", end: "11:50", periods: 1, status: "cancelled", reason: null, note: "", markedAt: null, isExtra: false, updatedAt: 0 }]
  };
  assert.strictEqual(TT.expandOccurrences(academic.slots, academic.term, academic.holidays, "2026-12-15", "2026-12-18").length, 1, "only Fri 18 in range (Wed holiday)");
  assert.strictEqual(A.remainingPeriods(academic, "2026-12-15"), 0, "cancelled occurrence excluded");
  assert.strictEqual(A.remainingPeriods(academic, "2026-12-14"), 1, "Mon 14 still ahead");
}

/* #12: fuzz vs brute-force integer simulation */
{
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const rand = mulberry32(20261212);
  const thresholds = [50, 60, 75, 80, 90, 100];
  for (let iter = 0; iter < 500; iter++) {
    const held = Math.floor(rand() * 41);
    const attended = held === 0 ? 0 : Math.floor(rand() * (held + 1));
    const future = Math.floor(rand() * 8);
    const T = thresholds[Math.floor(rand() * thresholds.length)];
    const c = { held: held, attended: attended, pct: held ? (attended / held) * 100 : null };
    const p = A.projectSubject({ counts: c, futurePeriods: future, thresholdPct: T, safetyBuffer: 2 });
    const tag = "iter " + iter + " held=" + held + " att=" + attended + " future=" + future + " T=" + T;

    /* brute: smallest attendance in the remaining classes that reaches T */
    let aMin = -1;
    for (let a = 0; a <= future; a++) {
      if (held + future === 0 || atLeast(attended + a, held + future, T)) { aMin = a; break; }
    }
    if (held + future > 0) {
      if (aMin < 0) {
        assert.strictEqual(p.canSkipRemaining < 0, true, tag + ": brute says unreachable");
      } else {
        assert.strictEqual(p.canSkipRemaining, future - aMin, tag + ": canSkipRemaining");
      }
    }
    if (held === 0) assert.strictEqual(p.status, "nodata", tag);
    else if (held + future > 0 && aMin < 0) assert.strictEqual(p.status, "unreachable", tag);
    else if (!atLeast(attended, held, T)) assert.strictEqual(p.status, "below", tag);

    if (T > 0 && T < 100 && held > 0) {
      /* margin by integer floor division: floor(attended*100/T) - held */
      const q = Math.floor((attended * 100) / T);
      assert.strictEqual(p.marginNowRaw, q - held, tag + ": marginNowRaw");
      if (atLeast(attended, held, T)) {
        const m = p.marginNowRaw;
        assert.strictEqual(atLeast(attended, held + m, T), true, tag + ": margin survives");
        assert.strictEqual(atLeast(attended, held + m + 1, T), false, tag + ": margin+1 fails");
      } else {
        let n = 0;
        while (!atLeast(attended + n, held + n, T) && n < 10000) n++;
        assert.strictEqual(p.needNow, n, tag + ": needNow");
      }
    }
    assert(!Object.values(p).some(v => typeof v === "number" && isNaN(v)), tag + ": no NaN");
  }
}

console.log("attendance: all assertions pass");
