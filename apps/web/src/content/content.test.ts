import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { parseSafetyCardFile, studyContentIndex, type Lesson } from "@tummy/shared";
import { parseLessonFile } from "@tummy/shared/lesson-files";
import { describe, expect, it } from "vitest";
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
    const corpus = [
      lesson.title,
      lesson.goal,
      lesson.body,
      ...lesson.steps.map((s) => s.text),
      lesson.transcript ?? "",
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
 * text a caregiver sees at once is checked: a guided screen's text, each remember panel and its
 * note, a sort question, and each scrolling step. The limit is 4, not 3, so a safety line (for
 * example, what to do if you feel sleepy) never has to be cut to fit a number.
 */
const MAX_SENTENCES = 4;
const MAX_QUESTIONS = 1;
const sentencesOf = (s: string) =>
  plain(s)
    .split(/(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter((x) => /[a-z]/i.test(x));

function textBlocks(lesson: Lesson): { where: string; text: string }[] {
  const blocks = lesson.steps.map((step, i) => ({
    where: `step ${String(i + 1)}`,
    text: step.text,
  }));
  (lesson.screens ?? []).forEach((screen, i) => {
    const where = `screen ${String(i + 1)} (${screen.type})`;
    if (screen.type === "remember") {
      screen.panels.forEach((p, j) =>
        blocks.push({ where: `${where} panel ${String(j + 1)}`, text: p.text }),
      );
      if (screen.note) blocks.push({ where: `${where} note`, text: screen.note });
    } else if (screen.type === "sort") {
      blocks.push({ where, text: screen.question });
    } else {
      blocks.push({ where, text: screen.text });
    }
  });
  return blocks;
}

describe("short screens", () => {
  it.each(lessonFiles)(
    `lesson %s: each block of text has at most ${String(MAX_SENTENCES)} sentences and ${String(MAX_QUESTIONS)} question`,
    (file) => {
      const result = parseLessonFile(file, readFileSync(`${contentDir}lessons/${file}`, "utf8"));
      if (!result.ok) throw new Error(result.errors.join("; "));
      const tooLong = textBlocks(result.value)
        .map(({ where, text }) => {
          const ss = sentencesOf(text);
          return {
            where,
            sentences: ss.length,
            questions: ss.filter((x) => x.endsWith("?")).length,
          };
        })
        .filter((b) => b.sentences > MAX_SENTENCES || b.questions > MAX_QUESTIONS);
      expect(tooLong).toEqual([]);
    },
  );

  it("catches a screen that is too long, or asks two questions", () => {
    const lesson = {
      steps: [{ text: "One. Two. Three. Four. Five." }, { text: "Is it? Or is it?" }],
      screens: undefined,
    } as unknown as Lesson;
    const counts = textBlocks(lesson).map((b) => sentencesOf(b.text));
    expect(counts[0]).toHaveLength(5);
    expect(counts[1]?.filter((x) => x.endsWith("?"))).toHaveLength(2);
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
      const entry = studyContentIndex.lessons[lesson.id];
      expect(entry?.version).toBe(lesson.version);
      expect(entry?.versions[String(lesson.version)]).toEqual({
        screens: lesson.screens?.length ?? 0,
        checks: lesson.checks.map((c) => c.choices.length),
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
