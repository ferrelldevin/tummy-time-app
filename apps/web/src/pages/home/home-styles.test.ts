import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { rules } from "../../test/css-rules";

/**
 * Checks on the Home and lesson row styles in src/styles.css that jsdom cannot make by drawing a
 * page. They read the CSS as text, the way src/styles.test.ts does.
 *
 * Why: a change to Home took `.lesson-row__meta` out of a shared rule, and nothing else styled it,
 * so the minutes and the Done or Draft tag on every lesson row lost their gap, wrapping and muted
 * color. No test saw it, because the class was still on the page; it just had no rule.
 */
const webDir = join(import.meta.dirname, "../../..");
const css = readFileSync(join(webDir, "src/styles.css"), "utf8");
const all = rules(css);

/** The declarations of every top-level rule whose selector list names this selector, joined. */
function declarations(selector: string): string {
  return all
    .filter(
      (r) =>
        r.within.length === 0 &&
        r.prelude
          .split(",")
          .map((s) => s.trim())
          .includes(selector),
    )
    .map((r) => r.body)
    .join(";");
}

/** The value a declaration list gives a property, the last one winning, as in the browser. */
function value(body: string, property: string): string | undefined {
  const found = [...body.matchAll(new RegExp(`(?:^|;)\\s*${property}\\s*:([^;]+)`, "g"))];
  return found.at(-1)?.[1]?.trim();
}

describe("the small muted line under a title", () => {
  // LessonRow (Lessons screen, Home's "Your lessons") and the next lesson card on Home.
  it.each([".lesson-row__meta", ".next-card__meta"])(
    "%s is a wrapping row with a gap, in the muted color",
    (selector) => {
      const body = declarations(selector);
      expect(value(body, "display")).toBe("flex");
      expect(value(body, "flex-wrap")).toBe("wrap");
      expect(value(body, "gap")).toBe("var(--space-2)");
      expect(value(body, "color")).toBe("var(--color-text-muted)");
    },
  );
});

/**
 * The files that draw Home and its lesson rows. Every block__element and block--modifier class
 * they put on the page must have a rule, so dropping a selector from a shared rule fails here.
 */
const SOURCES = [
  "src/components/LessonRow.tsx",
  "src/pages/Home.tsx",
  "src/pages/home/NextLessonCard.tsx",
  "src/pages/home/YourLessons.tsx",
];

/**
 * The block__element and block--modifier class names written out in full in a source file.
 *
 * Limit: it reads the file as text, so it only sees a class name that is written whole. A name
 * built in code, such as `lesson-row--${state}` in a template string or "lesson-row--" + state,
 * is not found at all (the pattern needs a letter or digit right after the __ or --), so a
 * missing rule for it would not fail this test. No file in SOURCES builds a name that way today.
 * If one starts to, write each name out in full (a lookup object of literal strings) so this check
 * can see them, rather than building the name.
 */
function bemClasses(file: string): string[] {
  const src = readFileSync(join(webDir, file), "utf8");
  return [...new Set(src.match(/\b[a-z][a-z0-9-]*(?:__|--)[a-z0-9-]+\b/g) ?? [])];
}

/**
 * Whether some rule's selector names this class: ".cls" not followed by more of a class name, so
 * ".lesson-row" does not count for ".lesson-row__meta". Plain text search, no pattern built from
 * the class name.
 */
function styled(cls: string): boolean {
  const needle = `.${cls}`;
  return all.some((r) => {
    for (let at = r.prelude.indexOf(needle); at !== -1; at = r.prelude.indexOf(needle, at + 1)) {
      const after = r.prelude.charAt(at + needle.length);
      if (!/[\w-]/.test(after)) return true;
    }
    return false;
  });
}

describe("every Home and lesson row class has a rule in styles.css", () => {
  it("finds the classes it checks (the reader is not fooled)", () => {
    const found = SOURCES.flatMap(bemClasses);
    expect(found).toEqual(
      expect.arrayContaining([
        "lesson-row__meta",
        "next-card__meta",
        "home-tile__label",
        "lesson-row--next",
      ]),
    );
  });

  it.each(SOURCES)("%s", (file) => {
    expect(bemClasses(file).filter((cls) => !styled(cls))).toEqual([]);
  });
});
