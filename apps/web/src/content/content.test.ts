import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import {
  parseSafetyCardFile,
  parseWordListSignOffsFile,
  studyContentIndex,
  type Lesson,
} from "@tummy/shared";
import { parseLessonFile } from "@tummy/shared/lesson-files";
import { describe, expect, it } from "vitest";
import { approvalItems, approvalProblems } from "../../../../scripts/content-approvals.mjs";
import { en } from "../strings/en";
import { gradeLevel } from "../strings/readability";
import { lessonIndex } from "./lessons";
import { safetyCard } from "./safety-card";
import { wordListWords } from "./word-list-items";

// Reading level of the content files, and proof the app's glob finds every lesson file.
const contentDir = `${resolve(import.meta.dirname, "../../../../content")}/`;
const lessonFiles = readdirSync(`${contentDir}lessons`).filter((f) => f.endsWith(".md"));

/** Takes the Markdown marks out so the scorer sees only words. */
const plain = (s: string) =>
  s
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#*_`>]/g, "")
    .replace(/^\s*(?:[-+]|\d+\.)\s+/gm, "");
const sentence = (s: string) => {
  const t = plain(s).trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
};

describe("content reading level", () => {
  it.each(lessonFiles)("lesson %s scores at 8th grade or lower", (file) => {
    const result = parseLessonFile(file, readFileSync(`${contentDir}lessons/${file}`, "utf8"));
    if (!result.ok) {
      throw new Error(result.errors.join("; "));
    }
    const lesson = result.value;
    // Screens count too (ADR 0017): a scrolling lesson's body and steps moved onto them.
    const corpus = [
      lesson.title,
      lesson.goal,
      lesson.body,
      ...lesson.steps.map((s) => s.text),
      lesson.transcript ?? "",
      ...textBlocks({ ...lesson, body: "", steps: [], checks: [] }).map((b) => b.text),
    ]
      .filter(Boolean)
      .map(sentence)
      .join(" ");
    expect(gradeLevel(corpus)).toBeLessThanOrEqual(8);
  });

  it("the safety card scores at 8th grade or lower", () => {
    const result = parseSafetyCardFile(readFileSync(`${contentDir}safety-card.json`, "utf8"));
    if (!result.ok) {
      throw new Error(result.errors.join("; "));
    }
    const corpus = [result.value.emergencyLine, ...result.value.callToday].map(sentence).join(" ");
    expect(gradeLevel(corpus)).toBeLessThanOrEqual(8);
  });
});

/**
 * "About three sentences and one question per screen" (client, first weekly call). Each block of
 * text a caregiver reads at once is checked: every guided screen's text, the care-team gap on a
 * try screen, each remember panel and its note, a sort question and each picture's explanation,
 * each quick-check question and explanation, each scrolling step, and each paragraph of a
 * scrolling lesson's body. Not checked: headings and titles (one phrase each) and a video's
 * transcript (it follows the video, not a screen). The limit is 4, not 3, so a safety line (for
 * example, what to do if you feel sleepy) never has to be cut to fit a number.
 */
const MAX_SENTENCES = 4;
const MAX_QUESTIONS = 1;

