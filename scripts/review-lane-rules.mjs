// Which kind of review a change needs, from the files it touches (docs/visual-review.md).
// Kept apart from scripts/review-lane.mjs so the rules can be tested without GitHub
// (apps/web/tooling/review-lane-rules.test.ts). Types are in review-lane-rules.d.mts.
//
// Lanes, from least to most review. A change takes the highest lane of any file it touches.
//   functional: no screen can look different (server, infra, docs, tests). The CI checks decide.
//   visual:     the app can look different, but nothing a person judges by taste. Argos shows the
//               change; it is checked against the rules, not by Devin's eye.
//   taste:      words caregivers read, pictures, the logo and icons, colors and type, or a new
//               screen. Only Devin approves these.
//   devin:      the change touches the review checks themselves (this file, CI, the screen tour)
//               or deletes a test. Devin looks at it, so no builder can loosen its own checks.

export const LANES = ["functional", "visual", "taste", "devin"];

/** Files that change how changes are checked. Editing them always goes to Devin. */
const CHECK_FILES = [
  /^\.github\//,
  /^scripts\/review-lane(-rules)?\.(mjs|d\.mts)$/,
  /^scripts\/(check-|license-rules)/,
  /^apps\/web\/e2e-demo\//,
  /^apps\/web\/playwright(\.demo)?\.config\.ts$/,
  // The tour's accessibility and sideways-scroll helpers, and the security rules the tests run under.
  /^apps\/web\/e2e\/(axe|layout)\.ts$/,
  /^apps\/web\/tooling\/page-headers\.ts$/,
  // These hold the scripts CI runs (test:e2e:demo, lint, check:*), so emptying one would switch a
  // check off without anyone seeing.
  /^(apps\/web\/)?package\.json$/,
  /^\.github\/CODEOWNERS$/,
];

/** Test files. Changing one is functional; deleting one goes to Devin. */
const TEST_FILE = /(\.test\.(ts|tsx|mjs|js)$|\.spec\.ts$|^apps\/web\/e2e\/|\/test\/)/;

/** What a caregiver reads or sees and judges by taste. */
const TASTE_FILES = [
  /^content\//,
  /^apps\/web\/src\/strings\//,
  /^apps\/web\/src\/design\//,
  /^apps\/web\/src\/styles\.css$/,
  /^apps\/web\/public\/(media|icons)\//,
  /^apps\/web\/src\/components\/(BrandMark|AppName|Illustration|Drawing|scenePhotos)/,
  /^apps\/web\/index\.html$/,
  /^scripts\/render-icons\.mjs$/,
  /^packages\/shared\/src\/(content-index\.generated|safety-basics)\.ts$/,
];

/** A new screen is a taste call even though its file is ordinary code. */
const NEW_SCREEN = /^apps\/web\/src\/pages\/[^/]+\.tsx$/;

/** Anything else that can change how the app looks. */
const VISUAL_FILES = [
  /^apps\/web\/src\//,
  /^apps\/web\/public\//,
  /^apps\/web\/vite\.config\.ts$/,
  /^packages\/shared\/src\//,
  /^scripts\/(build-demo|demo-manifest)\.mjs$/,
  // A dependency update can change how a screen draws.
  /^pnpm-lock\.yaml$/,
];

const any = (patterns, path) => patterns.some((p) => p.test(path));

/**
 * The lane for one file. `status` is GitHub's word for the change: added, modified, removed,
 * renamed, copied, changed or unchanged.
 */
export function laneForFile(status, path) {
  if (any(CHECK_FILES, path)) return { lane: "devin", reason: `changes the checks (${path})` };
  if (TEST_FILE.test(path)) {
    return status === "removed"
      ? { lane: "devin", reason: `deletes a test (${path})` }
      : { lane: "functional", reason: "tests only" };
  }
  if (status === "added" && NEW_SCREEN.test(path) && !path.endsWith(".test.tsx")) {
    return { lane: "taste", reason: `new screen (${path})` };
  }
  if (any(TASTE_FILES, path)) return { lane: "taste", reason: `taste (${path})` };
  if (any(VISUAL_FILES, path)) return { lane: "visual", reason: `screen code (${path})` };
  return { lane: "functional", reason: "no screen can change" };
}

/**
 * The lane for a whole change: the highest lane of its files, with every reason for that lane.
 * `upload` says whether screenshots go to Argos: every lane but functional. An empty list is
 * functional (nothing to show).
 */
export function laneForChange(files) {
  let best = 0;
  const reasons = new Map();
  for (const { status, path } of files) {
    const { lane, reason } = laneForFile(status, path);
    const rank = LANES.indexOf(lane);
    if (!reasons.has(lane)) reasons.set(lane, []);
    reasons.get(lane).push(reason);
    if (rank > best) best = rank;
  }
  const lane = LANES[best];
  const why = [...new Set(reasons.get(lane) ?? ["no files changed"])];
  return { lane, reasons: why, upload: lane !== "functional" };
}

/** Reads GitHub's "status<TAB>path" lines, one per file. A rename lists its new path. */
export function parseFileList(text) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [status, ...rest] = line.split("\t");
      return { status, path: rest.join("\t") };
    });
}
