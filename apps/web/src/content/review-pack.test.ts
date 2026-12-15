import type { LessonPhoto, WordListSignOffs } from "@tummy/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { en } from "../strings/en";
import { lessonIndex } from "./lessons";
import { reviewPackHtml } from "./review-pack";
import { safetyCard as parsedCard } from "./safety-card";
import { wordListWords } from "./word-list-items";

/**
 * The clinical review pack (Block 14). A clinician signs off what this page shows, so anything a
 * caregiver can read and it leaves out would reach families unreviewed.
 */

if (!parsedCard.ok) throw new Error(parsedCard.errors.join("; "));
const safetyCard = parsedCard.value;

const placeholders: WordListSignOffs = {
  "baby-crying": { status: "placeholder" },
  "every-lesson": { status: "placeholder" },
};
const pack = (lessons = lessonIndex.lessons, card = safetyCard, wordList = placeholders) =>
  reviewPackHtml({ lessons, card, strings: en, wordList });

/** Every string inside a word-list group, at any depth. */
const leaves = (value: unknown): string[] =>
  typeof value === "string"
    ? [value]
    : value !== null && typeof value === "object"
      ? Object.values(value).flatMap(leaves)
      : [];

/** The pack's text as a reader sees it: tags out, entities back to characters. */
const visible = (html: string) =>
  html
    .replace(/<style>[\s\S]*?<\/style>/, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
const flat = (s: string) =>
  s
    .replace(/\[([^\]]*)\]\(([^)]*)\)/g, "$1 ($2)")
    .replace(/\s+/g, " ")
    .trim();

/** The visible text of one item's own section, so a line shared by two lessons is checked in each. */
function sectionText(html: string, id: string): string {
  const start = html.indexOf(`<section class="item" id="${id}">`);
  if (start < 0) throw new Error(`no section for ${id}`);
  return visible(html.slice(start, html.indexOf("</section>", start)));
}

