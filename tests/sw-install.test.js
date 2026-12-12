/* Guard (build plan §3.3): one missing asset must not break SW install, and
   the cache version must move when the shell changes. */
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const sw = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");

assert(sw.includes("Promise.allSettled"), "sw.js install must use Promise.allSettled per asset");
assert(!sw.includes("cache.addAll"), "sw.js must not use all-or-nothing cache.addAll (fragile install)");

const m = sw.match(/CACHE_VERSION\s*=\s*"([^"]+)"/);
assert(m, "sw.js must declare CACHE_VERSION");
assert.notStrictEqual(m[1], "atlas-v53-1", "CACHE_VERSION must be bumped for the Phase 0 shell (was atlas-v53-1)");

/* Functional: run the real install handler against a fake Cache API where
   one asset fails — install must still complete and call skipWaiting. */
const vm = require("vm");
(async () => {
  const handlers = {};
  const added = [];
  let skipped = false;
  const fakeCache = {
    add: a => (a.includes("maskable") ? Promise.reject(new Error("missing")) : Promise.resolve(added.push(a)))
  };
  const sandbox = {
    self: {
      addEventListener: (name, fn) => { handlers[name] = fn; },
      skipWaiting: () => { skipped = true; },
      clients: { claim: () => {} },
      location: { origin: "https://example.test" }
    },
    caches: {
      open: () => Promise.resolve(fakeCache),
      keys: () => Promise.resolve([]),
      delete: () => Promise.resolve(true),
      match: () => Promise.resolve(undefined)
    },
    Promise, URL, console
  };
  vm.runInNewContext(sw, sandbox);
  assert.strictEqual(typeof handlers.install, "function", "sw.js must register an install handler");
  let waited = null;
  handlers.install({ waitUntil: p => { waited = p; } });
  await waited;
  assert.strictEqual(skipped, true, "install must call skipWaiting even when one asset fails");
  const assetsBlock = sw.match(/const ASSETS = \[([\s\S]*?)\];/);
  const totalAssets = assetsBlock ? [...assetsBlock[1].matchAll(/"([^"]+)"/g)].length : 0;
  assert.strictEqual(added.length, totalAssets - 1, "every asset except the failing one should be cached: got " + added.length + " of " + totalAssets);
  assert(!added.some(a => a.includes("maskable")), "failed asset must not be recorded as added");
  console.log("sw-install: resilient install + CACHE_VERSION=" + m[1] + " (fake-cache run cached " + added.length + " assets with 1 failure)");
})().catch(e => { console.error(e); process.exit(1); });
