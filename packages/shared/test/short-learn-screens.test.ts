import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

/**
 * The client asked for about three sentences on a screen (client review call). A learn screen leads with
 * the safety basics ("Baby awake, always watched, ..."), which the app shows as one checked line,
 * not as prose. So the prose on a learn screen, the basics aside, stays at three sentences or fewer.
 */
const lessonsDir = fileURLToPath(new URL("../../../content/lessons/", import.meta.url));
const BASICS = /^Baby awake, always watched\b/;
const sentences = (text: string) => (text.match(/[.!?](\s|$)/g) ?? []).length;

const learnScreens = readdirSync(lessonsDir)
  .filter((file) => file.endsWith(".md"))
  .flatMap((file) => {
    const match = /^---\n([\s\S]*?)\n---/.exec(readFileSync(`${lessonsDir}${file}`, "utf8"));
    const settings = parse(match?.[1] ?? "") as {
      screens?: { type: string; text?: string }[];
    };
    return (settings.screens ?? [])
      .map((screen, index) => ({ file, index, screen }))
      .filter(({ screen }) => screen.type === "learn" && typeof screen.text === "string");
  });

describe("learn screens stay short", () => {
  it("finds learn screens to check", () => {
    expect(learnScreens.length).toBeGreaterThan(0);
  });

  it.each(
    learnScreens.map((s) => [`${s.file} screen ${String(s.index + 1)}`, s.screen.text ?? ""]),
  )("%s has three sentences or fewer, the safety basics aside", (_name, text) => {
    const prose = text
      .split(/\n\s*\n/)
      .filter((paragraph) => !BASICS.test(paragraph.trim()))
      .join(" ");
    expect(sentences(prose)).toBeLessThanOrEqual(3);
  });
});
