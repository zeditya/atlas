/* Student-only lock (Phase 2C), tested against the shipped code:
   - the head script (runs the real first <script> block in a vm sandbox)
   - loadPrefs() and applyUiMode() (extracted verbatim from index.html)
   Rule: data-ui is permanently "student" on boot, whatever localStorage
   holds (saved classic prefs are ignored; stored data is preserved).
   Aurora defaults off unless the user explicitly saved a preference. */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

/* ---- head script: dataset.ui before first paint ---- */
const headMatch = html.match(/<script>([\s\S]*?)<\/script>/);
assert(headMatch, "head theme script not found");
const headCode = headMatch[1];
assert(headCode.includes("dataset.theme"), "first script block should be the head theme/mode script");

function runHead(store) {
  const dataset = {};
  const sandbox = {
    localStorage: { getItem: k => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null) },
    document: { documentElement: { dataset } },
    matchMedia: () => ({ matches: false })
  };
  sandbox.window = sandbox;
  vm.runInNewContext(headCode, sandbox);
  return dataset;
}

const TASKS_ONE = JSON.stringify([{ id: "t1" }]);
assert.strictEqual(runHead({}).ui, "student", "fresh profile -> student");
assert.strictEqual(runHead({ "atlas.tasks.v2": TASKS_ONE }).ui, "student", "existing tasks -> still student (locked)");
assert.strictEqual(runHead({ "atlas.tasks.v2": "[]" }).ui, "student", "empty task list -> student");
assert.strictEqual(runHead({ "atlas.prefs.v1": JSON.stringify({ mode: "student" }), "atlas.tasks.v2": TASKS_ONE }).ui, "student", "saved student -> student");
assert.strictEqual(runHead({ "atlas.prefs.v1": JSON.stringify({ mode: "classic" }) }).ui, "student", "saved classic is ignored (locked student)");
assert.strictEqual(runHead({ "atlas.prefs.v1": JSON.stringify({ mode: "bogus" }), "atlas.tasks.v2": TASKS_ONE }).ui, "student", "bogus saved mode -> student");
assert.strictEqual(runHead({ "atlas.prefs.v1": JSON.stringify({ mode: "bogus" }) }).ui, "student", "bogus saved mode, no tasks -> student");
assert.strictEqual(runHead({ "atlas.prefs.v1": "{not json", "atlas.tasks.v2": TASKS_ONE }).ui, "student", "corrupt prefs JSON -> student without throwing");

/* ---- extract a shipped function verbatim (brace matching, string aware) ---- */
function extractFunction(src, name) {
  const start = src.indexOf("function " + name + "(");
  assert(start >= 0, "function " + name + " not found in index.html");
  let i = src.indexOf("{", start);
  let depth = 0, inStr = null, esc = false, inLine = false, inBlock = false;
  for (let j = i; j < src.length; j++) {
    const c = src[j], n = src[j + 1] || "";
    if (inLine) { if (c === "\n") inLine = false; continue; }
    if (inBlock) { if (c === "*" && n === "/") { inBlock = false; j++; } continue; }
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === inStr) inStr = null;
      continue;
    }
    if (c === "/" && n === "/") { inLine = true; continue; }
    if (c === "/" && n === "*") { inBlock = true; continue; }
    if (c === '"' || c === "'" || c === "`") { inStr = c; continue; }
    if (c === "{") depth++;
    else if (c === "}") { depth--; if (depth === 0) return src.slice(start, j + 1); }
  }
  assert.fail("unterminated function " + name);
}

/* ---- loadPrefs ---- */
const loadPrefsCode = extractFunction(html, "loadPrefs");
function callLoadPrefs(savedPrefs, taskList) {
  const factory = new Function("Store", "REDUCED", "tasks", "PREFS_KEY", loadPrefsCode + "\nreturn loadPrefs;");
  const Store = { read: () => savedPrefs };
  return factory(Store, false, taskList, "atlas.prefs.v1")();
}

let p = callLoadPrefs({}, []);
assert.strictEqual(p.mode, "student", "loadPrefs: fresh -> student");
assert.strictEqual(p.aurora, false, "loadPrefs: student default turns Aurora off");

