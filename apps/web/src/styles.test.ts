import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { rules } from "./test/css-rules";

/**
 * Checks on src/styles.css that jsdom cannot make by drawing a page: real-phone details (the
 * notch, sticky hover after a tap, overscroll) and Windows contrast themes. They read the CSS as
 * text, the way src/design/tokens.test.ts does.
 */
const webDir = join(import.meta.dirname, "..");
const css = readFileSync(join(webDir, "src/styles.css"), "utf8");
const html = readFileSync(join(webDir, "index.html"), "utf8");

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
    [".skip-link", "top", "top"],
    [".skip-link", "left", "left"],
  ])("%s pads %s with the %s inset", (selector, property, side) => {
    const rule = all.find((r) => r.prelude === selector && r.within.length === 0);
    const value = new RegExp(`(?:^|;)\\s*${property}:([^;]+)`).exec(rule?.body ?? "")?.[1] ?? "";
    expect(value).toContain(`env(safe-area-inset-${side}`);
  });
});

describe("the bottom bar on a short screen", () => {
  // The short-screen strip sets its own padding; it must keep the insets the base rule has.
  it.each(["bottom", "left", "right"])("keeps the %s inset", (side) => {
    const rule = all.find(
      (r) => r.prelude === ".bottom-bar" && r.within.some((w) => w.includes("max-height: 30rem")),
    );
    const value =
      new RegExp(`(?:^|;)\\s*padding-${side}:([^;]+)`).exec(rule?.body ?? "")?.[1] ?? "";
    expect(value).toContain(`env(safe-area-inset-${side}`);
  });
});

describe("the bottom bar's gap at large text", () => {
  // In rem, the gap doubled with 200% text and left room for one tab per row on a small phone.
  it.each([".bottom-bar", ".bottom-bar ul"])("%s pads in px, not rem", (selector) => {
    const rule = all.find((r) => r.prelude === selector && r.within.length === 0);
    const padding = (rule?.body ?? "")
      .split(";")
      .filter((d) => /^\s*padding(-[a-z]+)?\s*:/.test(d));
    expect(padding.length).toBeGreaterThan(0);
    for (const declaration of padding) expect(declaration).not.toMatch(/rem\b/);
  });
});

// Walkthrough chapter 55. At 200% text on a phone the header took two rows (about 190 px). These
// keep the rules that put it back on one row, and the stacking that a size container changes.
describe("the header at large text", () => {
  const top = (selector: string): string =>
    all
      .filter((r) => r.prelude === selector && r.within.length === 0)
      .map((r) => r.body)
      .join(";");
  const inside = (query: string, selector: string): string =>
    all
      .filter((r) => r.prelude === selector && r.within.some((w) => w.startsWith(query)))
      .map((r) => r.body)
      .join(";");
  const value = (body: string, prop: string): string =>
    new RegExp(`(?:^|;)\\s*${prop}:([^;]+)`).exec(body)?.[1]?.trim() ?? "";
  const STEP_1 = "@container app-header (max-width: 20.5rem)";
  const STEP_2 = "@container app-header (max-width: 18.25rem)";

  it("the header is a size container, so it can ask its own width in the page's rem", () => {
    expect(value(top(".app-header"), "container")).toBe("app-header / inline-size");
  });

  it("the container's stacking context keeps the Draft popover above the page, under the skip link", () => {
    // A size container is a stacking context: the popover's z-index counts only inside it.
    const header = top(".app-header");
    expect(value(header, "position")).toBe("relative");
    const popover = Number(value(top(".draft-popover"), "z-index"));
    const headerZ = Number(value(header, "z-index"));
    expect(headerZ).toBeGreaterThanOrEqual(popover);
    expect(Number(value(top(".skip-link"), "z-index"))).toBeGreaterThan(headerZ);
  });

  it.each([
    [STEP_1, ".draft-badge__word"],
    [STEP_2, ".brand__name"],
  ])("%s hides %s for the eyes only, so the control keeps its name", (query, selector) => {
    const body = inside(query, selector);
    expect(body).toMatch(/clip-path:\s*inset\(50%\)/);
    expect(body).not.toMatch(/display:\s*none|visibility:\s*hidden/);
  });

  it("the second step keeps every header control a 44 px target, in px that do not double", () => {
    for (const selector of [".brand", ".draft-badge", ".app-header .app-header__link"]) {
      const minHeight = /^(\d+)px$/.exec(value(inside(STEP_2, selector), "min-height"))?.[1];
      expect(Number(minHeight), selector).toBeGreaterThanOrEqual(44);
    }
    const minWidth = /^(\d+)px$/.exec(value(inside(STEP_2, ".draft-badge"), "min-width"))?.[1];
    expect(Number(minWidth)).toBeGreaterThanOrEqual(44);
  });

  it("neither step makes the header's words smaller than the page's", () => {
    const steps = all.filter((r) => r.within.some((w) => w.startsWith("@container app-header")));
    expect(steps.length).toBeGreaterThan(0);
    for (const r of steps) expect(r.body, r.prelude).not.toMatch(/font-size|(?:^|;)\s*font:/);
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

// Slim buttons (walkthrough chapter 47). The heights come from the size tokens, and a button
// drawn shorter than --target-min gets an invisible layer that keeps its tap target at 45 px.
// e2e-demo/slim-buttons.spec.ts measures the result in a browser; this keeps the rules in place.
describe("slim buttons keep a full tap target", () => {
  const top = (selector: string): string =>
    all
      .filter((r) => r.prelude === selector && r.within.length === 0)
      .map((r) => r.body)
      .join(";");
  const value = (body: string, prop: string): string =>
    new RegExp(`(?:^|;)\\s*${prop}:([^;]+)`).exec(body)?.[1]?.trim() ?? "";

  it("a button's height is the size token, not a number typed in", () => {
    expect(value(top(".btn"), "min-height")).toBe("var(--control-height)");
    expect(value(top(".btn--large"), "min-height")).toBe("var(--control-height-large)");
  });

  it("the tap layer reaches to --target-min above and below, and paints nothing", () => {
    expect(value(top(".btn"), "position")).toBe("relative");
    const layer = top(".btn::after");
    expect(value(layer, "content")).toBe('""');
    expect(value(layer, "position")).toBe("absolute");
    for (const side of ["top", "bottom"]) {
      expect(value(layer, side)).toBe("min(0px, calc((100% - var(--target-min)) / 2))");
    }
    expect(value(layer, "left")).toBe("0");
    expect(value(layer, "right")).toBe("0");
    expect(layer).not.toMatch(/background|border|box-shadow|pointer-events/);
  });

  it("two block buttons one under the other in a card get room, so their layers cannot meet", () => {
    // The layers reach 2.5 px each way (45 px target, 40 px drawn): touching buttons share 5 px.
    expect(value(top(".card > .btn--block + .btn--block"), "margin-top")).toBe("var(--space-4)");
  });

  it("no other rule takes the layer away or puts it to other use", () => {
    const others = all.filter(
      (r) =>
        /\.btn[\w-]*(?:\[[^\]]*\])?(?::[\w-]+)*::after/.test(r.prelude) &&
        r.prelude !== ".btn::after",
    );
    expect(others.map((r) => r.prelude)).toEqual([]);
  });
});
