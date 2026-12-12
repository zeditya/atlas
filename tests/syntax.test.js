/* Parse-check every inline script block in index.html, sw.js and src/**.
   Compiles with vm.Script (parse only, nothing executes). */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

const blocks = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
assert(blocks.length >= 3, "expected at least 3 inline script blocks, found " + blocks.length);
blocks.forEach((code, i) => {
  new vm.Script(code, { filename: "index.html inline script #" + (i + 1) });
});

function checkJs(file) {
  new vm.Script(fs.readFileSync(file, "utf8"), { filename: path.relative(root, file) });
}
checkJs(path.join(root, "sw.js"));

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.isFile() && e.name.endsWith(".js")) checkJs(p);
  }
}
walk(path.join(root, "src"));

console.log("syntax: " + blocks.length + " inline blocks + sw.js + src/** parse cleanly");
