import { parseSafetyCardFile, type Lesson, type SafetyCard } from "@tummy/shared";
import { parseLessonFile } from "@tummy/shared/lesson-files";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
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
  type WordListInput,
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
    const { next, problems } = nextApprovals([item(l)], record, { signOff: ["lessons/sample.md"] });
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
    const { problems } = nextApprovals(approvalItems([renamed], card()), before, {
      signOff: ["lessons/sample-two.md"],
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("lessons/sample.md has sign-offs recorded but no file now");
    expect(nextApprovals(approvalItems([], card()), before).problems[0]).toContain("no file now");
  });

  it("records a new sign-off only when SIGN_OFF names the item", () => {
    const signed = lesson();
    const unnamed = nextApprovals([item(signed)], {});
    expect(unnamed.next).toEqual({});
    expect(unnamed.problems[0]).toContain("lessons/sample.md says approved on 2027-01-05");
    expect(unnamed.problems[0]).toContain("SIGN_OFF=lessons/sample.md");
    const named = nextApprovals([item(signed)], {}, { signOff: ["lessons/sample.md"] });
    expect(named.problems).toEqual([]);
  });

  it("refuses a copied file that still says approved, under a new id or over another lesson", () => {
    const before = recordAll(lesson(), lesson({ on: "2027-02-10", words: "Second words." }));
    const newId = { ...lesson({ words: "Changed words." }), id: "sample-copy" };
    const asNew = nextApprovals(approvalItems([lesson(), newId], card()), before);
    expect(asNew.problems).toHaveLength(1);
    expect(asNew.problems[0]).toContain("lessons/sample-copy.md says approved on 2027-01-05");
    // Another lesson's later sign-off copied over this one: the date is new to this lesson.
    const over = nextApprovals(
      [item(lesson({ on: "2027-03-01", words: "Copied from elsewhere." }))],
      before,
    );
    expect(over.problems[0]).toContain("is not recorded");
    expect(over.next).toEqual(before);
  });

  it("refuses a SIGN_OFF name with nothing new to record, so a typo is never silent", () => {
    const before = recordAll(lesson());
    const { problems } = nextApprovals([item(lesson())], before, {
      signOff: ["lessons/sample.md", "lessons/smaple.md"],
    });
    const prefix = nextApprovals([item(lesson({ words: "Edited." }))], before, {
      signOff: ["lessons/sample"],
    });
    expect(prefix.problems).toHaveLength(2);
    expect(prefix.problems[1]).toBe(
      "SIGN_OFF names lessons/sample, but it has no new sign-off to record.",
    );
    expect(problems).toEqual([
      "SIGN_OFF names lessons/sample.md, but it has no new sign-off to record.",
      "SIGN_OFF names lessons/smaple.md, but it has no new sign-off to record.",
    ]);
  });

  it("records several items signed off together, on the same date", () => {
    const two = approvalItems(
      [lesson(), { ...lesson({ words: "Second lesson." }), id: "sample-two" }],
      card({ status: "approved" }),
    );
    const signOff = ["lessons/sample.md", "lessons/sample-two.md", "safety-card.json"];
    const { next, problems } = nextApprovals(two, {}, { signOff });
    expect(problems).toEqual([]);
    expect(Object.keys(next)).toEqual([
      "lessons/sample-two.md",
      "lessons/sample.md",
      "safety-card.json",
    ]);
  });

  it("records a sign-off recorded late, after a later one of another lesson", () => {
    const before = recordAll(lesson({ on: "2027-02-10" }));
    const late = { ...lesson({ words: "Other lesson." }), id: "sample-two" };
    const { problems } = nextApprovals(
      approvalItems([lesson({ on: "2027-02-10" }), late], card()),
      before,
      {
        signOff: ["lessons/sample-two.md"],
      },
    );
    expect(problems).toEqual([]);
  });

  it("refuses a sign-off dated after today, and takes one dated today", () => {
    const signOff = ["lessons/sample.md"];
    const future = nextApprovals(
      [item(lesson({ on: "2062-01-05" }))],
      {},
      { today: "2027-01-05", signOff },
    );
    expect(future.problems).toHaveLength(1);
    expect(future.problems[0]).toContain("is after today (2027-01-05)");
    expect(nextApprovals([item(lesson())], {}, { today: "2027-01-05", signOff }).problems).toEqual(
      [],
    );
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
    const before = nextApprovals(signed(["Item one."]), {}, { signOff: ["safety-card.json"] }).next;
    expect(Object.keys(before)).toEqual(["safety-card.json"]);
    expect(nextApprovals(signed(["Item two."]), before).problems[0]).toContain(
      "safety-card.json: its words changed after the sign-off",
    );
  });
});

