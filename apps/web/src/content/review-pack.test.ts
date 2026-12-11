import { describe, expect, it } from "vitest";
import { en } from "../strings/en";
import { lessonIndex } from "./lessons";
import { reviewPackHtml } from "./review-pack";
import { safetyCard as parsedCard } from "./safety-card";

/**
 * The clinical review pack (Block 14). A clinician signs off what this page shows, so anything a
 * caregiver can read and it leaves out would reach families unreviewed.
 */

if (!parsedCard.ok) throw new Error(parsedCard.errors.join("; "));
const safetyCard = parsedCard.value;

const pack = (lessons = lessonIndex.lessons, card = safetyCard) =>
  reviewPackHtml({ lessons, card, strings: en });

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
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`#>]/g, "")
    .replace(/\s+/g, " ")
    .trim();

describe("clinical review pack", () => {
  const text = visible(pack());

  it.each(lessonIndex.lessons.filter((l) => !l.planned).map((l) => [l.id, l] as const))(
    "lesson %s: every piece of text a caregiver can read is in the pack",
    (_id, lesson) => {
      const pieces = [
        lesson.title,
        lesson.goal,
        ...lesson.body.split(/\n\s*\n/),
        ...lesson.steps.map((s) => s.text),
        lesson.transcript ?? "",
        ...lesson.checks.flatMap((c) => [c.question, c.explain, ...c.choices.map((ch) => ch.text)]),
        ...(lesson.screens ?? []).flatMap((s) => {
          switch (s.type) {
            case "intro":
            case "finish":
              return [s.text];
            case "learn":
              return [s.heading, s.text, s.transcript ?? ""];
            case "sort":
              return [s.question, ...s.groups, ...s.items.flatMap((i) => [i.alt, i.explain])];
            case "remember":
              return [...s.panels.flatMap((p) => [p.heading, p.text]), s.note ?? ""];
            case "try":
              return [s.heading, s.text, s.careTeam ?? ""];
          }
        }),
      ].filter((p) => p.trim() !== "");
      for (const piece of pieces) expect(text).toContain(flat(piece));
    },
  );

  it("has the whole crying coach and the whole When to call card", () => {
    const t = en.babyCrying;
    for (const piece of [
      t.intro,
      t.breatheBody,
      t.tryBody,
      ...t.ideas,
      t.stopBody,
      t.stopCounts,
      t.goodBody,
    ]) {
      expect(text).toContain(piece);
    }
    for (const piece of [safetyCard.emergencyLine, ...safetyCard.callToday])
      expect(text).toContain(piece);
  });

  it("lists lessons not written yet, without anything to sign", () => {
    const planned = lessonIndex.lessons.filter((l) => l.planned);
    expect(planned.length).toBeGreaterThan(0);
    for (const lesson of planned) expect(text).toContain(lesson.title);
    const signBoxes = pack().match(/class="decision"/g) ?? [];
    expect(signBoxes).toHaveLength(lessonIndex.lessons.length - planned.length + 2);
  });

  it("marks every care-team gap", () => {
    const html = pack();
    const gaps = (html.match(/class="row gap"/g) ?? []).length;
    const expected = lessonIndex.lessons.reduce(
      (n, l) =>
        n +
        l.steps.filter((s) => /^CARE TEAM:/i.test(flat(s.text))).length +
        (l.screens ?? []).filter((s) => s.type === "try" && s.careTeam).length,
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

  it("loads nothing from anywhere and carries no date of its own", () => {
    const html = pack();
    expect(html).not.toMatch(/\b(?:src|href)=["']?(?:https?:)?\/\//i);
    expect(html).not.toMatch(/<(?:script|link|iframe|img)\b/i);
    expect(html).not.toMatch(/@import|url\(/i);
    expect(html).not.toContain(String(new Date().getFullYear()));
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
