/* Headless-browser smoke test (dev-only tooling; NOT part of run-all.js,
   NOT shipped, NOT in sw.js ASSETS). Serves a target tree over a local HTTP
   server, loads index.html in Chromium, completes the login screen, opens
   EVERY nav view (including Grades; plus every Student "More" menu item when
   present), and FAILS on any console error, uncaught exception (pageerror),
   failed request, or HTTP >= 400 — zero exceptions (src/css/student.css is
   merged on this branch and must load cleanly).
   Usage:  node tests/smoke.js [targetDir]   (default: repo root)
   Exit:   0 = PASS (no errors), 1 = FAIL (errors printed verbatim). */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");

const targetDir = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml",
  ".ico": "image/x-icon", ".docx": "application/octet-stream"
};

function startServer(dir) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      try {
        const urlPath = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
        let rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
        const file = path.join(dir, rel);
        if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
          res.writeHead(404); res.end("not found"); return;
        }
        res.writeHead(200, { "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream" });
        fs.createReadStream(file).pipe(res);
      } catch (e) { res.writeHead(500); res.end(String(e)); }
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

(async () => {
  const { chromium } = require("playwright");
  const errors = [];
  const visited = [];
  let currentStep = "startup";
  let server = null, browser = null;

  try {
    server = await startServer(targetDir);
    const base = "http://127.0.0.1:" + server.address().port;
    console.log("smoke: serving " + targetDir + " at " + base);

    browser = await chromium.launch({ args: ["--no-sandbox"] });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

    page.on("pageerror", e => errors.push({ step: currentStep, kind: "pageerror", text: String((e && e.stack) || e) }));
    page.on("console", m => {
      if (m.type() !== "error") return;
      const loc = (m.location() && m.location().url) || "";
      errors.push({ step: currentStep, kind: "console.error", text: m.text() + (loc ? "  [" + loc + "]" : "") });
    });
    page.on("response", r => {
      if (r.status() >= 400) errors.push({ step: currentStep, kind: "http " + r.status(), text: r.url() });
    });
    page.on("requestfailed", r => {
      const f = r.failure();
      errors.push({ step: currentStep, kind: "requestfailed", text: r.url() + "  [" + (f ? f.errorText : "") + "]" });
    });

    currentStep = "load index.html";
    await page.goto(base + "/index.html", { waitUntil: "load", timeout: 30000 });
    await page.waitForTimeout(600);

    currentStep = "login";
    if (await page.locator("#login-name").isVisible().catch(() => false)) {
      await page.fill("#login-name", "Smoke Tester");
      await page.click("#btn-login-submit");
      await page.waitForFunction(() => !document.body.classList.contains("locked"), null, { timeout: 10000 });
      visited.push("login completed");
    } else {
      visited.push("login screen not shown (already unlocked)");
    }
    await page.waitForTimeout(400);

    currentStep = "collect nav views";
    const views = await page.evaluate(() => {
      const seen = new Set(), out = [];
      document.querySelectorAll(".st-sidebar__item[data-view], .st-bottomnav__item[data-view]").forEach(el => {
        const v = el.dataset.view;
        const r = el.getBoundingClientRect();
        const visible = r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
        if (!el.closest(".st-sidebar") && !el.closest(".st-bottomnav")) return;
        if (v && !seen.has(v) && visible) { seen.add(v); out.push(v); }
      });
      return out;
    });

    for (const v of views) {
      currentStep = "open view: " + v;
      await page.evaluate(view => {
        const els = [...document.querySelectorAll('[data-view="' + view + '"]')];
        const el = els.find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }) || els[0];
        if (el) el.click();
      }, v);
      await page.waitForTimeout(450);
      const state = await page.evaluate(view => {
        const id = view === "sections" ? "view-today" : "view-" + view;
        const el = document.getElementById(id);
        if (!el) return "missing #" + id;
        return el.hidden ? "hidden" : "visible";
      }, v);
      visited.push("view " + v + " -> " + state);
      if (state !== "visible") errors.push({ step: currentStep, kind: "view-not-visible", text: "view " + v + " is " + state + " after clicking its nav item" });
    }

    /* Phase 2B: student screens must render real content (guarded so the
       smoke test still runs against pre-2B trees). */
    currentStep = "assert student views";
    const studentPresent = await page.evaluate(() => !!document.getElementById("student-today"));
    if (studentPresent) {
      const checks = await page.evaluate(() => {
        const has = s => !!document.querySelector(s);
        return {
          todaySync: has('#student-today [data-action="open-sync"], #student-today [data-action="open-portal"]'),
          welcomeCard: has('#student-today .st-setup-prompt') && has('#student-today [data-action="load-sample"]') && has('#student-today [data-action="open-manual"]'),
          attendance: has("#view-attendance .st-subject-card") || has("#view-attendance .st-empty") || has("#student-attendance-root > *"),
          timetableTabs: has('#view-timetable [data-action="tt-day"]'),
          deadlinesForm: has('#view-deadlines [data-action="deadline-add"]')
        };
      });
      for (const [k, v] of Object.entries(checks)) {
        if (!v) errors.push({ step: currentStep, kind: "student-view-missing", text: k });
      }
      visited.push("student views asserted: " + Object.keys(checks).join(", "));

      currentStep = "sync modal";
      await page.evaluate(() => {
        const nav = [...document.querySelectorAll('[data-view="today"]')].find(e => e.getBoundingClientRect().width > 0);
        if (nav) nav.click();
      });
      await page.waitForTimeout(400);
      await page.evaluate(() => {
        const b = [...document.querySelectorAll('[data-action="open-sync"], [data-action="open-portal"]')].find(e => e.getBoundingClientRect().width > 0);
        if (b) b.click();
      });
      await page.waitForTimeout(300);
      const modalOpen = await page.evaluate(() => {
        const m = document.getElementById("student-sync-modal");
        return !!m && !m.hidden;
      });
      if (!modalOpen) errors.push({ step: currentStep, kind: "sync-modal-not-open", text: "student-sync-modal stayed hidden after open-sync click" });
      else visited.push("sync modal opened");
      const detailsOpen = await page.evaluate(() => {
        const d = document.getElementById("sync-advanced");
        return d ? d.open : null;
      });
      if (detailsOpen !== false) errors.push({ step: currentStep, kind: "advanced-details-state", text: "sync-advanced details open=" + detailsOpen + " (expected closed)" });
      else visited.push("advanced JSON details closed");
      await page.evaluate(() => {
        const b = document.querySelector('#student-sync-modal [data-action="close-sync"]');
        if (b) b.click();
      });
      await page.waitForTimeout(200);
    }

    currentStep = "open student More menu items";
    const moreActions = await page.evaluate(() => [...document.querySelectorAll("[data-st-more]")].map(el => el.dataset.stMore));
    for (const a of moreActions) {
      currentStep = "more menu: " + a;
      await page.evaluate(() => {
        const btns = [...document.querySelectorAll(".st-nav-more")];
        const btn = btns.find(b => b.getBoundingClientRect().width > 0) || btns[0];
        const menu = document.getElementById("student-more-menu");
        if (btn && menu && menu.hidden) btn.click();
      });
      await page.waitForTimeout(250);
      await page.evaluate(action => {
        const el = document.querySelector('[data-st-more="' + action + '"]');
        if (el) el.click();
      }, a);
      await page.waitForTimeout(450);
      visited.push("more item " + a + " clicked");
    }

    currentStep = "settle";
    await page.waitForTimeout(600);
  } catch (e) {
    errors.push({ step: currentStep, kind: "fatal", text: String((e && e.stack) || e) });
  } finally {
    try { if (browser) await browser.close(); } catch (e) {}
    try { if (server) server.close(); } catch (e) {}
  }

  console.log("smoke: visited: " + visited.join("; "));
  if (errors.length) {
    console.log("smoke: FAIL (" + errors.length + " error(s)):");
    errors.forEach((e, i) => console.log("  " + (i + 1) + ". [" + e.step + "] " + e.kind + ": " + e.text));
    process.exit(1);
  }
  console.log("smoke: PASS (no console errors, no uncaught exceptions, no failed requests)");
  process.exit(0);
})();
