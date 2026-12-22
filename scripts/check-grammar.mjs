// Checks the TypeScript port against phrase → command pairs taken from the app's own Swift tests.
// Usage: node scripts/check-grammar.mjs ../OpenSky
import fs from "node:fs";
import path from "node:path";
import { createJiti } from "jiti";
const root = process.argv[2] ?? "../OpenSky";
const { Library } = await createJiti(import.meta.url).import("../src/grammar/library.ts");
const t0 = performance.now();
const lib = new Library(JSON.parse(fs.readFileSync("public/library.json", "utf8")));
console.log(`compiled ${lib.patterns.length} patterns in ${(performance.now() - t0).toFixed(0)} ms`);
const ids = new Set(lib.commands.map((c) => c.id));
const dir = path.join(root, "Tests/SkyDriveCoreTests");
const pairs = new Map();
// Only files whose pairs assert the library's own choice; others list tools, risks or rewrites.
for (const f of ["LibraryTests.swift", "SlangRoutingTests.swift", "BrowserTidyOpsTests.swift", "FileBatchOpsTests.swift", "SkyDriveCoreTests.swift"]) {
  const src = fs.readFileSync(path.join(dir, f), "utf8");
  for (const m of src.matchAll(/\("([^"\\]{3,90})",\s*"([a-z]+\.[a-z_.]+)"/g)) if (ids.has(m[2])) pairs.set(m[1], [m[2], f]);
}
let ok = 0;
const times = [];
for (const [phrase, [id, f]] of pairs) {
  const t = performance.now();
  const m = lib.match(phrase);
  times.push(performance.now() - t);
  if (m?.command.id === id) ok++;
  else console.log(`  miss  ${phrase}  want ${id}  got ${m?.command.id ?? "nothing"}  (${f})`);
}
times.sort((a, b) => a - b);
console.log(`${ok}/${pairs.size} agree with the app's tests, median ${times[times.length >> 1]?.toFixed(2)} ms`);
process.exit(ok / pairs.size > 0.95 ? 0 : 1);
