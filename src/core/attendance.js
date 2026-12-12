/* Atlas core: attendance counts, projection, risk tiers, what-if.
   DOM-free, unit-tested (tests/attendance.test.js). College rules win:
   75% per subject, theory+lab combined into ONE count per subject, every
   class counts as ONE (periods is always 1 and never weights anything),
   late punch counts as absent by default until the teacher confirms,
   medical absence sits inside the 75% (allowExcused=false), extra classes
   count like normal ones, and the 70% severe-case figure is never used
   in any calculation here. Percentages are compared exactly; display
   floors to 1 decimal when below threshold (74.96% shows 74.9, not 75.0). */
(function (root) {
  'use strict';
  const Dates = (typeof require === "function") ? require("./dates.js") : root.AtlasDates;
  const Schema = (typeof require === "function") ? require("./academic-schema.js") : root.AtlasAcademicSchema;
  const Timetable = (typeof require === "function") ? require("./timetable.js") : root.AtlasTimetable;

  const EPS = 1e-9;
  const FALLBACK_POLICY = {
    thresholdPct: 75, scope: "subject", punchWindowMin: 10,
    unmarkedCountsAs: "excluded", latePunchCountsAs: "absent",
    allowExcused: false, severeCaseThresholdPct: 70, safetyBuffer: 2, notes: ""
  };
  const DEFAULT_POLICY = (Schema && Schema.DEFAULT_POLICY) || FALLBACK_POLICY;

  function policyWith(policy) {
    const out = { ...DEFAULT_POLICY };
    if (policy && typeof policy === "object") {
      for (const k of Object.keys(policy)) if (policy[k] !== undefined) out[k] = policy[k];
    }
    return out;
  }
  function intAtLeast(v, min) {
    const n = Number(v);
    return isFinite(n) ? Math.max(min, Math.round(n)) : min;
  }
  function pctOf(attended, held) { return held > 0 ? (attended / held) * 100 : null; }

  /* 1-decimal display value: floored when below threshold so a 74.96% can
     never display as 75.0%; rounded normally at/above threshold. */
  function displayPct(pct, thresholdPct) {
    if (pct === null || pct === undefined || !isFinite(pct)) return null;
    const t = thresholdPct === null || thresholdPct === undefined ? DEFAULT_POLICY.thresholdPct : thresholdPct;
    if (pct < t) return Math.floor((pct + EPS) * 10) / 10;
    return Math.round((pct + EPS) * 10) / 10;
  }

  /* Counts for ONE subject. Every session counts as exactly one class,
     regardless of slot type (lecture/lab/tutorial are display-only) or
     duration. Opening balance (portal numbers at tracking start) is the
     base; sessions add on top. */
  function subjectCounts(subject, sessions, policy) {
    const pol = policyWith(policy);
    const subjectId = subject && subject.id;
    let held = subject ? intAtLeast(subject.openingHeld, 0) : 0;
    let attended = subject ? Math.min(held, intAtLeast(subject.openingAttended, 0)) : 0;
    const counts = { held: held, attended: attended, absent: 0, late: 0, excused: 0, cancelled: 0, unmarked: 0, pct: null };
    for (const s of (Array.isArray(sessions) ? sessions : [])) {
      if (!s || s.subjectId !== subjectId) continue;
      switch (s.status) {
        case "present":
          counts.held++; counts.attended++;
          break;
        case "absent":
          counts.held++; counts.absent++;
          break;
        case "late":
          counts.late++; counts.held++;
          if (pol.latePunchCountsAs === "present") counts.attended++;
          break;
        case "excused":
          counts.excused++;
          /* allowExcused=false (this college): a medical absence is inside
             the 75% criterion, so it counts as held-but-not-attended. */
          if (!pol.allowExcused) counts.held++;
          break;
        case "cancelled":
          counts.cancelled++;
          break;
        default: /* unmarked and anything unknown */
          counts.unmarked++;
          if (pol.unmarkedCountsAs === "present") { counts.held++; counts.attended++; }
          break;
      }
    }
    counts.pct = pctOf(counts.attended, counts.held);
    counts.displayPct = displayPct(counts.pct, effectiveThreshold(subject, pol));
    return counts;
  }

  function effectiveThreshold(subject, policy) {
    if (subject && subject.thresholdPct !== null && subject.thresholdPct !== undefined) return subject.thresholdPct;
    const pol = policyWith(policy);
    return pol.thresholdPct === null || pol.thresholdPct === undefined ? DEFAULT_POLICY.thresholdPct : pol.thresholdPct;
  }

  function combineCounts(list) {
    const out = { held: 0, attended: 0, absent: 0, late: 0, excused: 0, cancelled: 0, unmarked: 0, pct: null };
    for (const c of (Array.isArray(list) ? list : [])) {
      if (!c) continue;
      out.held += c.held || 0; out.attended += c.attended || 0;
      out.absent += c.absent || 0; out.late += c.late || 0;
      out.excused += c.excused || 0; out.cancelled += c.cancelled || 0; out.unmarked += c.unmarked || 0;
    }
    out.pct = pctOf(out.attended, out.held);
    return out;
  }

  /* Projection per §5.3/§5.5. futurePeriods = classes still to come (each 1),
     e.g. remainingPeriods(academic, tomorrow). Omitting futurePeriods means
     "remaining unknown" (term end not known): the unreachable tier (§5.5
     "when term end known") then never applies. Passing 0 means the caller
     knows no classes remain. */
  function projectSubject(input) {
    const counts = (input && input.counts) || { held: 0, attended: 0 };
    const held = intAtLeast(counts.held, 0);
    const attended = intAtLeast(counts.attended, 0);
    const futureKnown = !!(input && input.futurePeriods !== undefined && input.futurePeriods !== null);
    const futurePeriods = futureKnown ? intAtLeast(input.futurePeriods, 0) : 0;
    let thresholdPct = input && input.thresholdPct !== null && input.thresholdPct !== undefined ? Number(input.thresholdPct) : DEFAULT_POLICY.thresholdPct;
    if (!isFinite(thresholdPct)) thresholdPct = DEFAULT_POLICY.thresholdPct;
    thresholdPct = Math.min(100, Math.max(0, thresholdPct));
    const T = thresholdPct / 100;
    const safetyBuffer = input && input.safetyBuffer !== null && input.safetyBuffer !== undefined ? Number(input.safetyBuffer) : DEFAULT_POLICY.safetyBuffer;

    let marginNowRaw, needNow;
    if (T <= 0) {
      marginNowRaw = Infinity; needNow = 0;
    } else if (T >= 1) {
      marginNowRaw = attended - held;
      needNow = attended >= held ? 0 : Infinity;
    } else {
      marginNowRaw = Math.floor(attended / T - held + EPS);
      needNow = attended + EPS >= T * held ? 0 : Math.ceil((T * held - attended) / (1 - T) - EPS);
    }
    const marginNow = marginNowRaw === Infinity ? Infinity : Math.max(0, marginNowRaw);

    const finalHeld = held + futurePeriods;
    const minAttendedFinal = Math.ceil(T * finalHeld - EPS);
    const needFromRemaining = Math.max(0, minAttendedFinal - attended);
    const canSkipRemaining = futurePeriods - needFromRemaining;
    const maxPossiblePct = finalHeld > 0 ? ((attended + futurePeriods) / finalHeld) * 100 : null;
    const pct = counts.pct !== null && counts.pct !== undefined ? counts.pct : pctOf(attended, held);

    let status;
    if (held === 0) status = "nodata";
    else if (futureKnown && canSkipRemaining < 0) status = "unreachable";
    else if (pct < thresholdPct - EPS) status = "below";
    else if (marginNow <= safetyBuffer) status = "edge";
    else status = "safe";

    return {
      thresholdPct: thresholdPct,
      pct: pct,
      displayPct: displayPct(pct, thresholdPct),
      marginNow: marginNow,
      marginNowRaw: marginNowRaw,
      needNow: needNow,
      remainingKnown: futureKnown,
      remainingPeriods: futurePeriods,
      finalHeld: finalHeld,
      minAttendedFinal: minAttendedFinal,
      needFromRemaining: needFromRemaining,
      canSkipRemaining: canSkipRemaining,
      maxPossiblePct: maxPossiblePct,
      status: status
    };
  }

  /* What if the next nClasses classes are skipped (each counts once)? */
  function whatIfSkip(counts, nClasses, thresholdPct, futurePeriods, safetyBuffer) {
    const base = counts || { held: 0, attended: 0 };
    const skip = intAtLeast(nClasses, 0);
    const held = intAtLeast(base.held, 0) + skip;
    const attended = intAtLeast(base.attended, 0);
    const newCounts = { ...base, held: held, attended: attended, pct: pctOf(attended, held) };
    const proj = projectSubject({
      counts: newCounts,
      futurePeriods: futurePeriods, /* undefined = remaining unknown, passed through */
      thresholdPct: thresholdPct,
      safetyBuffer: safetyBuffer
    });
    return {
      newPct: proj.pct,
      newDisplayPct: proj.displayPct,
      newMargin: proj.marginNowRaw,
      newMarginClamped: proj.marginNow,
      newStatus: proj.status,
      canSkipRemaining: proj.canSkipRemaining
    };
  }

  /* Per-class verdict for the Today screen (§5.6): "safe" | "tight" | "no". */
  function skipVerdict(counts, thresholdPct, futurePeriods, safetyBuffer) {
    const buffer = safetyBuffer === null || safetyBuffer === undefined ? DEFAULT_POLICY.safetyBuffer : safetyBuffer;
    const w = whatIfSkip(counts, 1, thresholdPct, futurePeriods, safetyBuffer);
    if (w.newStatus === "unreachable" || w.newStatus === "below" || w.newStatus === "nodata") return "no";
    return w.newMargin > buffer ? "safe" : "tight";
  }

  /* Classes still to come from fromKey (default tomorrow) through term end,
     excluding holidays and already-cancelled occurrences. */
  function remainingPeriods(academic, fromKey) {
    if (!Timetable || !Dates || !academic || !academic.term) return 0;
    const end = academic.term.endsOn;
    if (!Dates.isValidKey(end)) return 0;
    const from = Dates.isValidKey(fromKey) ? fromKey : Dates.addDays(Dates.todayKey(), 1);
    if (!from || from > end) return 0;
    const cancelledIds = new Set((Array.isArray(academic.sessions) ? academic.sessions : [])
      .filter(s => s && s.status === "cancelled").map(s => s.id));
    return Timetable.expandOccurrences(academic.slots || [], academic.term, academic.holidays || [], from, end)
      .filter(o => !cancelledIds.has(o.date + "_" + o.slotId)).length;
  }

  const AtlasAttendance = {
    DEFAULT_POLICY, subjectCounts, combineCounts, projectSubject,
    whatIfSkip, skipVerdict, displayPct, effectiveThreshold, remainingPeriods
  };
  if (typeof module !== "undefined" && module.exports) module.exports = AtlasAttendance;
  else root.AtlasAttendance = AtlasAttendance;
})(typeof window !== "undefined" ? window : globalThis);
