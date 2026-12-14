import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Checks on src/styles.css that jsdom cannot make by drawing a page: real-phone details (the
 * notch, sticky hover after a tap, overscroll) and Windows contrast themes. They read the CSS as
 * text, the way src/design/tokens.test.ts does.
 */
const webDir = join(import.meta.dirname, "..");
const css = readFileSync(join(webDir, "src/styles.css"), "utf8");

interface Rule {
  /** The selector, or the at-rule line, before the "{". */
  prelude: string;
  /** The declarations, for a rule that holds no other rules. */
  body: string;
  /** The at-rules this rule sits inside, outermost first. */
  within: string[];
}

/** Splits CSS into rules, remembering which @media blocks each sits in. Comments are dropped. */
function rules(text: string): Rule[] {
  const src = text.replace(/\/\*[\s\S]*?\*\//g, "");
  const found: Rule[] = [];
  const stack: { prelude: string; start: number }[] = [];
  let chunkStart = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'") {
      i = src.indexOf(c, i + 1);
      continue;
    }
    if (c === "{") {
      stack.push({ prelude: src.slice(chunkStart, i).trim(), start: i + 1 });
      chunkStart = i + 1;
    } else if (c === "}") {
      const open = stack.pop();
      if (!open) throw new Error("Unbalanced } in styles.css");
      const body = src.slice(open.start, i);
      if (!open.prelude.startsWith("@")) {
        found.push({
          prelude: open.prelude,
          body,
          within: stack.map((s) => s.prelude),
        });
      }
      chunkStart = i + 1;
    } else if (c === ";" && stack.length === 0) {
      chunkStart = i + 1;
    }
  }
  if (stack.length) throw new Error("Unbalanced { in styles.css");
  return found;
}

const all = rules(css);
describe("styles.css on real phones", () => {
  it("reads every rule (the parser is not fooled)", () => {
    expect(all.length).toBeGreaterThan(200);
    expect(all.some((r) => r.prelude === ".app-shell")).toBe(true);
  });

  it("puts every :hover rule inside @media (hover: hover), so a tap does not leave it stuck on", () => {
    const hover = all.filter((r) => r.prelude.includes(":hover"));
    expect(hover.length).toBeGreaterThan(0);
    const loose = hover.filter((r) => !r.within.some((w) => /\(hover:\s*hover\)/.test(w)));
    expect(loose.map((r) => r.prelude)).toEqual([]);
  });
});