p = callLoadPrefs({}, [{ id: "t1" }]);
assert.strictEqual(p.mode, "student", "loadPrefs: existing tasks -> student (locked)");
assert.strictEqual(p.aurora, false, "loadPrefs: student default keeps Aurora off");

p = callLoadPrefs({ mode: "student" }, [{ id: "t1" }]);
assert.strictEqual(p.mode, "student", "loadPrefs: saved student -> student");
assert.strictEqual(p.aurora, false, "loadPrefs: saved student, no aurora pref -> off");

p = callLoadPrefs({ mode: "classic" }, []);
assert.strictEqual(p.mode, "student", "loadPrefs: saved classic ignored (locked student)");
assert.strictEqual(p.aurora, false, "loadPrefs: saved classic, no aurora pref -> off");

p = callLoadPrefs({ aurora: true }, []);
assert.strictEqual(p.mode, "student", "loadPrefs: no mode/tasks -> student");
assert.strictEqual(p.aurora, true, "loadPrefs: explicit aurora=true beats student default");

p = callLoadPrefs({ aurora: false }, [{ id: "t1" }]);
assert.strictEqual(p.mode, "student", "loadPrefs: tasks -> student (locked)");
assert.strictEqual(p.aurora, false, "loadPrefs: explicit aurora=false kept");

p = callLoadPrefs({ mode: "bogus" }, [{ id: "t1" }]);
assert.strictEqual(p.mode, "student", "loadPrefs: bogus mode -> student (locked)");
assert.strictEqual(p.capacity, 270, "loadPrefs: capacity default unchanged");

/* ---- applyUiMode ---- */
const applyCode = extractFunction(html, "applyUiMode");
function fakeButton(uiMode) {
  return {
    dataset: { uiMode },
    classes: new Set(),
    attrs: {},
    classList: { toggle(c, on) { if (on) this._s.add(c); else this._s.delete(c); }, _s: null },
    setAttribute(k, v) { this.attrs[k] = v; }
  };
}
function makeApplyRig() {
  const segBtns = [fakeButton("student"), fakeButton("classic")];
  segBtns.forEach(b => { b.classList._s = b.classes; });
  const moreBtns = [fakeButton(""), fakeButton("")];
  moreBtns.forEach(b => { b.classList._s = b.classes; });
  const menu = { hidden: false };
  const timerPanel = { removed: [], classList: { remove(c) { timerPanel.removed.push(c); } } };
  const dataset = {};
  const documentStub = {
    documentElement: { dataset },
    getElementById: id => (id === "student-more-menu" ? menu : null),
    querySelector: sel => (sel === ".timer-panel" ? timerPanel : null)
  };
  const $$ = sel => (sel === ".ui-mode-btn" ? segBtns : sel === ".st-nav-more" ? moreBtns : []);
  const factory = new Function("document", "$$", applyCode + "\nreturn applyUiMode;");
  return { applyUiMode: factory(documentStub, $$), segBtns, moreBtns, menu, timerPanel, dataset };
}

let rig = makeApplyRig();
rig.applyUiMode("classic");
assert.strictEqual(rig.dataset.ui, "student", "applyUiMode('classic') is locked to student");
assert.strictEqual(rig.segBtns[0].classes.has("active"), true, "student seg button active");
assert.strictEqual(rig.segBtns[1].classes.has("active"), false, "classic seg button inactive");
assert.strictEqual(rig.segBtns[0].attrs["aria-pressed"], "true", "aria-pressed synced");
assert.strictEqual(rig.menu.hidden, true, "applyUiMode closes the More menu");
assert.strictEqual(rig.timerPanel.removed.length, 0, "locked student mode never touches the timer reveal class");

rig = makeApplyRig();
rig.applyUiMode("student");
assert.strictEqual(rig.dataset.ui, "student", "applyUiMode sets dataset.ui=student");
assert.strictEqual(rig.segBtns[0].classes.has("active"), true, "student seg button active");
assert.strictEqual(rig.timerPanel.removed.length, 0, "student mode does not touch the timer reveal class");

rig = makeApplyRig();
rig.applyUiMode("nonsense");
assert.strictEqual(rig.dataset.ui, "student", "applyUiMode coerces unknown modes to student");

console.log("mode: head script, loadPrefs and applyUiMode resolution all pass");
