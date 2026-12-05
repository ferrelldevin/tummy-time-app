import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { parseSafetyCardFile, studyContentIndex } from "@tummy/shared";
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
