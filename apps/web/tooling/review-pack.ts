// Writes the clinical review pack (Block 14): review-pack/teletummy-content-review.html.
//
//   pnpm content:review-pack
//
// Open the file in a browser and print it, or save it as a PDF, for the clinician. It holds no
// personal data, only the app's own content. The folder is ignored by git: make a fresh pack
// whenever content changes, so the clinician never signs an old copy.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseSafetyCardFile, parseWordListSignOffsFile } from "@tummy/shared";
import { buildLessonIndex } from "@tummy/shared/lesson-files";
import { reviewPackHtml } from "../src/content/review-pack";
import { en } from "../src/strings/en";

const root = resolve(import.meta.dirname, "../../..");
const lessonDir = resolve(root, "content/lessons");
const files = Object.fromEntries(
  readdirSync(lessonDir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => [`/lessons/${f}`, readFileSync(resolve(lessonDir, f), "utf8")]),
);
const index = buildLessonIndex(files);
if (index.problems.length > 0) {
  console.error(
    "review-pack: some lesson files have problems. Fix them first (pnpm test names them):",
  );
  for (const p of index.problems) console.error(`  ${p.file}: ${p.errors.join("; ")}`);
  process.exit(1);
}
const card = parseSafetyCardFile(readFileSync(resolve(root, "content/safety-card.json"), "utf8"));
if (!card.ok) {
  console.error(`review-pack: content/safety-card.json: ${card.errors.join("; ")}`);
  process.exit(1);
}
const wordList = parseWordListSignOffsFile(
  readFileSync(resolve(root, "content/word-list-signoffs.json"), "utf8"),
);
if (!wordList.ok) {
  console.error(`review-pack: content/word-list-signoffs.json: ${wordList.errors.join("; ")}`);
  process.exit(1);
}
const outDir = resolve(root, "review-pack");
mkdirSync(outDir, { recursive: true });
const out = resolve(outDir, "teletummy-content-review.html");
writeFileSync(
  out,
  reviewPackHtml({
    lessons: index.lessons,
    card: card.value,
    strings: en,
    wordList: wordList.value,
  }),
);
console.log(
  `review-pack: wrote ${out} (${String(index.lessons.length)} lessons). Open it and print.`,
);
