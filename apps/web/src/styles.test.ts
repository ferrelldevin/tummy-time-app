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
const html = readFileSync(join(webDir, "index.html"), "utf8");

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
const FORCED = "@media (forced-colors: active)";

/** The declarations for a selector inside the forced-colors block, joined. */
function forced(selector: string): string {
  return all
    .filter(
      (r) =>
        r.within.includes(FORCED) &&
        r.prelude
          .split(",")
          .map((s) => s.trim())
          .includes(selector),
    )
    .map((r) => r.body)
    .join(";");
}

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

  it("keeps a pull past the end inside the scrolling area", () => {
    const scroll = all.find((r) => r.prelude === ".app-scroll" && r.within.length === 0);
    expect(scroll?.body).toMatch(/overscroll-behavior:\s*contain/);
  });
});

describe("safe areas: index.html and styles.css agree", () => {
  it("the viewport covers the whole screen", () => {
    const viewport = /<meta name="viewport" content="([^"]+)"/.exec(html)?.[1] ?? "";
    expect(viewport.split(/,\s*/)).toEqual(
      expect.arrayContaining(["width=device-width", "initial-scale=1", "viewport-fit=cover"]),
    );
  });

  // Without viewport-fit=cover every env(safe-area-inset-*) is 0; with it, each side the page
  // now runs under needs padding somewhere, or a control sits under the notch or status bar.
  it.each([
    [".app-shell", "padding-top", "top"],
    [".app-scroll", "padding-left", "left"],
    [".app-scroll", "padding-right", "right"],
    [".bottom-bar", "padding-bottom", "bottom"],
    [".bottom-bar", "padding-left", "left"],
    [".bottom-bar", "padding-right", "right"],
    [".site-banner", "padding", "left"],
    [".site-banner", "padding", "right"],
    [".skip-link", "top", "top"],
    [".skip-link", "left", "left"],
  ])("%s pads %s with the %s inset", (selector, property, side) => {
    const rule = all.find((r) => r.prelude === selector && r.within.length === 0);
    const value = new RegExp(`(?:^|;)\\s*${property}:([^;]+)`).exec(rule?.body ?? "")?.[1] ?? "";
    expect(value).toContain(`env(safe-area-inset-${side}`);
  });
});

describe("Windows contrast themes (forced colors)", () => {
  it("has a forced-colors block", () => {
    expect(all.some((r) => r.within.includes(FORCED))).toBe(true);
  });

  it.each([".choice--on", ".check__choice--right", ".check__choice--wrong"])(
    "marks %s with a thick border, not only a fill and a shadow",
    (selector) => {
      expect(forced(selector)).toMatch(/border-color:\s*Highlight/);
      expect(forced(selector)).toMatch(/border-width:/);
      // Not the border shorthand: it would reset the dashed style that marks a wrong answer.
      expect(forced(selector)).not.toMatch(/border:/);
      expect(forced(`${selector}:hover`)).toMatch(/border-color:\s*Highlight/);
      // Not an outline: the focus rule draws the outline and is more specific, so a picked
      // choice with focus would lose its "picked" mark.
      expect(forced(selector)).not.toMatch(/outline:/);
    },
  );

  it("hides the tick of a choice that is not picked, instead of drawing it in a clear color", () => {
    // A contrast theme repaints color: transparent, so the tick would show on every choice.
    const box = all.find((r) => r.prelude === ".choice__box" && r.within.length === 0);
    expect(box?.body).not.toMatch(/color:\s*transparent/);
    const tick = all.find((r) => r.prelude === ".choice__box .icon" && r.within.length === 0);
    expect(tick?.body).toMatch(/visibility:\s*hidden/);
    const on = all.find((r) => r.prelude === ".choice--on .choice__box .icon");
    expect(on?.body).toMatch(/visibility:\s*visible/);
  });

  it.each([".week-chart__bar", ".progress__fill"])(
    "keeps %s visible: a system color it is allowed to keep",
    (selector) => {
      const body = forced(selector);
      expect(body).toMatch(/forced-color-adjust:\s*none/);
      expect(body).toMatch(/background:\s*(CanvasText|Highlight)\b/);
    },
  );

  it("marks the current screen in the bottom bar with a border, not only a fill", () => {
    expect(forced('.bar-item[aria-current="page"]')).toMatch(/border:[^;]*Highlight/);
  });
});
