// Records each lesson's content version and fingerprint in content/lesson-versions.json
// (Block 10, ADR 0012). Run it after you raise a lesson's `version:`.
//
//   pnpm content:versions
//
// It refuses to record a changed lesson whose version was not raised, so the lock can never
// be "fixed" by re-running this script without bumping the version.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const dir = resolve(import.meta.dirname, "../content/lessons");
const lockPath = resolve(dir, "../lesson-versions.json");

/** The fingerprint of a lesson file, ignoring its own `version:` line. */
export function fingerprint(source) {
  const withoutVersion = source.replace(/\r\n/g, "\n").replace(/^version:.*\n/m, "");
  return createHash("sha256").update(withoutVersion).digest("hex");
}

export function versionOf(source) {
  const match = /^version:\s*(\d+)\s*$/m.exec(source);
  return match ? Number(match[1]) : null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let lock = {};
  try {
    lock = JSON.parse(readFileSync(lockPath, "utf8"));
  } catch {
    lock = {};
  }
  const next = {};
  const problems = [];
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .sort()) {
    const source = readFileSync(`${dir}/${file}`, "utf8");
    const version = versionOf(source);
    if (version === null) {
      problems.push(`${file}: has no "version:" line`);
      continue;
    }
    const hash = fingerprint(source);
    const before = lock[file];
    if (before && before.version === version && before.sha256 !== hash) {
      problems.push(`${file}: its words changed but its version is still ${version}. Raise it.`);
    }
    if (before && version < before.version) {
      problems.push(`${file}: version went down from ${before.version} to ${version}.`);
    }
    next[file] = { version, sha256: hash };
  }
  if (problems.length > 0) {
    console.error(`Not recorded:\n  - ${problems.join("\n  - ")}`);
    process.exit(1);
  }
  writeFileSync(lockPath, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`Recorded ${Object.keys(next).length} lessons in content/lesson-versions.json`);
}
