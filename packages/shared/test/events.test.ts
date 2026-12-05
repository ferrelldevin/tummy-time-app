import { describe, expect, it } from "vitest";
import { parseLessonFile } from "../src/lesson-files.js";
import {
  isKnownStudyEvent,
  laterStudyEvents,
  studyEventSchemas,
  studyEventWireSchema,
  studyEventsBatchSchema,
  type StudyContentIndex,
  type StudyEventBody,
  type StudyEventType,
} from "../src/index.js";

/** One valid example of every event. A new event type without an example fails the test below. */
const samples: { [K in StudyEventType]: Extract<StudyEventBody, { type: K }> } = {
  visit_start: { type: "visit_start", appVersion: "0.1.0" },
  visit_end: { type: "visit_end", lessonId: "why-tummy-time", screen: 2 },
  screen_view: { type: "screen_view", lessonId: "why-tummy-time", contentVersion: 1, screen: 1 },
  lesson_start: { type: "lesson_start", lessonId: "why-tummy-time", contentVersion: 1 },
  lesson_finish: { type: "lesson_finish", lessonId: "why-tummy-time", contentVersion: 1 },
  check_answer: {
    type: "check_answer",
    lessonId: "why-tummy-time",
    contentVersion: 1,
    itemId: "picture-2",
    choice: "safe-sleep",
  },
  activity_offered: { type: "activity_offered", lessonId: "why-tummy-time", contentVersion: 1 },
  activity_choice: {
    type: "activity_choice",
    lessonId: "why-tummy-time",
    contentVersion: 1,
    choice: "later",
  },
  activity_how: {
    type: "activity_how",
    lessonId: "why-tummy-time",
    contentVersion: 1,
    how: "okay",
  },
  checkin_result: { type: "checkin_result", lessonId: "why-tummy-time", result: "closed" },
  log_session: { type: "log_session", durationSeconds: 120 },
  pathway_chosen: { type: "pathway_chosen", pathways: ["core", "tubes"] },
  media_action: {
    type: "media_action",
    lessonId: "why-tummy-time",
    contentVersion: 1,
    action: "transcript",
  },
};

const wireFields = {
  id: "0b6e3f2a-5c1d-4e7f-8a9b-0c1d2e3f4a5b",
  participantId: "1c7f4a3b-6d2e-4f80-9bac-1d2e3f4a5b6c",
  phoneTime: "2026-12-04T15:00:00.000Z",
};

/** Words a caregiver might type: a name, a health detail, a date. None may ever be recorded. */
const freeText = ["Baby Emma", "born 3/2/2026", "she has reflux", "call me at 555-0100"];

describe("study events", () => {
  it("has an example for every event type", () => {
    expect(Object.keys(samples).sort()).toEqual(Object.keys(studyEventSchemas).sort());
  });

  it.each(Object.keys(studyEventSchemas) as StudyEventType[])("%s accepts its example", (type) => {
    expect(studyEventSchemas[type].safeParse(samples[type]).success).toBe(true);
    expect(studyEventWireSchema.safeParse({ ...samples[type], ...wireFields }).success).toBe(true);
  });

  it.each(Object.keys(studyEventSchemas) as StudyEventType[])(
    "%s takes no free text in any field",
    (type) => {
      const sample: Record<string, unknown> = samples[type];
      for (const [field, value] of Object.entries(sample)) {
        if (field === "type") continue;
        const values = Array.isArray(value) ? value : [value];
        if (!values.some((v) => typeof v === "string")) continue;
        for (const words of freeText) {
          const changed = { ...sample, [field]: Array.isArray(value) ? [words] : words };
          expect(
            studyEventSchemas[type].safeParse(changed).success,
            `${type}.${field} took "${words}"`,
          ).toBe(false);
        }
      }
    },
  );

  it("refuses a field that is not in the list", () => {
    const withNote = { ...samples.activity_how, note: "fine" };
    expect(studyEventSchemas.activity_how.safeParse(withNote).success).toBe(false);
    expect(studyEventWireSchema.safeParse({ ...withNote, ...wireFields }).success).toBe(false);
  });

  it("refuses a wire event with a bad ID, participant or time", () => {
    const base = { ...samples.log_session, ...wireFields };
    expect(studyEventWireSchema.safeParse({ ...base, id: "not-a-uuid" }).success).toBe(false);
    expect(
      studyEventWireSchema.safeParse({ ...base, participantId: base.id.toUpperCase() }).success,
    ).toBe(false);
    expect(studyEventWireSchema.safeParse({ ...base, phoneTime: "yesterday" }).success).toBe(false);
  });

  it("takes batches of 1 to 25", () => {
    const one = { ...samples.visit_start, ...wireFields };
    expect(studyEventsBatchSchema.safeParse({ events: [] }).success).toBe(false);
    expect(studyEventsBatchSchema.safeParse({ events: [one] }).success).toBe(true);
    expect(studyEventsBatchSchema.safeParse({ events: Array(26).fill(one) }).success).toBe(false);
  });

  it("lists no event both as built and as later", () => {
    for (const name of Object.keys(laterStudyEvents)) {
      expect(Object.keys(studyEventSchemas)).not.toContain(name);
    }
  });
});

