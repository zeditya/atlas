/* Phase 0 mode resolution, tested against the shipped code:
   - the head script (runs the real first <script> block in a vm sandbox)
   - loadPrefs() and applyUiMode() (extracted verbatim from index.html)
   Rule: saved prefs.mode wins; otherwise profiles that already have tasks
   default to classic, new profiles default to student. Student mode also
   defaults Aurora off unless the user explicitly saved a preference. */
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
assert.strictEqual(runHead({ "atlas.tasks.v2": TASKS_ONE }).ui, "classic", "existing tasks, no saved mode -> classic");
assert.strictEqual(runHead({ "atlas.tasks.v2": "[]" }).ui, "student", "empty task list -> student");
assert.strictEqual(runHead({ "atlas.prefs.v1": JSON.stringify({ mode: "student" }), "atlas.tasks.v2": TASKS_ONE }).ui, "student", "saved student wins over tasks");
assert.strictEqual(runHead({ "atlas.prefs.v1": JSON.stringify({ mode: "classic" }) }).ui, "classic", "saved classic wins");
assert.strictEqual(runHead({ "atlas.prefs.v1": JSON.stringify({ mode: "bogus" }), "atlas.tasks.v2": TASKS_ONE }).ui, "classic", "bogus saved mode falls back to tasks rule");
assert.strictEqual(runHead({ "atlas.prefs.v1": JSON.stringify({ mode: "bogus" }) }).ui, "student", "bogus saved mode, no tasks -> student");
assert.strictEqual(runHead({ "atlas.prefs.v1": "{not json", "atlas.tasks.v2": TASKS_ONE }).ui, "classic", "corrupt prefs JSON falls back without throwing");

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
assert.strictEqual(p.mode, "classic", "loadPrefs: existing tasks -> classic");
assert.strictEqual(p.aurora, true, "loadPrefs: classic default keeps Aurora on");

p = callLoadPrefs({ mode: "student" }, [{ id: "t1" }]);
assert.strictEqual(p.mode, "student", "loadPrefs: saved student wins");
assert.strictEqual(p.aurora, false, "loadPrefs: saved student, no aurora pref -> off");

p = callLoadPrefs({ mode: "classic" }, []);
assert.strictEqual(p.mode, "classic", "loadPrefs: saved classic wins");
assert.strictEqual(p.aurora, true, "loadPrefs: saved classic, no aurora pref -> on");

p = callLoadPrefs({ aurora: true }, []);
assert.strictEqual(p.mode, "student", "loadPrefs: no mode/tasks -> student");
assert.strictEqual(p.aurora, true, "loadPrefs: explicit aurora=true beats student default");

p = callLoadPrefs({ aurora: false }, [{ id: "t1" }]);
assert.strictEqual(p.mode, "classic", "loadPrefs: tasks -> classic");
assert.strictEqual(p.aurora, false, "loadPrefs: explicit aurora=false kept");

p = callLoadPrefs({ mode: "bogus" }, [{ id: "t1" }]);
assert.strictEqual(p.mode, "classic", "loadPrefs: bogus mode falls back to tasks rule");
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
assert.strictEqual(rig.dataset.ui, "classic", "applyUiMode sets dataset.ui=classic");
assert.strictEqual(rig.segBtns[1].classes.has("active"), true, "classic seg button active");
assert.strictEqual(rig.segBtns[0].classes.has("active"), false, "student seg button inactive");
assert.strictEqual(rig.segBtns[1].attrs["aria-pressed"], "true", "aria-pressed synced");
assert.strictEqual(rig.menu.hidden, true, "applyUiMode closes the More menu");
assert(rig.timerPanel.removed.includes("student-show"), "switching to classic un-reveals the student-hidden timer panel");

rig = makeApplyRig();
rig.applyUiMode("student");
assert.strictEqual(rig.dataset.ui, "student", "applyUiMode sets dataset.ui=student");
assert.strictEqual(rig.segBtns[0].classes.has("active"), true, "student seg button active");
assert.strictEqual(rig.timerPanel.removed.length, 0, "student mode does not touch the timer reveal class");

rig = makeApplyRig();
rig.applyUiMode("nonsense");
assert.strictEqual(rig.dataset.ui, "student", "applyUiMode coerces unknown modes to student");

console.log("mode: head script, loadPrefs and applyUiMode resolution all pass");
