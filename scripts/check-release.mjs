// Lists every item caregivers can see that has no clinician sign-off (Block 14).
//
//   pnpm content:release-check            # the list; fails while anything is on it
//   node scripts/check-release.mjs v1.0.0  # what the release gate runs on a tag
//
// A final release (a `v` tag with no dash, like v1.0.0) cannot pass while the list has anything on
// it. A pre-release tag (v1.0.0-demo) prints the list and passes, because test builds for the
// client and for families in a supervised session still show the placeholder label. A sign-off
// record that does not match the content fails every tag (releasePasses in content-approvals.mjs).
// .github/workflows/release.yml runs this on every `v*` tag. Needs `pnpm build:shared` first.
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import {
  approvalItems,
  approvalProblems,
  releaseBlockers,
  releasePasses,
} from "./content-approvals.mjs";
import { loadWordList } from "./word-list-input.mjs";

// RELEASE_CHECK_CONTENT points at another content folder; only the tests use it.
const contentDir = resolve(
  process.env.RELEASE_CHECK_CONTENT ?? resolve(import.meta.dirname, "../content"),
);
const lessonDir = resolve(contentDir, "lessons");
const { buildLessonIndex } = await import("../packages/shared/dist/lesson-files.js");
const { parseSafetyCardFile } = await import("../packages/shared/dist/index.js");

const files = Object.fromEntries(
  readdirSync(lessonDir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => [f, readFileSync(resolve(lessonDir, f), "utf8")]),
);
const index = buildLessonIndex(files);
const card = parseSafetyCardFile(readFileSync(resolve(contentDir, "safety-card.json"), "utf8"));
const wordList = await loadWordList(contentDir);
if (index.problems.length > 0 || !card.ok || !wordList.ok) {
  console.error(
    "release check: some content files do not pass the schema. Run pnpm test to see why.",
  );
  process.exit(1);
}

const tag = process.argv[2];
// A tag can go on a commit that never passed CI, so the sign-off record is checked here too: an
// approved item whose words changed after its sign-off counts as not signed off.
let recorded;
try {
  recorded = JSON.parse(readFileSync(resolve(contentDir, "approvals.json"), "utf8"));
} catch {
  console.error("release check: content/approvals.json is missing or unreadable.");
  process.exit(1);
}
const recordProblems = approvalProblems(
  approvalItems(index.lessons, card.value, wordList.value),
  recorded,
);
const blockers = releaseBlockers({
  lessons: index.lessons,
  card: card.value,
  wordList: wordList.value.signOffs,
});
if (recordProblems.length > 0) {
  console.error(
    "release check: the sign-off record does not match the content, so no tag can pass, a pre-release included:",
  );
  for (const problem of recordProblems) console.error(`  - ${problem}`);
}
if (blockers.length === 0) {
  console.log("release check: every item caregivers can see has a clinician sign-off.");
} else {
  console.log(
    `release check: ${String(blockers.length)} items caregivers can see have no clinician sign-off:`,
  );
  for (const item of blockers) console.log(`  - ${item}`);
}
if (releasePasses({ tag, blockers, recordProblems })) {
  if (blockers.length > 0) {
    console.log(`${String(tag)} is a pre-release tag, so this is a list, not a failure.`);
  }
  process.exit(0);
}
if (recordProblems.length === 0) {
  console.error(
    tag === undefined
      ? "A final release cannot be tagged until this list is empty."
      : `${tag} is a final release tag. It cannot pass until this list is empty. Use a tag with a dash (for example ${tag}-demo) for a test build.`,
  );
}
process.exit(1);