describe("lesson content version", () => {
  const file = (settings: string) =>
    `---\nid: sample\ntitle: Sample\ngoal: A sample goal.\nstatus: placeholder\n${settings}---\n\nText.\n`;

  it("is required", () => {
    expect(parseLessonFile("sample.md", file("")).ok).toBe(false);
  });

  it("is a whole number from 1", () => {
    expect(parseLessonFile("sample.md", file("version: 0\n")).ok).toBe(false);
    expect(parseLessonFile("sample.md", file("version: 1.5\n")).ok).toBe(false);
    expect(parseLessonFile("sample.md", file("version: 2\n")).ok).toBe(true);
  });
});

describe("events checked against the lessons (open item A)", () => {
  const index: StudyContentIndex = {
    lessons: {
      "why-tummy-time": {
        version: 2,
        versions: {
          // Version 1 had three checks; version 2 has two.
          "1": { screens: 0, checks: [3, 2, 2], pictures: 0, groups: 0 },
          "2": { screens: 0, checks: [3, 2], pictures: 0, groups: 0 },
        },
      },
      "what-counts": {
        version: 1,
        versions: { "1": { screens: 6, checks: [], pictures: 5, groups: 3 } },
      },
    },
  };
  const ok = (e: StudyEventBody) => isKnownStudyEvent(e, index);

  it("accepts real lessons, versions, screens, checks, pictures and choices", () => {
    expect(ok({ type: "lesson_start", lessonId: "why-tummy-time", contentVersion: 1 })).toBe(true);
    expect(ok({ type: "lesson_start", lessonId: "why-tummy-time", contentVersion: 2 })).toBe(true);
    expect(ok({ type: "screen_view", lessonId: "what-counts", contentVersion: 1, screen: 6 })).toBe(
      true,
    );
    const answer = (itemId: string, choice: string, lessonId = "why-tummy-time") =>
      ok({ type: "check_answer", lessonId, contentVersion: 1, itemId, choice });
    expect(answer("check-1", "choice-3")).toBe(true);
    expect(answer("check-2", "choice-2")).toBe(true);
    expect(answer("picture-5", "choice-3", "what-counts")).toBe(true);
    expect(ok({ type: "pathway_chosen", pathways: ["core", "born-early"] })).toBe(true);
    expect(ok({ type: "visit_end" })).toBe(true);
    // An answer from an older version a phone still holds is checked against that version.
    expect(answer("check-3", "choice-2")).toBe(true);
  });

  it("refuses a version the lesson never had", () => {
    expect(ok({ type: "lesson_start", lessonId: "why-tummy-time", contentVersion: 3 })).toBe(false);
  });

  it("app versions are three numbers and nothing else", () => {
    const v = (appVersion: string) =>
      studyEventSchemas.visit_start.safeParse({ type: "visit_start", appVersion }).success;
    expect(v("0.1.0")).toBe(true);
    expect(v("0.1.0+deadbeef")).toBe(false);
    expect(v("0.1.0+bebe123")).toBe(false);
  });

  it("refuses anything the lesson files do not have, so no slug can carry a typed word", () => {
    expect(ok({ type: "lesson_start", lessonId: "emma", contentVersion: 1 })).toBe(false);
    expect(ok({ type: "lesson_start", lessonId: "why-tummy-time", contentVersion: 3 })).toBe(false);
    expect(ok({ type: "screen_view", lessonId: "what-counts", contentVersion: 1, screen: 7 })).toBe(
      false,
    );
    const answer = (itemId: string, choice: string, lessonId = "why-tummy-time") =>
      ok({ type: "check_answer", lessonId, contentVersion: 1, itemId, choice });
    expect(
      ok({
        type: "check_answer",
        lessonId: "why-tummy-time",
        contentVersion: 2,
        itemId: "check-3",
        choice: "choice-1",
      }),
    ).toBe(false);
    expect(answer("check-2", "choice-3")).toBe(false);
    expect(answer("check-1", "emma")).toBe(false);
    expect(answer("emma", "choice-1")).toBe(false);
    expect(answer("picture-1", "choice-1")).toBe(false);
    expect(answer("picture-6", "choice-1", "what-counts")).toBe(false);
    expect(answer("picture-1", "choice-4", "what-counts")).toBe(false);
    expect(answer("check-01", "choice-1")).toBe(false);
    expect(ok({ type: "pathway_chosen", pathways: ["core", "emma"] })).toBe(false);
    expect(ok({ type: "checkin_result", lessonId: "emma", result: "yes" })).toBe(false);
    expect(ok({ type: "visit_end", screen: 2 })).toBe(false);
  });
});
