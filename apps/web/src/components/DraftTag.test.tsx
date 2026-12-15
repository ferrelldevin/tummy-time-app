import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { en } from "../strings/en";
import { axeViolations } from "../test/axe";
import { DraftTag } from "./DraftTag";

afterEach(cleanup);

const src = join(import.meta.dirname, "..");

/** Every .tsx file under src that is not a test. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith(".tsx") && !path.endsWith(".test.tsx") ? [path] : [];
  });
}

describe("DraftTag", () => {
  it("shows one word and says the whole draft label to screen readers", async () => {
    const { container } = render(<DraftTag />);
    const tag = screen.getByText(en.lessons.draftTag);
    expect(tag.className).toBe("tag tag--draft");
    expect(tag.textContent).toBe(en.draftLabel);
    // The rest of the sentence is in the page, read in order, but hidden on screen.
    const rest = tag.querySelector(".visually-hidden");
    expect(rest?.textContent).toBe(en.lessons.draftTagRest);
    expect(tag.textContent.toLowerCase()).toContain("not yet reviewed by a clinician");
    // No tooltip: it cannot be reached by touch or keyboard and would be read a second time.
    expect(tag.hasAttribute("title")).toBe(false);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("the two strings make the draft label, so changing one without the other fails here", () => {
    expect(en.lessons.draftTag + en.lessons.draftTagRest).toBe(en.draftLabel);
  });

  // The root of the reviewer's finding: each screen wrote its own one-word tag. Now every lesson
  // Draft tag is this component. NextLessonCard.tsx (Home's next lesson card) is PR 90's file and
  // is being rewritten there; it is switched to DraftTag when that PR is on main. Until then this
  // test lists it by name and checks it still needs switching, so the exception cannot outlive it.
  it("is the only place a lesson Draft tag is written", () => {
    const pending = ["pages/home/NextLessonCard.tsx"];
    const writers = sourceFiles(src)
      .filter((path) => readFileSync(path, "utf8").includes("tag--draft"))
      .map((path) => relative(src, path).split("\\").join("/"));
    expect(writers.sort()).toEqual(["components/DraftTag.tsx", ...pending].sort());
  });
});
