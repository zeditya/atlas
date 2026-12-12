/* Phase 0 test runner: runs every *.test.js next to this file with plain
   node + assert (no framework, no dependencies). Exits non-zero on failure. */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const dir = __dirname;
const files = fs.readdirSync(dir).filter(f => f.endsWith(".test.js")).sort();
if (!files.length) {
  console.error("No *.test.js files found in " + dir);
  process.exit(1);
}

let failed = 0;
for (const f of files) {
  try {
    execFileSync(process.execPath, [path.join(dir, f)], { stdio: "inherit" });
    console.log("ok - " + f);
  } catch (e) {
    failed++;
    console.error("FAIL - " + f);
  }
}

if (failed) {
  console.error(failed + " of " + files.length + " test files failed");
  process.exit(1);
}
console.log(files.length + " test files passed");
