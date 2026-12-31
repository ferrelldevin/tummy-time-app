import { describe, expect, it } from "vitest";
import { asProse, mixesShortLines, paragraphsOf, shortLines } from "../src/short-lines.js";
import { parseLessonFile } from "../src/lesson-files.js";

describe("short lines in lesson text", () => {
  it("splits paragraphs on blank lines, with Windows line ends too", () => {
    expect(paragraphsOf("One.\r\n\r\nTwo.\n\n\n")).toEqual(["One.", "Two."]);
  });

  it("reads a paragraph of dashed lines as its lines, and a plain one as not a list", () => {
    expect(shortLines("- First line.\n-  Second line.")).toEqual(["First line.", "Second line."]);
    expect(shortLines("A plain sentence - with a dash.")).toBeNull();
  });

  it("knows a paragraph that mixes dashed and plain lines", () => {
    expect(mixesShortLines("Lead line.\n- Short line.")).toBe(true);
    expect(mixesShortLines("- One.\n- Two.")).toBe(false);
    expect(mixesShortLines("Plain.")).toBe(false);
  });

  it("reads a list as the same sentences joined, so splitting is not a word change", () => {
    expect(asProse("- One sentence.\n- Two sentence.")).toBe("One sentence. Two sentence.");
    expect(asProse("  Plain.  ")).toBe("Plain.");
  });

  it("refuses a learn or try screen whose paragraph mixes plain and dashed lines", () => {
    const file = (text: string) =>
      `---\nid: sample\nversion: 1\ntitle: Sample lesson\ngoal: A sample goal.\nstatus: placeholder\norder: 1\nminutes: 2\npathways:\n  - core\nscreens:\n  - type: intro\n  - type: learn\n    text: |-\n${text
        .split("\n")
        .map((l) => `      ${l}`)
        .join("\n")}\n  - type: finish\n---\n`;
    expect(parseLessonFile("sample.md", file("Lead.\n\n- One.\n- Two.")).ok).toBe(true);
    const mixed = parseLessonFile("sample.md", file("Lead.\n- One.\n- Two."));
    expect(mixed.ok).toBe(false);
    if (!mixed.ok) expect(mixed.errors.join(" ")).toContain('lines that start with "- "');
  });
});
