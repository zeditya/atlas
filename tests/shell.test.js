/* Phase 0 shell contract (static checks over index.html + manifest + fixture):
   student/classic navs, More menu, mode segmented control, stub views.
   Behavioural mode checks live in mode.test.js. */
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

/* navs: classic pair kept, student pair added */
for (const id of ["classic-top-nav", "classic-bottom-nav", "student-top-nav", "student-bottom-nav"]) {
  assert(html.includes('id="' + id + '"'), "missing nav #" + id);
}
assert(html.includes("top-nav--classic") && html.includes("top-nav--student"), "top nav variant classes missing");
assert(html.includes("bottom-nav--classic") && html.includes("bottom-nav--student"), "bottom nav variant classes missing");

const studentTop = html.slice(html.indexOf('id="student-top-nav"'));
const studentTopNav = studentTop.slice(0, studentTop.indexOf("</nav>"));
for (const v of ["today", "attendance", "timetable", "deadlines", "grades"]) {
  assert(studentTopNav.includes('data-view="' + v + '"'), "student top nav missing " + v);
}
assert(studentTopNav.includes("More"), "student top nav missing More button");

const studentBottom = html.slice(html.indexOf('id="student-bottom-nav"'));
const studentBottomNav = studentBottom.slice(0, studentBottom.indexOf("</nav>"));
for (const v of ["today", "attendance", "timetable", "deadlines"]) {
  assert(studentBottomNav.includes('data-view="' + v + '"'), "student bottom nav missing " + v);
}

/* More menu destinations (build plan Phase 0 task 4) */
assert(html.includes('id="student-more-menu"'), "More menu element missing");
for (const a of ["inbox", "upcoming", "board", "focus", "sections", "notes", "appearance", "backup"]) {
  assert(html.includes('data-st-more="' + a + '"'), "More menu missing item: " + a);
}

/* mode segmented control: own class, never .mode-btn (that class drives dark/light) */
assert(html.includes('data-ui-mode="student"') && html.includes('data-ui-mode="classic"'), "Atlas mode segmented control missing");
const uiBtnClasses = [...html.matchAll(/class="([^"]*ui-mode-btn[^"]*)"/g)].map(m => m[1]);
assert(uiBtnClasses.length >= 2, "expected at least 2 ui-mode buttons, found " + uiBtnClasses.length);
for (const cls of uiBtnClasses) {
  assert(!cls.split(/\s+/).includes("mode-btn"), ".ui-mode-btn must not also carry .mode-btn (dark/light clash): " + cls);
}

/* views exist and follow the amended rules: no Excused UI, no periods UI.
   Phase 2B replaced the stubs with real screens rendered into roots. */
for (const v of ["attendance", "timetable", "deadlines"]) {
  const at = html.indexOf('id="view-' + v + '"');
  assert(at >= 0, "view missing: view-" + v);
  const section = html.slice(at, html.indexOf("</section>", at));
  assert(!/excused/i.test(section), "view-" + v + " must not offer Excused (allowExcused=false)");
  assert(!/periods/i.test(section), "view-" + v + " must not mention periods (always 1)");
  assert(section.includes('id="student-' + v + '-root"'), "view-" + v + " should host the Phase 2B student root");
}
assert(html.includes('setView("attendance")') && html.includes('setView("timetable")') && html.includes('setView("deadlines")'),
  "palette must be able to open the stub views");

/* keyboard shortcuts hint mentions the new views via the palette */
assert(html.includes("Attendance, Timetable, Deadlines"), "shortcuts hint must mention the new student views");

/* manifest colours (build plan §3.3) */
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));
assert.strictEqual(manifest.background_color, "#000000", "manifest background_color must be #000000");
assert.strictEqual(manifest.theme_color, "#000000", "manifest theme_color must be #000000");

/* v5.3 fixture shape: a real backup envelope, no aiKey, no prefs.mode yet,
   legacy grades attendance counters intact for the Phase 1 migration test. */
const fixtureRaw = fs.readFileSync(path.join(root, "tests", "fixtures", "backup-v5.3.json"), "utf8");
assert(!fixtureRaw.includes('"aiKey"'), "fixture must never contain an AI key");
const fixture = JSON.parse(fixtureRaw);
assert.strictEqual(fixture.app, "atlas", "fixture app field");
assert(Array.isArray(fixture.data.tasks) && fixture.data.tasks.length >= 1, "fixture needs tasks (classic-default scenario)");
assert.strictEqual(fixture.data.prefs.mode, undefined, "v5.3 fixture prefs predate prefs.mode");
assert(!("aiKey" in fixture.data.prefs), "fixture prefs must not carry aiKey");
const taskIds = fixture.data.tasks.map(t => t.id);
assert.strictEqual(new Set(taskIds).size, taskIds.length, "fixture task ids must be unique");
for (const s of fixture.data.grades.subjects) {
  assert(/^[A-Za-z0-9_-]+$/.test(s.id), "fixture subject id charset: " + s.id);
  assert(s.attendance.attended <= s.attendance.held, "fixture attendance attended<=held for " + s.name);
  assert(!("kind" in s), "fixture subject must not carry a kind (combined theory+lab rule)");
}

console.log("shell: navs, More menu, mode seg, stub views, manifest and fixture all pass");
