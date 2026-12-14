import { parseSafetyCardFile, type Lesson, type SafetyCard } from "@tummy/shared";
import { parseLessonFile } from "@tummy/shared/lesson-files";
import { describe, expect, it } from "vitest";
// The rules behind the clinician's sign-offs and the release gate (Block 14), in
// scripts/content-approvals.mjs. Tested here because this is the nearest vitest project that
// picks up tooling tests. The real content files are checked in src/content/content.test.ts.
import {
  approvalItems,
  approvalProblems,
  contentWords,
  isFinalTag,
  nextApprovals,
  releaseBlockers,
  releasePasses,
  type ApprovalRecord,
} from "../../../scripts/content-approvals.mjs";

// A made-up lesson, read by the app's own parser, as the scripts read it.
function lesson({
  status = "approved",
  on = "2027-01-05",
  words = "Some words.",
  version = 3,
  extra = "",
}: { status?: string; on?: string; words?: string; version?: number; extra?: string } = {}) {
  const signOff = status === "approved" ? `approvedBy: Sample Clinician\napprovedOn: ${on}\n` : "";
  const result = parseLessonFile(
    "sample.md",
    `---\nid: sample\nversion: ${String(version)}\ntitle: A Sample Lesson\ngoal: Know a sample thing.\nstatus: ${status}\n${signOff}${extra}---\n${words}\n`,
  );
  if (!result.ok) throw new Error(result.errors.join("; "));
  return result.value;
}

function card({ status = "placeholder", on = "2027-01-05", items = ["Item one."] } = {}) {
  const signOff = status === "approved" ? { approvedBy: "Sample Clinician", approvedOn: on } : {};
  const result = parseSafetyCardFile(
    JSON.stringify({
      emergencyLine: "Trouble breathing or turning blue: call 911.",
      callToday: items,
      status,
      ...signOff,
    }),
  );
  if (!result.ok) throw new Error(result.errors.join("; "));
  return result.value;
}

/** The lesson's item, from a set holding only that lesson and a placeholder card. */
function item(l: Lesson) {
  const [first] = approvalItems([l], card());
  if (!first) throw new Error("no item for the sample lesson");
  return first;
}

/** The record after recording these sign-offs, one after another, from nothing. */
function recordAll(...lessons: Lesson[]): ApprovalRecord {
  return lessons.reduce<ApprovalRecord>((record, l) => {
    const { next, problems } = nextApprovals([item(l)], record);
    expect(problems).toEqual([]);
    return next;
  }, {});
}

describe("what an approval covers", () => {
  it("is everything the app shows: not the sign-off fields or the version number", () => {
    expect(contentWords(lesson())).toBe(
      contentWords(lesson({ status: "placeholder", version: 9 })),
    );
  });

  it("changes when a word changes, in the text or in the settings", () => {
    expect(contentWords(lesson({ words: "Other words." }))).not.toBe(contentWords(lesson()));
    expect(contentWords(lesson({ extra: "minutes: 5\n" }))).not.toBe(contentWords(lesson()));
  });

  it("covers a text line that looks like a setting", () => {
    expect(contentWords(lesson({ words: "Words.\n\nstatus: one" }))).not.toBe(
      contentWords(lesson({ words: "Words.\n\nstatus: two" })),
    );
  });

  it("reads the sign-off as the app does, comments and all", () => {
    const commented = parseLessonFile(
      "sample.md",
      "---\nid: sample\nversion: 3\ntitle: A Sample Lesson\ngoal: Know a sample thing.\nstatus: approved # signed\napprovedBy: Sample Clinician\napprovedOn: 2027-01-05\n---\nSome words.\n",
    );
    if (!commented.ok) throw new Error(commented.errors.join("; "));
    expect(item(commented.value)).toMatchObject({ status: "approved", approvedOn: "2027-01-05" });
    expect(item(commented.value).words).toBe(item(lesson()).words);
  });

  it("does not depend on the order of keys, at any depth", () => {
    const a: SafetyCard = card({ items: ["One.", "Two."] });
    const reordered = Object.fromEntries(Object.entries(a).reverse()) as SafetyCard;
    expect(contentWords(reordered)).toBe(contentWords(a));
    expect(contentWords({ x: { b: 1, a: 2 } })).toBe(contentWords({ x: { a: 2, b: 1 } }));
  });
});