describe("words in the word list (ADR 0019)", () => {
  function wordList({
    status = "placeholder",
    on = "2027-01-05",
    coach = "Breathe in.",
    alt = "A parent holds a baby on their chest.",
  } = {}): WordListInput {
    const signOff = status === "approved" ? { approvedBy: "Sample Clinician", approvedOn: on } : {};
    return {
      signOffs: {
        "baby-crying": { status, ...signOff },
        "every-lesson": { status: "placeholder" },
      },
      words: { "baby-crying": { breatheIn: coach }, "every-lesson": { draftLabel: "Draft." } },
      photoAlt: { "chest-hold": alt },
    };
  }
  const withPhoto = {
    ...lesson(),
    screens: [{ type: "intro", photo: { src: "/p.jpg", alt: "chest-hold", credit: "Sample" } }],
  };
  const byKey = (items: { key: string; words: string }[], key: string) => {
    const found = items.find((i) => i.key === key);
    if (!found) throw new Error(`no item ${key}`);
    return found;
  };

  it("lists one item per group after the card, with its sign-off", () => {
    const items = approvalItems([lesson()], card(), wordList({ status: "approved" }));
    expect(items.map((i) => i.key)).toEqual([
      "lessons/sample.md",
      "safety-card.json",
      "word-list/baby-crying",
      "word-list/every-lesson",
    ]);
    expect(items[2]).toMatchObject({ status: "approved", approvedOn: "2027-01-05" });
    expect(items[3]).toMatchObject({ status: "placeholder", approvedOn: undefined });
  });

  it("changes a group's fingerprint when one of its words changes, not when the sign-off does", () => {
    const words = (w: WordListInput) =>
      byKey(approvalItems([], card(), w), "word-list/baby-crying").words;
    expect(words(wordList({ coach: "Breathe out." }))).not.toBe(words(wordList()));
    expect(words(wordList({ status: "approved" }))).toBe(words(wordList()));
  });

  it("counts a changed photo description as a change to the lesson that shows it", () => {
    const fp = (l: typeof withPhoto | Lesson, w: WordListInput) =>
      byKey(approvalItems([l], card(), w), "lessons/sample.md").words;
    expect(fp(withPhoto, wordList({ alt: "Another description." }))).not.toBe(
      fp(withPhoto, wordList()),
    );
    expect(fp(lesson(), wordList({ alt: "Another description." }))).toBe(fp(lesson(), wordList()));
    // A lesson without photos keeps the fingerprint it had before word-list sign-offs existed.
    expect(fp(lesson(), wordList())).toBe(item(lesson()).words);
  });

  it("records a group's sign-off only when SIGN_OFF names it, and refuses edits after it", () => {
    const items = (w: WordListInput) => approvalItems([], card(), w);
    const unnamed = nextApprovals(items(wordList({ status: "approved" })), {});
    expect(unnamed.problems.join(" ")).toContain("word-list/baby-crying");
    const { next, problems } = nextApprovals(
      items(wordList({ status: "approved" })),
      {},
      {
        signOff: ["word-list/baby-crying"],
      },
    );
    expect(problems).toEqual([]);
    expect(Object.keys(next)).toEqual(["word-list/baby-crying"]);
    expect(
      approvalProblems(items(wordList({ status: "approved", coach: "Changed." })), next)[0],
    ).toContain("word-list/baby-crying: its words changed after the sign-off");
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

  it("lists the coach and the every-lesson lines until each is signed off", () => {
    const list = (coach: string, everyLesson: string) =>
      releaseBlockers({
        lessons: [],
        card: { status: "approved" },
        wordList: { "baby-crying": { status: coach }, "every-lesson": { status: everyLesson } },
      });
    const both = list("placeholder", "placeholder");
    expect(both).toHaveLength(2);
    expect(both[0]).toContain("Baby crying?");
    expect(both[1]).toContain("every lesson");
    expect(list("approved", "placeholder")).toEqual([both[1]]);
    expect(list("approved", "approved")).toEqual([]);
  });

  it("counts both word-list groups as unsigned when no sign-off file was read", () => {
    expect(releaseBlockers({ lessons: [], card: { status: "approved" } })).toHaveLength(2);
  });

  it("passes a pre-release with items on the list, and a final release only with none", () => {
    const left = ["Lesson one"];
    expect(releasePasses({ tag: "v1.0.0-demo", blockers: left, recordProblems: [] })).toBe(true);
    expect(releasePasses({ tag: "v1.0.0", blockers: left, recordProblems: [] })).toBe(false);
    expect(releasePasses({ tag: undefined, blockers: left, recordProblems: [] })).toBe(false);
    expect(releasePasses({ tag: "v1.0.0", blockers: [], recordProblems: [] })).toBe(true);
    for (const tag of ["", "x1-demo", "1.0.0-demo"]) {
      expect(releasePasses({ tag, blockers: left, recordProblems: [] }), tag).toBe(false);
    }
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

describe("the release check script", () => {
  const script = resolve(import.meta.dirname, "../../../scripts/check-release.mjs");
  const content = resolve(import.meta.dirname, "../../../content");
  const run = (tag: string, contentDir = content) =>
    spawnSync(process.execPath, [script, tag], {
      env: { ...process.env, RELEASE_CHECK_CONTENT: contentDir },
      encoding: "utf8",
    });

  it("passes a pre-release tag on the real content, and fails a final one while items are left", () => {
    expect(run("v0.0.0-test").status).toBe(0);
    const final = run("v0.0.0");
    expect(final.status).toBe(1);
    expect(final.stderr).toContain("is a final release tag");
  });

  it("fails a pre-release tag when the sign-off record does not match the content", () => {
    const copy = mkdtempSync(join(tmpdir(), "release-check-"));
    try {
      cpSync(content, copy, { recursive: true });
      writeFileSync(
        join(copy, "approvals.json"),
        JSON.stringify({ "lessons/not-here.md": { "2027-01-05": "0".repeat(64) } }),
      );
      const result = run("v0.0.0-test", copy);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("the sign-off record does not match the content");
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  });
});