describe("clinical review pack", () => {
  const html = pack();
  const text = visible(html);

  it.each(lessonIndex.lessons.filter((l) => !l.planned).map((l) => [l.id, l] as const))(
    "lesson %s: every piece of text a caregiver can read is in the pack",
    (_id, lesson) => {
      const pieces = [
        lesson.title,
        lesson.goal,
        ...lesson.body.split(/\n\s*\n/),
        ...lesson.steps.map((s) => s.text),
        lesson.transcript ?? "",
        lesson.videoPlanned ?? "",
        ...lesson.steps.map((s) => s.alt ?? ""),
        ...lesson.checks.flatMap((c) => [c.question, c.explain, ...c.choices.map((ch) => ch.text)]),
        ...(lesson.screens ?? []).flatMap((s) => {
          const photo = (p: LessonPhoto | undefined) =>
            p ? [en.photoAlt[p.alt] ?? `no description for ${p.alt}`, p.credit] : [];
          switch (s.type) {
            case "intro":
            case "finish":
              return [s.text ?? "", ...photo(s.photo)];
            case "learn":
              return [s.heading ?? "", s.text, s.transcript ?? "", s.videoPlanned ?? ""];
            case "steps":
              return s.steps.flatMap((step) => [step.text, step.alt ?? ""]);
            case "check":
              return [s.question, s.explain, ...s.choices.map((ch) => ch.text)];
            case "sort":
              return [
                s.question,
                ...s.groups,
                ...s.items.flatMap((i) => [i.alt, i.answer, i.explain]),
              ];
            case "remember":
              return [
                ...s.panels.flatMap((p) => [p.heading, p.text, ...photo(p.photo)]),
                s.note ?? "",
              ];
            case "try":
              return [s.heading, s.text, s.careTeam ?? "", ...photo(s.photo)];
          }
        }),
      ].filter((p) => p.trim() !== "");
      const own = sectionText(html, lesson.id);
      for (const piece of pieces) expect(own).toContain(flat(piece));
    },
  );

  it("has the whole crying coach and the whole When to call card", () => {
    const t = en.babyCrying;
    const coach = sectionText(html, "baby-crying");
    for (const piece of [
      t.intro,
      t.breatheBody,
      t.tryBody,
      ...t.ideas,
      t.ideasDraft,
      t.startTimer,
      t.backToTimer,
      t.better,
      t.stillCrying,
      t.callLink,
      t.stopBody,
      t.stopCounts,
      t.goodBody,
    ]) {
      expect(coach).toContain(piece);
    }
    const card = sectionText(html, "when-to-call");
    for (const piece of [
      safetyCard.emergencyLine,
      ...safetyCard.callToday,
      en.whenToCall.getHelp,
      en.whenToCall.notAdvice,
    ]) {
      expect(card).toContain(piece);
    }
  });

  it("has the lines every lesson shows: get help, care-team note, video note, how it went", () => {
    const shared = sectionText(html, "every-lesson");
    // Status marks are not covered by a sign-off (ADR 0019): neither the draft label nor the
    // Draft tag is a row of this group.
    expect(shared).not.toContain(en.draftLabel);
    expect(wordListWords(en)["every-lesson"]).not.toHaveProperty("draftTag");
    expect(wordListWords(en)["every-lesson"]).not.toHaveProperty("draftLabel");
    for (const piece of [
      en.lessons.getHelp,
      en.lessons.careTeamNote,
      en.lessons.videoSoonBody,
      en.guided.howTitle,
      ...Object.values(en.guided.how),
    ]) {
      expect(shared).toContain(piece);
    }
  });

  // A sign-off covers exactly the words in wordListWords (ADR 0019). The clinician must see each
  // of them, and nothing else, in the group's section: a missing word would be approved unseen,
  // and an extra one would look approved while the fingerprint does not cover it.
  it.each(["baby-crying", "every-lesson"] as const)(
    "word-list group %s: its rows are exactly the words its sign-off covers",
    (group) => {
      const start = html.indexOf(`<section class="item" id="${group}">`);
      expect(start, `no section for ${group}`).toBeGreaterThanOrEqual(0);
      const section = html.slice(start, html.indexOf("</section>", start));
      const rows = [...section.matchAll(/<span class="text">([^<]*)<\/span>/g)].map((m) =>
        visible(m[1] ?? "").trim(),
      );
      const covered = leaves(wordListWords(en)[group]).map((w) =>
        w
          .replace(/\[([^\]]*)\]\(([^)]*)\)/g, "$1 ($2)")
          .replace(/\s+/g, " ")
          .trim(),
      );
      expect(rows.length).toBeGreaterThan(0);
      expect([...rows].sort()).toEqual([...covered].sort());
    },
  );

  it("says where each word-list group is signed off, and its status", () => {
    const signed = pack(lessonIndex.lessons, safetyCard, {
      "baby-crying": {
        status: "approved",
        approvedBy: "Sample Clinician",
        approvedOn: "2027-01-05",
      },
      "every-lesson": { status: "placeholder" },
    });
    const coach = sectionText(signed, "baby-crying");
    expect(coach).toContain("word-list-signoffs.json");
    expect(coach).toContain("2027-01-05");
    expect(sectionText(signed, "every-lesson")).toContain("word-list-signoffs.json");
    expect(sectionText(html, "baby-crying")).not.toContain("2027-01-05");
  });

  it("lists lessons not written yet, without anything to sign", () => {
    const planned = lessonIndex.lessons.filter((l) => l.planned);
    expect(planned.length).toBeGreaterThan(0);
    for (const lesson of planned) expect(text).toContain(lesson.title);
    const signBoxes = pack().match(/class="decision"/g) ?? [];
    expect(signBoxes).toHaveLength(lessonIndex.lessons.length - planned.length + 3);
  });

  it("marks every care-team gap", () => {
    const html = pack();
    const gaps = (html.match(/class="row gap"/g) ?? []).length;
    const expected = lessonIndex.lessons.reduce(
      (n, l) =>
        n +
        l.steps.filter((s) => /^CARE TEAM:/i.test(flat(s.text))).length +
        (l.screens ?? []).reduce(
          (k, s) =>
            k +
            (s.type === "try" && s.careTeam ? 1 : 0) +
            (s.type === "steps"
              ? s.steps.filter((step) => /^CARE TEAM:/i.test(flat(step.text))).length
              : 0),
          0,
        ),
      0,
    );
    expect(expected).toBeGreaterThan(0);
    expect(gaps).toBeGreaterThanOrEqual(expected);
  });

  it("escapes content, so a file cannot put a script or a link in the pack", () => {
    const [first] = lessonIndex.lessons.filter((l) => !l.planned);
    if (!first) throw new Error("no lesson");
    const html = pack([
      { ...first, title: '<script>alert("x")</script><img src=x onerror=alert(1)>' },
    ]);
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/<img/i);
    expect(html).toContain("&lt;script&gt;");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows a step picture's description, and keeps marks such as < and * as written", () => {
    const [first] = lessonIndex.lessons.filter((l) => !l.planned);
    if (!first) throw new Error("no lesson");
    const own = sectionText(
      pack([
        {
          ...first,
          steps: [
            {
              text: "Keep it *short*: <30 seconds at first.",
              image: "/media/x.jpg",
              alt: "A baby on a mat.",
            },
          ],
        },
      ]),
      first.id,
    );
    expect(own).toContain("A baby on a mat.");
    expect(own).toContain("Keep it *short*: <30 seconds at first.");
  });

  it("loads nothing from anywhere and carries no date of its own", () => {
    vi.useFakeTimers({ now: new Date("2099-06-15T12:00:00Z") });
    const html = pack();
    expect(html).not.toContain("2099");
    expect(html).not.toMatch(/\b(?:src|href)=["']?(?:https?:)?\/\//i);
    expect(html).not.toMatch(/<(?:script|link|iframe|img)\b/i);
    expect(html).not.toMatch(/@import|url\(/i);
  });

  it("shows an approval as recorded in the file", () => {
    const [first] = lessonIndex.lessons.filter((l) => !l.planned);
    if (!first) throw new Error("no lesson");
    const html = visible(
      pack([
        { ...first, status: "approved", approvedBy: "Sample Clinician", approvedOn: "2000-01-01" },
      ]),
    );
    expect(html).toContain("Approved by Sample Clinician on 2000-01-01");
  });
});
