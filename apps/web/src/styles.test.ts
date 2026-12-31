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
// drawn shorter than --target-min gets an invisible layer that keeps its tap target at 48 px.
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
    // The layers reach 4 px each way (48 px target, 40 px drawn): touching buttons share 8 px.
    expect(value(top(".card > .btn--block + .btn--block"), "margin-top")).toBe("var(--space-4)");
  });

  it("button groups that wrap keep --button-stack-gap between rows, so wrapped layers cannot meet", () => {
    const tokens = readFileSync(join(webDir, "src/design/tokens.css"), "utf8");
    const rem = (name: string): number =>
      Number(new RegExp(`--${name}:\\s*([\\d.]+)rem`).exec(tokens)?.[1] ?? Number.NaN);
    expect(tokens).toMatch(
      /--button-stack-gap:\s*calc\(var\(--target-min\) - var\(--control-height\)\)/,
    );
    const stackGap = rem("target-min") - rem("control-height");
    const rowGap = (body: string): number => {
      const raw = value(body, "row-gap") || (value(body, "gap").split(/\s+/)[0] ?? "0");
      if (raw === "var(--button-stack-gap)") return stackGap;
      const space = /^var\(--(space-\d)\)$/.exec(raw);
      return space?.[1] ? rem(space[1]) : Number.NaN;
    };
    // Every flex group whose buttons can wrap onto a second row (a small phone, large text).
    const groups = [
      ".button-row",
      ".dialog__actions--pair",
      ".log-more",
      ".log-notice",
      ".week-chart__nav",
      ".install-card__actions",
      ".install-guide__offer",
      ".baby-row__actions",
    ];
    for (const g of groups) {
      expect(value(top(g), "flex-wrap"), g).toBe("wrap");
      expect(rowGap(top(g)), g).toBeGreaterThanOrEqual(stackGap);
    }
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

// The design studio keeps capsules for the floating tab bar, the current lesson dot and round
// icon buttons. Buttons and the lesson-done bar take its control corner, 0.75 x the 21 px card
// corner = 16 px (--radius-1); small labels take 8 px (--radius-0). See docs/design/README.md.
describe("corners follow the design studio: capsules only where the studio keeps them", () => {
  // Every top-level rule for the selector that sets a corner, so a later duplicate is seen too.
  const radiusOf = (selector: string): string => {
    const values = all
      .filter((r) => r.prelude === selector && r.within.length === 0)
      .map((r) => /(?:^|;)\s*border-radius:\s*([^;]+)/.exec(r.body)?.[1]?.trim())
      .filter((v): v is string => v !== undefined);
    return [...new Set(values)].join(" | ");
  };

  it.each([".btn", ".app-header__worried", ".done-toast", ".install-tabs"])(
    "%s uses the 16 px control corner",
    (selector) => {
      expect(radiusOf(selector)).toBe("var(--radius-1)");
    },
  );

  it.each([
    ".chip",
    ".tag",
    ".draft-badge",
    ".lesson-hero__meta > span:first-child",
    ".install-key",
  ])("%s uses the 8 px small-part corner", (selector) => {
    expect(radiusOf(selector)).toBe("var(--radius-0)");
  });

  it("a tab inside the install switcher sits inside its corner (16 px less the 4 px padding)", () => {
    expect(radiusOf(".install-tabs__tab")).toBe("calc(var(--radius-1) - 0.25rem)");
  });
});

describe("the header row", () => {
  it("draws Worried? in soft red words on the soft red tint, never the urgent red", () => {
    const worried = all.find((r) => r.prelude === ".app-header__worried");
    expect(worried?.body).toContain("background: var(--color-danger-bg)");
    expect(worried?.body).toMatch(/(?:^|;)\s*color: var\(--color-danger\)/);
    expect(worried?.body).not.toContain("--color-urgent");
    expect(worried?.body).toContain("min-height: var(--target-min)");
  });

  it("under 360 px keeps the row whole: the app name leaves sight but stays the link's name", () => {
    const narrow = all.filter((r) =>
      r.within.some((w) => w.startsWith("@media (max-width: 22.4375rem)")),
    );
    const name = narrow.find((r) => r.prelude === ".brand__name")?.body ?? "";
    // Hidden from sight only: display none or visibility hidden would take the name from the link.
    expect(name).toContain("clip-path: inset(50%)");
    expect(name).not.toMatch(/display:\s*none|visibility:\s*hidden/);
    // With only the 36 px mark left, the logo link is still a full-size target.
    expect(all.find((r) => r.prelude === ".brand" && r.within.length === 0)?.body).toContain(
      "min-width: var(--target-min)",
    );
    expect(narrow.find((r) => r.prelude === ".app-header__worried")?.body).toContain(
      "padding: 0 var(--space-3)",
    );
  });

  it("lets the right side wrap, so a wide fallback font at 200% text cannot push the page sideways", () => {
    const end = all.find((r) => r.prelude === ".app-header__end" && r.within.length === 0)?.body;
    expect(end).toContain("flex-wrap: wrap");
    expect(end).toContain("max-width: 100%");
  });

  it("makes the round button a full-size round target", () => {
    const round = all.find((r) => r.prelude === ".app-header__account");
    expect(round?.body).toContain("width: var(--target-min)");
    expect(round?.body).toContain("height: var(--target-min)");
    expect(round?.body).toContain("border-radius: 50%");
  });
});

describe("focus rings", () => {
  it("draws no ring on text the app moves focus to, and keeps one on everything that can be pressed", () => {
    const noRing = all.find((r) => r.prelude.includes('[tabindex="-1"]:focus'));
    expect(noRing?.prelude).toBe(':where(h1, h2, h3, p, legend)[tabindex="-1"]:focus');
    expect(noRing?.body).toContain("outline: none");
    // No later rule draws the ring back on a heading or a legend.
    const back = all.filter(
      (r) =>
        r.prelude.includes(":focus") &&
        /heading|title|\bh[1-3]\b|legend/.test(r.prelude) &&
        /outline:(?!\s*none)/.test(r.body),
    );
    expect(back.map((r) => r.prelude)).toEqual([]);
    const ring = all.find((r) => r.prelude === ":focus-visible");
    expect(ring?.body).toContain("outline: var(--focus-width) solid var(--color-focus)");
  });

  it("gives the first short line the same room as the gap between lines", () => {
    const first = all.find(
      (r) =>
        r.prelude.replace(/\s+/g, " ") ===
        ".safety-line + .lesson-lines, .screen-photo + .lesson-lines",
    );
    expect(first?.body).toContain("margin-top: var(--space-5)");
  });
});

describe("the video poster", () => {
  it("keeps the play mark in a corner, off the middle of the picture", () => {
    const play = all.find((r) => r.prelude === ".video-slot__play");
    expect(play?.body).toContain("left: var(--space-3)");
    expect(play?.body).toContain("bottom: var(--space-3)");
    expect(play?.body).not.toContain("inset: 0");
  });
});
