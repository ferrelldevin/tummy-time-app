import { describe, expect, it } from "vitest";
// The rules behind the clinician's sign-offs and the release gate (Block 14), in
// scripts/content-approvals.mjs. Tested here because this is the nearest vitest project that
// picks up tooling tests. The real content files are checked in src/content/content.test.ts.
import {
  approvalItems,
  approvalProblems,
  cardWords,
  isFinalTag,
  lessonSignOff,
  lessonWords,
  nextApprovals,
  releaseBlockers,
} from "../../../scripts/content-approvals.mjs";

// Made-up lessons: only the lines these rules read.
const placeholder = `---
id: sample
version: 2
title: A Sample Lesson
status: placeholder
---
Some words.
`;
const approved = (on: string, words = "Some words.") => `---
id: sample
version: 3
title: A Sample Lesson
status: approved
approvedBy: Sample Clinician
approvedOn: ${on}
---
${words}
`;
function card(extra: Record<string, string>, callToday = ["Item one."]): string {
  return JSON.stringify({ emergencyLine: "Call 911.", callToday, status: "placeholder", ...extra });
}
/** The one lesson's item, from a file set holding only that lesson. */
function item(source: string) {
  const [first] = approvalItems({ "sample.md": source }, card({}));
  if (!first) throw new Error("no item for the sample lesson");
  return first;
}

describe("what an approval covers", () => {
  it("is the words: recording a sign-off or raising the version does not change it", () => {
    expect(lessonWords(approved("2027-01-05"))).toBe(lessonWords(placeholder));
  });

  it("changes when a word changes", () => {
    expect(lessonWords(approved("2027-01-05", "Some other words."))).not.toBe(
      lessonWords(placeholder),
    );
  });

  it("reads the sign-off from the file, quoted or not", () => {
    expect(lessonSignOff(approved("2027-01-05"))).toEqual({
      status: "approved",
      approvedOn: "2027-01-05",
    });
    expect(lessonSignOff(approved('"2027-01-05"')).approvedOn).toBe("2027-01-05");
    expect(lessonSignOff(placeholder)).toEqual({ status: "placeholder", approvedOn: undefined });
  });

  it("is the card's items, not its sign-off keys or their order", () => {
    const signed = card({
      status: "approved",
      approvedBy: "Sample Clinician",
      approvedOn: "2027-01-05",
    });
    expect(cardWords(signed)).toBe(cardWords(card({})));
    expect(cardWords(card({}, ["Item two."]))).not.toBe(cardWords(card({})));
  });
});

describe("recording sign-offs", () => {
  it("records nothing for a placeholder", () => {
    expect(nextApprovals([item(placeholder)]).next).toEqual({});
  });

  it("records a new sign-off: its date and what it covered, never the name", () => {
    const { next, problems } = nextApprovals([item(approved("2027-01-05"))]);
    expect(problems).toEqual([]);
    expect(next).toEqual({
      "lessons/sample.md": { approvedOn: "2027-01-05", sha256: lessonWords(placeholder) },
    });
    expect(JSON.stringify(next)).not.toContain("Sample Clinician");
  });

  it("refuses words changed after a sign-off when the date stayed the same", () => {
    const before = nextApprovals([item(approved("2027-01-05"))]).next;
    const { next, problems } = nextApprovals(
      [item(approved("2027-01-05", "Some other words."))],
      before,
    );
    expect(next).toEqual({});
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("changed after the sign-off on 2027-01-05");
    expect(problems[0]).toContain("back to placeholder");
  });

  it("records changed words with a new sign-off date as a new sign-off", () => {
    const before = nextApprovals([item(approved("2027-01-05"))]).next;
    const changed = item(approved("2027-02-10", "Some other words."));
    const { next, problems } = nextApprovals([changed], before);
    expect(problems).toEqual([]);
    expect(next["lessons/sample.md"]).toEqual({ approvedOn: "2027-02-10", sha256: changed.words });
  });

  it("drops the record when an item goes back to placeholder", () => {
    const before = nextApprovals([item(approved("2027-01-05"))]).next;
    expect(nextApprovals([item(placeholder)], before).next).toEqual({});
  });

  it("covers the safety card the same way", () => {
    const signed = (callToday: string[]) =>
      approvalItems(
        {},
        card(
          { status: "approved", approvedBy: "Sample Clinician", approvedOn: "2027-01-05" },
          callToday,
        ),
      );
    const before = nextApprovals(signed(["Item one."])).next;
    expect(Object.keys(before)).toEqual(["safety-card.json"]);
    expect(nextApprovals(signed(["Item two."]), before).problems[0]).toContain(
      "safety-card.json: its words changed after the sign-off",
    );
  });
});

describe("checking the committed sign-offs", () => {
  const recorded = nextApprovals([item(approved("2027-01-05"))]).next;

  it("passes when every approved item is recorded for its words and date", () => {
    expect(approvalProblems([item(approved("2027-01-05"))], recorded)).toEqual([]);
    expect(approvalProblems([item(placeholder)], {})).toEqual([]);
  });

  it("fails for an approved item with no record", () => {
    expect(approvalProblems([item(approved("2027-01-05"))], {})[0]).toContain("not recorded");
  });

  it("fails for words edited after the sign-off, even without running the script", () => {
    expect(
      approvalProblems([item(approved("2027-01-05", "Some other words."))], recorded)[0],
    ).toContain("changed after the sign-off");
  });

  it("fails for a new date or a stale record until the script records it", () => {
    expect(approvalProblems([item(approved("2027-03-01"))], recorded)[0]).toContain(
      "sign-off date changed",
    );
    expect(approvalProblems([item(placeholder)], recorded)[0]).toContain("is not approved");
  });
});

describe("the release gate", () => {
  const lesson = (id: string, order: number, status: string, planned = false) => ({
    id,
    title: id,
    order,
    status,
    planned,
  });

  it("lists every written lesson without a sign-off, in lesson order, and not planned ones", () => {
    const blockers = releaseBlockers({
      lessons: [
        lesson("second", 2, "placeholder"),
        lesson("first", 1, "placeholder"),
        lesson("signed", 0, "approved"),
        lesson("not-written", 3, "placeholder", true),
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

  it("treats a v tag without a dash as final, and one with a dash as a test build", () => {
    for (const tag of ["v1.0.0", "v1.0", "v2"]) expect(isFinalTag(tag), tag).toBe(true);
    for (const tag of ["v1.0.0-demo", "v1.0.0-rc.1", "v0.4.0-client-preview"]) {
      expect(isFinalTag(tag), tag).toBe(false);
    }
  });
});