describe("recording sign-offs", () => {
  it("records nothing for a placeholder", () => {
    expect(nextApprovals([item(lesson({ status: "placeholder" }))], {}).next).toEqual({});
  });

  it("records a sign-off's date and what it covered, never the name", () => {
    const next = recordAll(lesson());
    expect(next).toEqual({ "lessons/sample.md": { "2027-01-05": contentWords(lesson()) } });
    expect(JSON.stringify(next)).not.toContain("Sample Clinician");
  });

  it("refuses words changed after a sign-off, with the same date", () => {
    const { next, problems } = nextApprovals(
      [item(lesson({ words: "Other words." }))],
      recordAll(lesson()),
    );
    expect(next).toEqual(recordAll(lesson()));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("changed after the sign-off on 2027-01-05");
    expect(problems[0]).toContain("back to placeholder");
  });

  it("records changed words with a later sign-off date as a new sign-off, keeping the old one", () => {
    const changed = lesson({ on: "2027-02-10", words: "Other words." });
    const next = recordAll(lesson(), changed);
    expect(next["lessons/sample.md"]).toEqual({
      "2027-01-05": contentWords(lesson()),
      "2027-02-10": contentWords(changed),
    });
  });

  it("keeps every date when the item goes back to placeholder", () => {
    const before = recordAll(lesson());
    expect(nextApprovals([item(lesson({ status: "placeholder" }))], before).next).toEqual(before);
  });

  it("refuses the way round: back to placeholder, edit, then the old date again", () => {
    const before = recordAll(lesson());
    const reset = nextApprovals([item(lesson({ status: "placeholder" }))], before).next;
    const reused = nextApprovals([item(lesson({ words: "Other words." }))], reset);
    expect(reused.problems[0]).toContain("changed after the sign-off on 2027-01-05");
  });

  it("refuses a new date that is not after the last recorded one", () => {
    const before = recordAll(lesson({ on: "2027-02-10" }));
    const earlier = nextApprovals([item(lesson({ on: "2027-01-05", words: "Other." }))], before);
    expect(earlier.problems[0]).toContain("is not after the last one recorded (2027-02-10)");
  });

  it("allows going back to words an earlier date covered, with that date", () => {
    const first = lesson();
    const record = recordAll(first, lesson({ on: "2027-02-10", words: "Other words." }));
    expect(nextApprovals([item(first)], record).problems).toEqual([]);
  });

  it("refuses a signed-off lesson renamed or removed: its history would be lost", () => {
    const before = recordAll(lesson());
    const renamed = { ...lesson({ words: "Other words.", on: "2027-06-01" }), id: "sample-two" };
    const { problems } = nextApprovals(approvalItems([renamed], card()), before);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("lessons/sample.md has sign-offs recorded but no file now");
    expect(nextApprovals(approvalItems([], card()), before).problems[0]).toContain("no file now");
  });

  it("refuses a copy under a new id that keeps the old date: its sign-off cannot travel", () => {
    const before = recordAll(lesson());
    const original = lesson({ status: "placeholder" });
    const copy = { ...lesson({ words: "Changed words." }), id: "sample-copy" };
    const { problems } = nextApprovals(approvalItems([original, copy], card()), before);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("lessons/sample-copy.md: its first sign-off date 2027-01-05");
    const later = { ...lesson({ words: "Changed words.", on: "2027-02-01" }), id: "sample-copy" };
    expect(nextApprovals(approvalItems([original, later], card()), before).problems).toEqual([]);
  });

  it("records new items signed off together in one run, on the same date", () => {
    const two = approvalItems(
      [lesson(), { ...lesson({ words: "Second lesson." }), id: "sample-two" }],
      card({ status: "approved" }),
    );
    const { next, problems } = nextApprovals(two, {});
    expect(problems).toEqual([]);
    expect(Object.keys(next)).toEqual([
      "lessons/sample-two.md",
      "lessons/sample.md",
      "safety-card.json",
    ]);
  });

  it("refuses a sign-off dated after today, and takes one dated today", () => {
    const future = nextApprovals([item(lesson({ on: "2062-01-05" }))], {}, { today: "2027-01-05" });
    expect(future.problems[0]).toContain("is after today (2027-01-05)");
    expect(nextApprovals([item(lesson())], {}, { today: "2027-01-05" }).problems).toEqual([]);
  });

  it("refuses a value that cannot be written as plain JSON, instead of guessing", () => {
    expect(() => contentWords({ when: new Date(0) })).toThrow(/plain data/);
    expect(() => contentWords({ list: new Map() })).toThrow(/plain data/);
    expect(() => contentWords({ n: Number.NaN })).toThrow(/number/);
    expect(() => contentWords({ n: Number.POSITIVE_INFINITY })).toThrow(/number/);
    expect(() => contentWords({ n: -0 })).toThrow(/number/);
  });

  it("covers the safety card the same way", () => {
    const signed = (items: string[]) => approvalItems([], card({ status: "approved", items }));
    const before = nextApprovals(signed(["Item one."]), {}).next;
    expect(Object.keys(before)).toEqual(["safety-card.json"]);
    expect(nextApprovals(signed(["Item two."]), before).problems[0]).toContain(
      "safety-card.json: its words changed after the sign-off",
    );
  });
});

