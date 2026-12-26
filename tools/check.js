"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script\b[^>]*?\ssrc=["']([^"']+)["']/gi)];
if (!scripts.length) throw new Error("No browser scripts found in index.html");

const failures = [];
function check(file, ...flags) {
  const result = spawnSync(process.execPath, [...flags, file], {
    cwd: root,
    stdio: "inherit"
  });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) failures.push(file);
}

for (const [, src] of scripts) check(src.split(/[?#]/)[0], "--check");
console.log("Browser scripts checked:", scripts.length);
for (const file of ["validate-data.js", "run-test.js", "strategy-test.js", "advisor-test.js", "combat-test.js", "audio-test.js"]) {
  console.log("\nRunning", file);
  check(path.join("tools", file));
}

if (failures.length) {
  console.error("\nFailed:", failures.join(", "));
  process.exitCode = 1;
} else {
  console.log("\nAll checks passed.");
}