/** Sentences in a block: list items and lines count on their own; "e.g." and "i.e." do not end one. */
function sentencesOf(s: string): string[] {
  return plain(s)
    .replace(/\b(e\.g|i\.e|etc|vs)\./gi, "$1")
    .split(/\n+|(?<=[.!?]["\u201d']?)\s+/)
    .map((x) => x.trim())
    .filter((x) => /[a-z]/i.test(x));
}
const isQuestion = (sentence: string) => /\?["\u201d']?$/.test(sentence);

function textBlocks(lesson: Lesson): { where: string; text: string }[] {
  const blocks: { where: string; text: string }[] = [];
  lesson.body
    .split(/\n\s*\n/)
    .forEach((para, i) => blocks.push({ where: `body paragraph ${String(i + 1)}`, text: para }));
  lesson.steps.forEach((step, i) =>
    blocks.push({ where: `step ${String(i + 1)}`, text: step.text }),
  );
  lesson.checks.forEach((check, i) => {
    blocks.push({ where: `check ${String(i + 1)} question`, text: check.question });
    blocks.push({ where: `check ${String(i + 1)} explain`, text: check.explain });
  });
  (lesson.screens ?? []).forEach((screen, i) => {
    const where = `screen ${String(i + 1)} (${screen.type})`;
    switch (screen.type) {
      case "remember":
        screen.panels.forEach((p, j) =>
          blocks.push({ where: `${where} panel ${String(j + 1)}`, text: p.text }),
        );
        if (screen.note) blocks.push({ where: `${where} note`, text: screen.note });
        break;
      case "sort":
        blocks.push({ where, text: screen.question });
        screen.items.forEach((item, j) =>
          blocks.push({ where: `${where} picture ${String(j + 1)}`, text: item.explain }),
        );
        break;
      case "try":
        blocks.push({ where, text: screen.text });
        if (screen.careTeam) blocks.push({ where: `${where} care team`, text: screen.careTeam });
        break;
      case "steps":
        screen.steps.forEach((step, j) =>
          blocks.push({ where: `${where} step ${String(j + 1)}`, text: step.text }),
        );
        break;
      case "check":
        blocks.push({ where: `${where} question`, text: screen.question });
        blocks.push({ where: `${where} explain`, text: screen.explain });
        break;
      default:
        blocks.push({ where, text: screen.text ?? "" });
    }
  });
  return blocks.filter((b) => b.text.trim() !== "");
}

/**
 * Everything a caregiver reads on one guided screen at once (ADR 0017): all its blocks together.
 * An intro with no text shows the lesson's goal. A picture sort shows one picture's explanation
 * at a time, so it counts its question and its longest explanation. Not counted, as above:
 * headings, button words, and a planned video's note (it goes when the video comes).
 */
function screenSentences(
  lesson: Lesson,
): { where: string; sentences: number; questions: number }[] {
  return (lesson.screens ?? []).map((screen, i) => {
    const one = { ...lesson, body: "", steps: [], checks: [], screens: [screen] };
    let texts = textBlocks(one).map((b) => b.text);
    if (screen.type === "intro" && !screen.text) texts = [lesson.goal];
    if (screen.type === "sort") {
      const longest = Math.max(...screen.items.map((item) => sentencesOf(item.explain).length));
      texts = [screen.question, ...Array<string>(longest).fill("One.")];
    }
    const sentences = texts.flatMap(sentencesOf);
    return {
      where: `screen ${String(i + 1)} (${screen.type})`,
      sentences: sentences.length,
      questions: sentences.filter(isQuestion).length,
    };
  });
}

/** Blocks over the limit, with their counts. Empty means the lesson passes. */
function tooLong(lesson: Lesson) {
  return textBlocks(lesson)
    .map(({ where, text }) => {
      const sentences = sentencesOf(text);
      return { where, sentences: sentences.length, questions: sentences.filter(isQuestion).length };
    })
    .filter((b) => b.sentences > MAX_SENTENCES || b.questions > MAX_QUESTIONS);
}

describe("short screens", () => {
  it.each(lessonFiles)(
    `lesson %s: each block of text has at most ${String(MAX_SENTENCES)} sentences and ${String(MAX_QUESTIONS)} question`,
    (file) => {
      const result = parseLessonFile(file, readFileSync(`${contentDir}lessons/${file}`, "utf8"));
      if (!result.ok) throw new Error(result.errors.join("; "));
      expect(tooLong(result.value)).toEqual([]);
    },
  );

  it("catches long and two-question blocks in every kind of place, and reads quotes, lists and e.g. right", () => {
    const base = parseLessonFile(
      "what-counts-as-tummy-time.md",
      readFileSync(`${contentDir}lessons/what-counts-as-tummy-time.md`, "utf8"),
    );
    if (!base.ok) throw new Error(base.errors.join("; "));
    const five = "One. Two. Three. Four. Five.";
    const screens = base.value.screens ?? [];
    const lesson: Lesson = {
      ...base.value,
      body: `Fine.\n\n${five}`,
      steps: [{ text: 'Is it "Baby crying?" Or is it "calm?"' }],
      screens: screens.map((s) =>
        s.type === "try"
          ? { ...s, careTeam: five }
          : s.type === "finish"
            ? { ...s, text: "- one\n- two\n- three\n- four\n- five" }
            : s,
      ),
    };
    expect(tooLong(lesson).map((b) => b.where)).toEqual([
      "body paragraph 2",
      "step 1",
      expect.stringMatching(/\(try\) care team$/),
      expect.stringMatching(/\(finish\)$/),
    ]);
    // Abbreviations and decimals do not end a sentence.
    expect(sentencesOf("Use a mat, e.g. a blanket. Try 1.5 minutes.")).toHaveLength(2);
    // The real lesson is under the limit, so the test above caught only what was planted.
    expect(tooLong(base.value)).toEqual([]);
  });
});

/**
 * The demo path (walkthrough chapter 13), and the written lessons that open right after it, go one
 * screen at a time, about three sentences and at
 * most one question a screen (client's call notes, ADR 0017). The limit is 4, as above, so a
 * safety line never has to be cut. A screen listed in UNSPLIT holds more and could not be split
 * without rewording the client-facing words; each says why, and the test fails if it changes, so
 * the list cannot quietly grow or go stale.
 */
const SHORT_SCREEN_LESSONS = [
  "what-counts-as-tummy-time",
  "why-tummy-time",
  "when-to-begin",
  "safe-setup",
  "when-and-how-long",
  "fit-it-into-your-day",
  "different-starting-points",
  "corrected-age",
  // Written lessons that open after the demo path (ADR 0017's path rule), held to the same limit.
  "positions-to-try",
  "when-baby-cries",
  "tubes-and-oxygen",
  // 4d waits for nothing in the client's map, so it is open from the start: same limit.
  "feeling-confident",
  // 5b waits for 5a, which is not written yet, so it opens after the written lesson 3b (ADR 0017's
  // path rule): same limit.
  "small-wins",
];
const MAX_SENTENCES_PER_SCREEN = 4;
const UNSPLIT: Record<string, { where: string; sentences: number; why: string }[]> = {
  "what-counts-as-tummy-time": [
    {
      where: "screen 5 (try)",
      sentences: 5,
      // One activity per lesson (ADR 0011): the steps of the activity, its safety line and the
      // care-team gap must stay on the screen with "I did it".
      why: "the activity's four steps, ending with its safety line, plus the care-team gap",
    },
  ],
};

describe("one screen at a time on the demo path and the lessons after it", () => {
  it.each(SHORT_SCREEN_LESSONS)("%s is a guided lesson, shown one screen at a time", (id) => {
    const lesson = lessonIndex.lessons.find((l) => l.id === id);
    expect(lesson?.screens, `${id} has screens`).toBeDefined();
  });

  it.each(SHORT_SCREEN_LESSONS)(
    `%s: each screen has at most ${String(MAX_SENTENCES_PER_SCREEN)} sentences and 1 question`,
    (id) => {
      const lesson = lessonIndex.lessons.find((l) => l.id === id);
      if (!lesson) throw new Error(`no lesson ${id}`);
      const over = screenSentences(lesson)
        .filter((s) => s.sentences > MAX_SENTENCES_PER_SCREEN || s.questions > MAX_QUESTIONS)
        .map(({ where, sentences }) => ({ where, sentences }));
      expect(over).toEqual(
        (UNSPLIT[id] ?? []).map(({ where, sentences }) => ({ where, sentences })),
      );
    },
  );

  it("counts a whole screen, not just one block, and a sort one picture at a time", () => {
    const base = lessonIndex.lessons.find((l) => l.id === "what-counts-as-tummy-time");
    if (!base?.screens) throw new Error("no lesson");
    const lesson: Lesson = {
      ...base,
      screens: [
        { type: "intro" },
        {
          type: "remember",
          panels: [
            { heading: "A", text: "One. Two." },
            { heading: "B", text: "Three." },
          ],
          note: "Four. Five?",
        },
        {
          type: "check",
          question: "Is it? Or not?",
          choices: [
            { text: "Yes", right: true },
            { text: "No", right: false },
          ],
          explain: "Yes.",
        },
        { type: "finish" },
      ],
    };
    expect(screenSentences(lesson)).toEqual([
      { where: "screen 1 (intro)", sentences: sentencesOf(base.goal).length, questions: 0 },
      { where: "screen 2 (remember)", sentences: 5, questions: 1 },
      { where: "screen 3 (check)", sentences: 3, questions: 2 },
      { where: "screen 4 (finish)", sentences: 0, questions: 0 },
    ]);
  });
});

describe("lesson photos (ADR 0017)", () => {
  it("every photo a lesson names has its description in the word list", () => {
    const missing = lessonIndex.lessons.flatMap((lesson) =>
      (lesson.screens ?? [])
        .flatMap((s) =>
          s.type === "remember" ? s.panels.map((p) => p.photo) : "photo" in s ? [s.photo] : [],
        )
        .filter((p) => p !== undefined && !(p.alt in en.photoAlt))
        .map((p) => `${lesson.id}: ${p?.alt ?? ""}`),
    );
    expect(missing).toEqual([]);
  });

  it("every photo a lesson names is a file in public/, so it never falls back by accident", () => {
    const publicDir = resolve(import.meta.dirname, "../../public");
    const absent = lessonIndex.lessons.flatMap((lesson) =>
      (lesson.screens ?? [])
        .flatMap((s) =>
          s.type === "remember" ? s.panels.map((p) => p.photo) : "photo" in s ? [s.photo] : [],
        )
        .filter((p) => p !== undefined && !existsSync(`${publicDir}${p.src}`))
        .map((p) => `${lesson.id}: ${p?.src ?? ""}`),
    );
    expect(absent).toEqual([]);
  });
});

describe("the app finds content by itself", () => {
  it("lists every lesson file in content/lessons, found by the glob in content/index.ts", () => {
    expect(lessonIndex.problems).toEqual([]);
    expect(lessonIndex.lessons.map((l) => `${l.id}.md`).sort()).toEqual([...lessonFiles].sort());
  });

  it("loads the safety card", () => {
    expect(safetyCard.ok).toBe(true);
  });
});

// Content versions (Block 10, ADR 0012): research events say which version of a lesson a
// caregiver saw, so a lesson whose words change must get a new version.
describe("content versions", () => {
  const lock = JSON.parse(readFileSync(`${contentDir}lesson-versions.json`, "utf8")) as Record<
    string,
    { version: number; sha256: string }
  >;
  const fingerprint = (source: string) =>
    createHash("sha256")
      .update(source.replace(/\r\n/g, "\n").replace(/^version:.*\n/m, ""))
      .digest("hex");

  it("records every lesson file, and no file that is gone", () => {
    expect(Object.keys(lock).sort()).toEqual([...lessonFiles].sort());
  });

  it.each(lessonFiles)("%s has the version and fingerprint recorded for it", (file) => {
    const source = readFileSync(`${contentDir}lessons/${file}`, "utf8");
    const version = Number(/^version:\s*(\d+)\s*$/m.exec(source)?.[1]);
    const recorded = lock[file];
    expect(
      recorded,
      `${file} is not in lesson-versions.json: run pnpm content:versions`,
    ).toBeDefined();
    if (!recorded) return;
    if (fingerprint(source) !== recorded.sha256) {
      throw new Error(
        version === recorded.version
          ? `${file} changed but its version is still ${String(version)}. Raise "version:" by one, then run pnpm content:versions.`
          : `${file} has a new version. Run pnpm content:versions to record it.`,
      );
    }
    expect(version).toBe(recorded.version);
  });
});

// The clinician's sign-offs (Block 14): content/approvals.json records every sign-off date of
// each item with what it covered, so words changed after a sign-off fail here until the item is
// set back to placeholder or signed off again (scripts/content-approvals.mjs).
describe("clinician sign-offs", () => {
  const recorded = JSON.parse(readFileSync(`${contentDir}approvals.json`, "utf8")) as Record<
    string,
    Record<string, string>
  >;
  if (!safetyCard.ok) throw new Error("the safety card does not load");
  const signOffs = parseWordListSignOffsFile(
    readFileSync(`${contentDir}word-list-signoffs.json`, "utf8"),
  );
  if (!signOffs.ok) throw new Error(signOffs.errors.join("; "));
  // The same input the scripts build (scripts/word-list-input.mjs), from the same word list.
  const items = approvalItems(lessonIndex.lessons, safetyCard.value, {
    signOffs: signOffs.value,
    words: wordListWords(en),
    photoAlt: en.photoAlt,
  });

  it("covers every lesson file, the safety card and both word-list groups", () => {
    expect(items.map((i) => i.key)).toEqual([
      ...[...lessonFiles].sort().map((f) => `lessons/${f}`),
      "safety-card.json",
      "word-list/baby-crying",
      "word-list/every-lesson",
    ]);
  });

  it("records every approved item's sign-off, for the words it has now", () => {
    expect(approvalProblems(items, recorded)).toEqual([]);
  });
});

// The index the API checks research events against (Block 10, open item A) must match the
// lessons exactly, or a real answer would be refused or a made-up one let through.
describe("content index for research events", () => {
  it.each(lessonIndex.lessons.map((l) => [l.id, l] as const))(
    "%s: its current version is in the index as it is now (run pnpm content:versions)",
    (_id, lesson) => {
      const sorts = (lesson.screens ?? []).filter((s) => s.type === "sort");
      // Check screens (ADR 0017) are numbered check-1, check-2 ... in screen order.
      const checkScreens = (lesson.screens ?? []).filter((s) => s.type === "check");
      const entry = studyContentIndex.lessons[lesson.id];
      expect(entry?.version).toBe(lesson.version);
      expect(entry?.versions[String(lesson.version)]).toEqual({
        screens: lesson.screens?.length ?? 0,
        checks: [...lesson.checks, ...checkScreens].map((c) => c.choices.length),
        pictures: Math.max(0, ...sorts.map((s) => s.items.length)),
        groups: Math.max(0, ...sorts.map((s) => s.groups.length)),
      });
    },
  );

  it("keeps every earlier version, so events a phone still holds are not refused", () => {
    for (const [id, entry] of Object.entries(studyContentIndex.lessons)) {
      for (let v = 1; v <= entry.version; v += 1) {
        expect(entry.versions[String(v)], `${id} version ${String(v)}`).toBeDefined();
      }
    }
  });
});
