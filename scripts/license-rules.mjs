// The license lists for scripts/check-licenses.mjs, kept apart from it so the matching can be
// tested without running pnpm (apps/web/tooling/license-rules.test.ts). Types for that test are
// in license-rules.d.mts.
//
// Shipped code (production dependencies) may only use permissive licenses. Build and test tools
// may also use the few weak or attribution licenses listed, which apply to the tools themselves
// and put nothing into what the app ships. A new license means: check it, add it here with its
// reason, and credit the package in CREDITS.md.

export const PERMISSIVE = new Set([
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

// Package names allowed per tools-only license. Exact names only, so a different package that
// merely starts with an allowed name (say "axe-core-something") is never let in by accident.
export const TOOLS_ONLY = new Map([
  // axe-core (accessibility tests) and lightningcss (Vite's CSS minifier): file-level copyleft
  // on their own files, used unchanged, never shipped to phones.
  ["MPL-2.0", ["@axe-core/playwright", "axe-core", "lightningcss"]],
  // caniuse-lite: browser support data read at build time. Credit in CREDITS.md.
  ["CC-BY-4.0", ["caniuse-lite"]],
  // argparse: a dependency of js-yaml in the lint and test tools.
  ["Python-2.0", ["argparse"]],
]);

// lightningcss ships its compiled code as one package per platform, named
// lightningcss-<os>-<cpu>[-<libc or abi>] (for example lightningcss-linux-x64-gnu). They are the
// same MPL-2.0 tool as lightningcss, so they are matched by this exact shape and nothing looser.
const LIGHTNINGCSS_PLATFORM =
  /^lightningcss-(linux|darwin|win32|freebsd|android)-[a-z0-9]+(-[a-z0-9]+)?$/;

/** True if a build or test tool may use this license. */
export function isAllowedTool(license, name) {
  const allowed = TOOLS_ONLY.get(license) ?? [];
  if (allowed.includes(name)) return true;
  return license === "MPL-2.0" && LIGHTNINGCSS_PLATFORM.test(name);
}
