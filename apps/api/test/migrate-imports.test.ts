import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// CI runs `pnpm db:migrate` before `pnpm build:shared`, so at that moment @tummy/shared has no
// dist/ folder. If anything the migration loads imports @tummy/shared, the migration stops with a
// missing-module error before a single test runs. That happened once: src/env.ts imported
// src/http/security.ts, which imports @tummy/shared. These tests read the source files' import
// lines and follow them, so they catch it without needing shared's dist/ to be missing.

const SRC = resolve(import.meta.dirname, "../src");
const IMPORT = /^\s*(?:import|export)\s[^;]*?from\s+"([^"]+)"/gm;

/** The modules a file names in its import and export-from lines (type-only ones included). */
function specifiers(file: string): string[] {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- a file of this repo's own src/, reached from a path fixed in this file; no outside input reaches it.
  return [...readFileSync(file, "utf8").matchAll(IMPORT)].map((m) => m[1] ?? "");
}

/** Every package (not a file of ours) reached from `entry` through our own relative imports. */
function packagesReached(entry: string): Map<string, string> {
  const reached = new Map<string, string>();
  const seen = new Set<string>();
  const todo = [entry];
  for (let file = todo.pop(); file !== undefined; file = todo.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    for (const spec of specifiers(file)) {
      if (spec.startsWith(".")) {
        const next = resolve(dirname(file), spec.replace(/\.js$/, ".ts"));
        // eslint-disable-next-line security/detect-non-literal-fs-filename -- a relative import of a file in this repo's own src/; no outside input reaches it.
        if (existsSync(next)) todo.push(next);
      } else if (!reached.has(spec)) {
        reached.set(spec, file);
      }
    }
  }
  return reached;
}

describe("what pnpm db:migrate loads", () => {
  it("src/env.ts imports zod and nothing else", () => {
    expect(specifiers(resolve(SRC, "env.ts"))).toEqual(["zod"]);
  });

  it("src/cli/migrate.ts never reaches @tummy/shared, which is not built yet when CI runs it", () => {
    const reached = packagesReached(resolve(SRC, "cli/migrate.ts"));
    // The walk must really follow the files: env.ts is reached through db/config.ts.
    expect(reached.get("zod")).toBeDefined();
    const ours = [...reached].filter(([spec]) => spec.startsWith("@tummy/"));
    expect(ours).toEqual([]);
  });
});
