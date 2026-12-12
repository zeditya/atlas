/* Dev demo for the attendance engine (not shipped, not in run-all.js).
   Usage: node tests/attendance-demo.js <attended> <held> [threshold=75] [remaining]
   Operate via: npm run attendance-demo -- 20 28 75 10
   Prints plain-English results for the given numbers, then a self-check
   table (OK/WRONG) against the canonical cases. Exit 1 if any check fails,
   exit 2 on invalid arguments. */
"use strict";
const A = require("../src/core/attendance.js");

function project(attended, held, thresholdPct, futurePeriods) {
  const counts = A.subjectCounts(
    { id: "demo", openingHeld: held, openingAttended: attended },
    [], { thresholdPct: thresholdPct }
  );
  return { counts: counts, proj: A.projectSubject({ counts: counts, futurePeriods: futurePeriods, thresholdPct: thresholdPct, safetyBuffer: 2 }) };
}

function skillsLine(p) {
  const T = p.thresholdPct;
  if (p.status === "nodata") return "No classes recorded yet, so there is no percentage and nothing to plan against.";
  if (T <= 0) return "At a 0% threshold you can miss any number of classes.";
  if (p.needNow === Infinity) return "Classes needed in a row: impossible — at a 100% threshold a single miss can never be recovered by attending more.";
  if (p.needNow > 0) return "Classes needed in a row: attend the next " + p.needNow + (p.needNow === 1 ? " class" : " classes") + " without missing to reach " + T + "%.";
  return "Absences allowed: you can miss " + p.marginNowRaw + (p.marginNowRaw === 1 ? " more class" : " more classes") + " and stay at or above " + T + "%.";
}

function statusLine(p) {
  const T = p.thresholdPct;
  switch (p.status) {
    case "nodata": return "Status: no data yet.";
    case "safe": return "Status: safe — comfortably above " + T + "%.";
    case "edge": return "Status: tight — above " + T + "%, but with almost no margin.";
    case "below": return "Status: below the " + T + "% limit, but still reachable.";
    case "unreachable": return "Status: at risk — even attending every remaining class cannot reach " + T + "% by term end.";
    default: return "Status: " + p.status + ".";
  }
}

/* ---- self-check (canonical cases) ---- */
function selfCheck() {
  const rows = [];
  function row(label, expected, actual, ok) { rows.push({ label: label, expected: expected, actual: actual, ok: ok }); }

  let p = project(20, 28, 75, undefined).proj;
  row("20/28 @75%", "needs 4 in a row", "needs " + p.needNow + " in a row", p.needNow === 4 && p.status === "below");

  p = project(22, 28, 75, undefined).proj;
  row("22/28 @75%", "can miss 1", "can miss " + p.marginNowRaw, p.marginNowRaw === 1);

  p = project(22, 30, 75, undefined).proj;
  row("22/30 @75%", "needs 2 in a row", "needs " + p.needNow + " in a row", p.needNow === 2);

  p = project(30, 36, 75, undefined).proj;
  row("30/36 @75%", "can miss 4", "can miss " + p.marginNowRaw, p.marginNowRaw === 4);

  /* Competitor cross-check (docs/COMPETITOR_ANALYSIS.md §2): six margins
     observed on a third-party tracker; computed independently by Atlas. */
  for (const [att, held, miss] of [[46, 58, 3], [61, 77, 4], [28, 31, 6], [31, 40, 1], [41, 54, 0], [35, 45, 1]]) {
    const cp = project(att, held, 75, undefined).proj;
    row(att + "/" + held + " @75% (competitor)", "can miss " + miss, "can miss " + cp.marginNowRaw, cp.marginNowRaw === miss);
  }

  const zero = project(0, 0, 75, undefined);
  row("0/0 @75%", "no data", zero.proj.status === "nodata" && zero.counts.pct === null ? "no data" : zero.proj.status,
    zero.proj.status === "nodata" && zero.counts.pct === null && zero.proj.displayPct === null);

  const near = project(1874, 2500, 75, undefined);
  row("1874/2500 = 74.96% @75%", "displays 74.9, below", "displays " + near.counts.displayPct + ", " + near.proj.status,
    near.counts.displayPct === 74.9 && near.proj.status === "below");

  console.log("Self-check:");
  const w = Math.max(...rows.map(r => r.label.length));
  let allOk = true;
  for (const r of rows) {
    if (!r.ok) allOk = false;
    console.log("  " + r.label.padEnd(w) + "  expected: " + r.expected.padEnd(24) + " actual: " + r.actual.padEnd(24) + " " + (r.ok ? "OK" : "WRONG"));
  }
  return allOk;
}

