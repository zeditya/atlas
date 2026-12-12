/* §5.1 dates.js: month ends, leap years, Dec->Jan, known weekdays, DST-safe addDays. */
const assert = require("assert");
const D = require("../src/core/dates.js");

assert.strictEqual(D.isValidKey("2026-12-12"), true);
assert.strictEqual(D.isValidKey("2024-02-29"), true, "leap day valid in leap year");
assert.strictEqual(D.isValidKey("2026-02-29"), false, "no leap day in 2026");
assert.strictEqual(D.isValidKey("2026-02-30"), false);
assert.strictEqual(D.isValidKey("2026-13-01"), false);
assert.strictEqual(D.isValidKey("2026-1-1"), false);
assert.strictEqual(D.isValidKey("12/12/2026"), false);
assert.strictEqual(D.isValidKey(null), false);

assert.deepStrictEqual(D.parseKey("2026-12-12"), { year: 2026, month: 12, day: 12 });
assert.strictEqual(D.parseKey("2026-02-30"), null);
assert.strictEqual(D.fmtKey(new Date(2026, 11, 12)), "2026-12-12");
assert.strictEqual(D.fmtKey(new Date(2026, 0, 5)), "2026-01-05");
assert.strictEqual(D.fmtKey("nope"), null);
assert.strictEqual(D.todayKey(new Date(2026, 11, 12, 23, 59)), "2026-12-12");

assert.strictEqual(D.weekdayMon0("2026-12-14"), 0, "2026-12-14 is a Monday");
assert.strictEqual(D.weekdayMon0("2026-12-12"), 5, "2026-12-12 is a Saturday");
assert.strictEqual(D.weekdayMon0("2026-12-13"), 6, "2026-12-13 is a Sunday");
assert.strictEqual(D.weekdayMon0("2026-01-01"), 3, "2026-01-01 is a Thursday");
assert.strictEqual(D.weekdayMon0("bogus"), null);

assert.strictEqual(D.addDays("2026-01-31", 1), "2026-02-01", "month end");
assert.strictEqual(D.addDays("2024-02-28", 1), "2024-02-29", "leap February");
assert.strictEqual(D.addDays("2026-02-28", 1), "2026-03-01", "common February");
assert.strictEqual(D.addDays("2026-12-31", 1), "2027-01-01", "Dec -> Jan");
assert.strictEqual(D.addDays("2026-12-12", -12), "2026-11-30");
assert.strictEqual(D.addDays("2026-03-08", 1), "2026-03-09", "DST-start weekend (US) stays exact");
assert.strictEqual(D.addDays("2026-11-01", 1), "2026-11-02", "DST-end weekend (US) stays exact");
assert.strictEqual(D.addDays("bogus", 1), null);

assert.deepStrictEqual(D.eachDay("2026-12-11", "2026-12-14"), ["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14"]);
assert.deepStrictEqual(D.eachDay("2026-12-14", "2026-12-11"), []);
assert.strictEqual(D.eachDay("2026-12-30", "2027-01-02").length, 4);

assert.strictEqual(D.minutes("09:30"), 570);
assert.strictEqual(D.minutes("00:00"), 0);
assert.strictEqual(D.minutes("24:00"), null);
assert.strictEqual(D.isValidTime("23:59"), true);
assert.strictEqual(D.isValidTime("9:30"), false);

assert.strictEqual(D.cmpKey("2026-12-11", "2026-12-12"), -1);
assert.strictEqual(D.cmpKey("2026-12-12", "2026-12-12"), 0);
assert.strictEqual(D.cmpKey("2027-01-01", "2026-12-31"), 1);

console.log("dates: all assertions pass");
