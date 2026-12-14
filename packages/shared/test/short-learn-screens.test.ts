import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { isSafetyBasics } from "../src/safety-basics.js";

/**
 * The client asked for about three sentences on a screen (client review call). A learn screen leads with
 * the safety basics ("Baby awake, always watched, ..."), which the app shows as one checked line,
 * not as prose. So the prose on a learn screen, the basics aside, stays at three sentences or fewer.
 */
const lessonsDir = fileURLToPath(new URL("../../../content/lessons/", import.meta.url));
/** A sentence ends at . ! or ? and any closing quote or bracket, then a space or the end. */
const sentences = (text: string) => (text.match(/[.!?]["'\u201d\u2019)\]]*(?=\s|$)/g) ?? []).length;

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
  it("counts sentences that end inside quotes or brackets", () => {
    expect(sentences('Say "Back to sleep, tummy to play." Then smile. (Ask first.) Done!')).toBe(4);
    expect(sentences("He said \u201cBack to sleep.\u201d She said \u2018Play.\u2019 End.")).toBe(3);
  });

  it("finds learn screens to check", () => {
    expect(learnScreens.length).toBeGreaterThan(0);
  });

  it.each(
    learnScreens.map((s) => [`${s.file} screen ${String(s.index + 1)}`, s.screen.text ?? ""]),
  )("%s has three sentences or fewer, the safety basics aside", (_name, text) => {
    const prose = text
      .split(/\n\s*\n/)
      .filter((paragraph) => !isSafetyBasics(paragraph))
      .join(" ");
    expect(sentences(prose)).toBeLessThanOrEqual(3);
  });
});