/* ---- CLI case ---- */
function parseNonNegInt(s) {
  if (s === undefined || !/^\d+$/.test(String(s))) return null;
  return parseInt(s, 10);
}

function main() {
  const args = process.argv.slice(2);
  const checkOk = selfCheck();

  if (!args.length) {
    console.log("\nUsage: npm run attendance-demo -- <attended> <held> [threshold=75] [remaining]");
    console.log("  remaining = classes left this term (omit = unknown; pass 0 = none left).");
    process.exit(checkOk ? 0 : 1);
  }

  const attended = parseNonNegInt(args[0]);
  const held = parseNonNegInt(args[1]);
  const thresholdPct = args[2] === undefined ? 75 : Number(args[2]);
  const remainingProvided = args[3] !== undefined;
  const remaining = remainingProvided ? parseNonNegInt(args[3]) : 0;

  if (attended === null || held === null || attended > held ||
      !isFinite(thresholdPct) || thresholdPct < 0 || thresholdPct > 100 ||
      (remainingProvided && remaining === null)) {
    console.error("\nInvalid arguments. Expected: <attended> <held> [threshold 0-100] [remaining], with attended <= held, all non-negative integers.");
    process.exit(2);
  }

  const { counts, proj } = project(attended, held, thresholdPct, remainingProvided ? remaining : undefined);
  const finalProj = remainingProvided && remaining !== proj.remainingPeriods ? proj
    : A.projectSubject({ counts: counts, futurePeriods: remaining, thresholdPct: thresholdPct, safetyBuffer: 2 });

  console.log("\nAttended " + attended + " of " + held + " classes" +
    (counts.pct === null ? " — no classes held yet." : " = " + counts.displayPct + "% (exact " + counts.pct.toFixed(2) + "%)."));
  console.log("Per-subject threshold: " + thresholdPct + "%.");
  console.log(statusLine(proj));
  console.log(skillsLine(proj));
  console.log("End of term (" + (remainingProvided
    ? remaining + " class" + (remaining === 1 ? "" : "es") + " remaining"
    : "no remaining count given, shown as if 0 remain") + "):");
  if (finalProj.canSkipRemaining < 0) {
    console.log("  Even attending all " + remaining + " remaining, the best possible finish is " +
      (finalProj.maxPossiblePct === null ? "no data" : A.displayPct(finalProj.maxPossiblePct, thresholdPct) + "%") +
      " — below " + thresholdPct + "%.");
    if (remaining === 0 && remainingProvided) console.log("  With no classes remaining, the term ends at the percentage above.");
  } else {
    console.log("  Final classes held would be " + finalProj.finalHeld + "; at least " + finalProj.minAttendedFinal + " attended in total are needed.");
    console.log("  You still need " + finalProj.needFromRemaining + " of the remaining " + remaining + ", so you can skip at most " + finalProj.canSkipRemaining + ".");
    console.log("  Best possible finish if you attend everything left: " +
      (finalProj.maxPossiblePct === null ? "no data" : A.displayPct(finalProj.maxPossiblePct, thresholdPct) + "%") + ".");
  }

  process.exit(checkOk ? 0 : 1);
}

main();
