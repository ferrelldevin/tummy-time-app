import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { parseSafetyCardFile, studyContentIndex, type Lesson } from "@tummy/shared";
import { parseLessonFile } from "@tummy/shared/lesson-files";
import { describe, expect, it } from "vitest";
import { en } from "../strings/en";
import { gradeLevel } from "../strings/readability";
import { lessonIndex } from "./lessons";
import { safetyCard } from "./safety-card";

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
