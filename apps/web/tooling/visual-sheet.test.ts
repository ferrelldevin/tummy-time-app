import { describe, expect, it } from "vitest";
// The review sheet's page builder (ADR 0021). The browser side, which measures the screens, runs
// in CI (e2e-demo/visual.spec.ts); this checks what the page says and marks from those numbers.
import { buildSheet, type SheetScreen } from "../e2e-demo/visual-sheet";

const png64 = Buffer.from("not a real picture").toString("base64");

const clean: SheetScreen = { key: "1-01-home", title: "Home", width: 390, height: 844, flags: [] };
const dense: SheetScreen = {
  key: "2-08-step-5",
  title: 'Lesson 1a, step 5: "Tummy to tummy"',
  width: 390,
  height: 1688,
  flags: [
    {
      rule: "tall-text",
      hard: false,
      message:
        "A block of text fills more than half the screen (520 of 700 px). Cut it or split it.",
      boxes: [{ x: 39, y: 844, width: 195, height: 422 }],
    },
    {
      rule: "tab-bar",
      hard: true,
      message: 'The tab label "When to call" wraps onto two lines.',
      known: "five-tab bar branch",
      boxes: [],
    },
  ],
};

describe("the review sheet", () => {
  const html = buildSheet(
    [
      { screen: dense, png64 },
      { screen: clean, png64 },
    ],
    "abc1234",
  );

  it("counts the screens and the flagged ones, and names the build", () => {
    expect(html).toContain("2 screens, 1 flagged");
    expect(html).toContain("Build abc1234");
  });

  it("puts screens in walk order and outlines only the flagged one", () => {
    expect(html.indexOf("<strong>Home</strong>")).toBeLessThan(html.indexOf("Tummy to tummy"));
    expect(html.match(/card card--flagged/g)).toHaveLength(1);
    expect(html).toContain("Nothing flagged.");
  });

  it("gives each flag its line, marks known ones and escapes the text", () => {
    expect(html).toContain("more than half the screen (520 of 700 px)");
    expect(html).toContain("(known: five-tab bar branch)");
    expect(html).toContain("&#34;Tummy to tummy&#34;");
    expect(html).not.toContain('"Tummy to tummy"');
  });

  it("draws each box where it is on the picture, in percent", () => {
    expect(html).toContain("left:10.000%;top:50.000%;width:50.000%;height:25.000%");
  });

  it("is one self-contained file: the pictures are inside it", () => {
    expect(html).toContain(`src="data:image/png;base64,${png64}"`);
    expect(html).not.toMatch(/src="https?:/);
  });
});
