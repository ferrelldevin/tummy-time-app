// Prints which review lane a change needs (docs/visual-review.md), from GitHub's list of the
// files it touches: one "status<TAB>path" line per file, in the file named as the argument.
// In GitHub Actions it also writes `lane` and `upload` to the step outputs and a short table to
// the job summary, so every run keeps a record of why it went where it went.
// Run: node scripts/review-lane.mjs changed-files.tsv
import { appendFileSync, readFileSync } from "node:fs";
import { laneForChange, parseFileList } from "./review-lane-rules.mjs";

const listFile = process.argv[2];
if (!listFile) {
  console.error("usage: node scripts/review-lane.mjs <changed-files.tsv>");
  process.exit(2);
}

const files = parseFileList(readFileSync(listFile, "utf8"));
const result = laneForChange(files);
console.log(JSON.stringify({ files: files.length, ...result }, null, 2));

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `lane=${result.lane}\nupload=${String(result.upload)}\n`,
  );
}
if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = [
    "### Review lane",
    "",
    `| Lane | Files | Screenshots to Argos |`,
    `| --- | --- | --- |`,
    `| **${result.lane}** | ${String(files.length)} | ${result.upload ? "yes" : "no"} |`,
    "",
    "Why:",
    ...result.reasons.slice(0, 20).map((r) => `- ${r.replaceAll("|", "\\|")}`),
    "",
  ];
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`);
}
