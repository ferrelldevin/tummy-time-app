// Fails if any installed package has a license outside the lists (polish block, Dec 2026).
// The lists and the matching are in scripts/license-rules.mjs.
import { execFileSync } from "node:child_process";
import { isAllowedTool, PERMISSIVE } from "./license-rules.mjs";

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
  const others = packages.map((p) => p.name).filter((name) => !isAllowedTool(license, name));
  if (others.length > 0) problems.push(`tools: ${license}: ${others.join(", ")}`);
}

if (problems.length > 0) {
  console.error("check-licenses: licenses not on the list in scripts/license-rules.mjs:");
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log("check-licenses: every package's license is on the list.");
