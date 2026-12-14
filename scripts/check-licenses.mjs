// Fails if any installed package has a license outside the lists below (polish block, Dec 2026).
// Shipped code (production dependencies) may only use permissive licenses. Build and test tools
// may also use the few weak or attribution licenses listed, which apply to the tools themselves
// and put nothing into what the app ships. A new license means: check it, add it here with its
// reason, and credit the package in CREDITS.md.
import { execFileSync } from "node:child_process";

const PERMISSIVE = new Set([
  "MIT",
  "MIT-0",
  "ISC",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "Apache-2.0",
  "0BSD",
  "BlueOak-1.0.0",
  "CC0-1.0",
  "(MIT OR CC0-1.0)",
]);
const TOOLS_ONLY = new Map([
  // axe-core (accessibility tests) and lightningcss (Vite's CSS minifier): file-level copyleft
  // on their own files, used unchanged, never shipped to phones.
  ["MPL-2.0", ["@axe-core/playwright", "axe-core", "lightningcss"]],
  // caniuse-lite: browser support data read at build time. Credit in CREDITS.md.
  ["CC-BY-4.0", ["caniuse-lite"]],
  // argparse: a dependency of js-yaml in the lint and test tools.
  ["Python-2.0", ["argparse"]],
]);

function list(prodOnly) {
  const args = ["licenses", "list", "--json", ...(prodOnly ? ["--prod"] : [])];
  return JSON.parse(execFileSync("pnpm", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
}

const problems = [];
for (const [license, packages] of Object.entries(list(true))) {
  if (!PERMISSIVE.has(license)) {
    problems.push(`shipped code: ${license}: ${packages.map((p) => p.name).join(", ")}`);
  }
}
for (const [license, packages] of Object.entries(list(false))) {
  if (PERMISSIVE.has(license)) continue;
  const allowed = TOOLS_ONLY.get(license) ?? [];
  const others = packages
    .map((p) => p.name)
    .filter((name) => !allowed.some((a) => name === a || name.startsWith(`${a}-`)));
  if (others.length > 0) problems.push(`tools: ${license}: ${others.join(", ")}`);
}

if (problems.length > 0) {
  console.error("check-licenses: licenses not on the list in scripts/check-licenses.mjs:");
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log("check-licenses: every package's license is on the list.");