describe("checking the committed record", () => {
  const recorded = recordAll(lesson());

  it("passes when every approved item's date is recorded for its words", () => {
    expect(approvalProblems([item(lesson())], recorded)).toEqual([]);
    expect(approvalProblems([item(lesson({ status: "placeholder" }))], recorded)).toEqual([]);
    expect(approvalProblems([item(lesson({ status: "placeholder" }))], {})).toEqual([]);
  });

  it("fails for a recorded item that has no file now", () => {
    expect(approvalProblems(approvalItems([], card()), recorded)[0]).toContain("no file now");
  });

  it("fails for an approved item with no record", () => {
    expect(approvalProblems([item(lesson())], {})[0]).toContain("is not recorded");
  });

  it("fails for words edited after the sign-off, even without running the script", () => {
    expect(approvalProblems([item(lesson({ words: "Other words." }))], recorded)[0]).toContain(
      "changed after the sign-off",
    );
  });

  it("fails for a later date until the script records it, and for an earlier one always", () => {
    expect(approvalProblems([item(lesson({ on: "2027-03-01" }))], recorded)[0]).toContain(
      "is not recorded",
    );
    expect(approvalProblems([item(lesson({ on: "2026-12-01" }))], recorded)[0]).toContain(
      "is not after the last one recorded",
    );
  });
});

describe("the release gate", () => {
  const entry = (id: string, order: number, status: string, planned = false) => ({
    id,
    title: id,
    order,
    status,
    planned,
  });

  it("lists every written lesson without a sign-off, in lesson order, and not planned ones", () => {
    const blockers = releaseBlockers({
      lessons: [
        entry("second", 2, "placeholder"),
        entry("first", 1, "placeholder"),
        entry("signed", 0, "approved"),
        entry("not-written", 3, "placeholder", true),
      ],
      card: { status: "approved" },
    });
    expect(blockers.filter((b) => b.startsWith("Lesson"))).toEqual([
      'Lesson "first" (content/lessons/first.md)',
      'Lesson "second" (content/lessons/second.md)',
    ]);
  });

  it("lists the card until it is signed off", () => {
    const list = (status: string) => releaseBlockers({ lessons: [], card: { status } });
    expect(list("placeholder").some((b) => b.includes("When to call"))).toBe(true);
    expect(list("approved").some((b) => b.includes("When to call"))).toBe(false);
  });

  it("keeps the coach and the every-lesson lines on the list: they have no sign-off record yet", () => {
    const blockers = releaseBlockers({ lessons: [], card: { status: "approved" } });
    expect(blockers).toHaveLength(2);
    expect(blockers[0]).toContain("Baby crying?");
    expect(blockers[1]).toContain("every lesson");
  });

  it("passes a pre-release with items on the list, and a final release only with none", () => {
    const left = ["Lesson one"];
    expect(releasePasses({ tag: "v1.0.0-demo", blockers: left, recordProblems: [] })).toBe(true);
    expect(releasePasses({ tag: "v1.0.0", blockers: left, recordProblems: [] })).toBe(false);
    expect(releasePasses({ tag: undefined, blockers: left, recordProblems: [] })).toBe(false);
    expect(releasePasses({ tag: "v1.0.0", blockers: [], recordProblems: [] })).toBe(true);
  });

  it("fails every tag, a pre-release too, when the record does not match the content", () => {
    const recordProblems = ["lessons/sample.md: its words changed after the sign-off"];
    for (const tag of ["v1.0.0-demo", "v1.0.0", undefined]) {
      expect(releasePasses({ tag, blockers: [], recordProblems }), String(tag)).toBe(false);
    }
  });

  it("treats a v tag without a dash as final, and one with a dash as a test build", () => {
    for (const tag of ["v1.0.0", "v1.0", "v2"]) expect(isFinalTag(tag), tag).toBe(true);
    for (const tag of ["v1.0.0-demo", "v1.0.0-rc.1", "v0.4.0-client-preview"]) {
      expect(isFinalTag(tag), tag).toBe(false);
    }
  });
});
