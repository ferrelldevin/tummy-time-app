import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { BottomBar } from "./BottomBar";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";
import { contrastRatio } from "../design/contrast";
import { en } from "../strings/en";
import { rules } from "../test/css-rules";

/**
 * The five-tab bar (walkthrough chapter 36). jsdom draws no page, so the layout itself (one row,
 * no overlap, 44 px targets from 320 to 430 px) is checked in a real browser by
 * e2e-demo/nav.spec.ts. These check the words, the timer icon, which tab is current, and the CSS
 * rules that keep "When to call" easy to spot without a red pill or red words.
 */

afterEach(cleanup);

function barAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <BottomBar />
    </MemoryRouter>,
  );
  return screen.getByRole("navigation", { name: en.nav.label });
}

const pathOf = (el: Element | null) => el?.querySelector("path")?.getAttribute("d") ?? null;
const drawn = (name: IconName, filled = false) =>
  pathOf(render(<Icon name={name} filled={filled} />).container);

describe("the nav words", () => {
  it("has a short word for each of the five tabs", () => {
    expect(en.nav).toMatchObject({
      home: "Home",
      lessons: "Lessons",
      timer: "Timer",
      log: "Log",
      whenToCall: "When to call",
    });
  });
});

describe("the timer icon", () => {
  it("draws Phosphor's timer, regular and filled, and the two differ", () => {
    const regular = drawn("timer");
    const filled = drawn("timer", true);
    // Both start with the dial (Phosphor 2.1.1, "timer"); only the regular one has the inner ring.
    expect(regular).toMatch(/^M128,40a96,96,0,1,0,96,96/);
    expect(filled).toMatch(/^M128,40a96,96,0,1,0,96,96/);
    expect(regular).toContain("a80,80,0,1,1,80-80");
    expect(filled).not.toContain("a80,80,0,1,1,80-80");
    expect(regular).not.toBe(filled);
  });

  it("is hidden from screen readers, as every icon is", () => {
    const svg = render(<Icon name="timer" />).container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("which tab is current", () => {
  it.each([
    ["/start-tummy-time", en.nav.timer, "timer"],
    ["/lessons/why-tummy-time", en.nav.lessons, "book"],
    ["/log", en.nav.log, "log"],
    // A real screen under the Log tab (App.tsx: log/add) keeps Log current.
    ["/log/add", en.nav.log, "log"],
    ["/when-to-call", en.nav.whenToCall, "phone"],
    ["/", en.nav.home, "home"],
  ] as const)("on %s, only %s is current, with the filled icon", (path, label, icon) => {
    const nav = barAt(path);
    const current = nav.querySelectorAll('[aria-current="page"]');
    expect(Array.from(current).map((a) => a.textContent)).toEqual([label]);
    expect(pathOf(within(nav).getByRole("link", { name: label }))).toBe(drawn(icon, true));
  });

  it("gives every tab the same parts, and only When to call the red chip's class", () => {
    const nav = barAt("/");
    const calls = nav.querySelectorAll(".bar-item--call");
    expect(Array.from(calls).map((a) => a.textContent)).toEqual([en.nav.whenToCall]);
    for (const a of nav.querySelectorAll("a")) {
      expect(a.querySelectorAll(".bar-item__icon > svg")).toHaveLength(1);
      expect(a.querySelectorAll(".bar-item__label")).toHaveLength(1);
    }
  });
});

describe("the bar's CSS", () => {
  const all = rules(readFileSync(join(import.meta.dirname, "..", "styles.css"), "utf8"));
  /** The declarations for a selector outside any @media or @container block, joined. */
  const base = (selector: string) =>
    all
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
  const CHIP = ".bar-item--call .bar-item__icon";

  it("does not paint When to call as a red pill or in red words", () => {
    // The urgent red sits on the icon chip only; the link and its word look like the other tabs.
    const call = all.filter((r) => r.prelude.includes(".bar-item--call") && r.prelude !== CHIP);
    for (const r of call) expect(r.body, r.prelude).not.toMatch(/--color-urgent/);
    expect(base(CHIP)).toMatch(/background:\s*var\(--color-urgent\)/);
    expect(base(CHIP)).toMatch(/(?:^|;)\s*color:\s*var\(--color-on-urgent\)/);
  });

  it("rings the chip in the bar's own color, so its edge holds on the tinted pill at night", () => {
    expect(base(CHIP)).toMatch(/box-shadow:\s*0 0 0 2px var\(--color-surface\)/);
  });

  it("keeps the tabs in one row, each as wide as its word", () => {
    expect(base(".bottom-bar ul")).toMatch(/flex-wrap:\s*nowrap/);
    expect(base(".bottom-bar li")).toMatch(/flex:\s*1 1 auto/);
    // "anywhere" would let a word such as "Lessons" break inside itself to make room.
    expect(base(".bar-item")).not.toMatch(/overflow-wrap:\s*anywhere/);
  });

  it("asks the bar's own width at large page text, and keeps 44 px targets there", () => {
    expect(base(".bottom-bar")).toMatch(/container:\s*bottom-bar\s*\/\s*inline-size/);
    const large = all.filter((r) => r.within.some((w) => w.startsWith("@container bottom-bar")));
    const body = (selector: string) =>
      large
        .filter((r) => r.prelude === selector)
        .map((r) => r.body)
        .join(";");
    expect(body(".bottom-bar ul")).toMatch(/flex-wrap:\s*wrap/);
    expect(body(".bar-item__icon")).toMatch(/display:\s*none/);
    const minHeight = /min-height:\s*(\d+)px/.exec(body(".bar-item"))?.[1];
    expect(Number(minHeight)).toBeGreaterThanOrEqual(44);
  });

  // Walkthrough chapter 55. A 4rem basis made every tab 128 px wide at 200% text, so a 393 px
  // phone held two tabs a row and the bar took three rows. Each tab as wide as its word packs as
  // many as fit (two rows there), and px sizes keep the padding and gap from doubling.
  it("at large page text, packs as many tabs as fit in a row, with sizes that do not double", () => {
    const large = all.filter((r) => r.within.some((w) => w.startsWith("@container bottom-bar")));
    const body = (selector: string) =>
      large
        .filter((r) => r.prelude === selector)
        .map((r) => r.body)
        .join(";");
    expect(body(".bottom-bar li")).toMatch(/flex:\s*1 1 auto/);
    for (const [selector, prop] of [
      [".bar-item", "padding"],
      [".bottom-bar ul", "gap"],
    ] as const) {
      const value = new RegExp(`(?:^|;)\\s*${prop}:([^;]+)`).exec(body(selector))?.[1] ?? "";
      expect(value, `${selector} ${prop}`).toMatch(/\dpx/);
      expect(value, `${selector} ${prop}`).not.toMatch(/rem\b|var\(--space/);
    }
    // The words keep their size: nothing in the block makes the text smaller than the page's.
    for (const r of large) expect(r.body, r.prelude).not.toMatch(/font-size|(?:^|;)\s*font:/);
  });

  // The red chip is the one mark that "When to call" is urgent. The short-screen strip (a phone
  // on its side) and large page text hide the other icons to save room, but never the chip, and
  // the chip sits beside the word there, so it adds no height.
  it.each([
    ["the short-screen strip", "@media (max-height: 30rem)", ".bar-item"],
    ["large page text", "@container bottom-bar", ".bar-item--call"],
  ] as const)("keeps the red chip, beside the word, in %s", (_, block, row) => {
    const inside = all.filter(
      (r) =>
        r.within.some((w) => w.startsWith(block)) &&
        !r.within.some((w) => w.includes("forced-colors")),
    );
    expect(inside.length, block).toBeGreaterThan(0);
    const body = (selector: string) =>
      inside
        .filter((r) =>
          r.prelude
            .split(",")
            .map((s) => s.trim())
            .includes(selector),
        )
        .map((r) => r.body)
        .join(";");
    // The other icons go...
    expect(body(".bar-item__icon")).toMatch(/display:\s*none/);
    // ...but the chip's own rule, which is more specific, brings it back.
    expect(body(CHIP)).toMatch(/display:\s*grid/);
    expect(body(CHIP)).toMatch(/flex:\s*none/);
    // Nothing in the block hides it again by another selector.
    for (const r of inside) {
      if (/display:\s*none/.test(r.body)) expect(r.prelude, block).not.toMatch(/--call/);
    }
    expect(body(row)).toMatch(/flex-direction:\s*row/);
    // With the icons gone, the current tab gets a ring, which takes no room, and never heavier
    // words, which are wider and would move the tabs on every change of screen.
    const current = body('.bar-item[aria-current="page"]');
    expect(current).toMatch(/box-shadow:\s*inset 0 0 0 2px var\(--color-primary\)/);
    for (const r of inside) expect(r.body, r.prelude).not.toMatch(/font-weight/);
  });

  it("in Windows contrast themes, borders every tab alike, so marking one does not shift them", () => {
    const forced = all.filter((r) => r.within.some((w) => w.includes("forced-colors: active")));
    const body = (selector: string) =>
      forced
        .filter((r) => r.prelude === selector)
        .map((r) => r.body)
        .join(";");
    expect(body(".bar-item")).toMatch(/border:\s*2px solid Canvas/);
    // The current tab's border is as wide as every other tab's; only its color changes.
    const width = (text: string) => /border:\s*(\d+)px solid/.exec(text)?.[1];
    const current = body('.bar-item[aria-current="page"]');
    expect(current).toMatch(/border:\s*2px solid Highlight/);
    expect(width(current)).toBe(width(body(".bar-item")));
    expect(current).not.toMatch(/border-width|padding/);
    // The side padding gives the 2 px back, so the tabs are no wider than without the theme.
    expect(body(".bar-item")).toMatch(/padding-inline:\s*calc\(var\(--space-1\) - 2px\)/);
    expect(base(".bar-item")).toMatch(/padding:\s*var\(--space-2\) var\(--space-1\)/);
  });
});

describe("the chip's colors", () => {
  const tokens = readFileSync(join(import.meta.dirname, "..", "design", "tokens.css"), "utf8");
  const NIGHT = "@media (prefers-color-scheme: dark)";
  const read = (text: string): Record<string, string> => {
    const found: Record<string, string> = {};
    for (const m of text.matchAll(/(--color-[a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
      if (m[1] && m[2]) found[m[1]] = m[2];
    }
    return found;
  };
  const day = read(tokens.slice(0, tokens.indexOf(NIGHT)));
  const night = { ...day, ...read(tokens.slice(tokens.indexOf(NIGHT))) };

  it.each([
    ["day", day],
    ["night", night],
  ] as const)("%s: the red chip shows on the bar, the white phone on the chip (3:1)", (_, c) => {
    const ratio = (a: string, b: string) => {
      const x = c[a];
      const y = c[b];
      if (!x || !y) throw new Error(`Missing token: ${a} or ${b}`);
      return contrastRatio(x, y);
    };
    // Non-text contrast (WCAG 1.4.11): the chip against the bar, or against its ring on the pill.
    expect(ratio("--color-urgent", "--color-surface")).toBeGreaterThanOrEqual(3);
    expect(ratio("--color-on-urgent", "--color-urgent")).toBeGreaterThanOrEqual(3);
  });

  it.each([
    ["day", day],
    ["night", night],
  ] as const)(
    "%s: the current tab's ring shows on the bar and on the tinted pill (3:1)",
    (_, c) => {
      const ring = c["--color-primary"];
      const bar = c["--color-surface"];
      const pill = c["--color-teal-soft"];
      if (!ring || !bar || !pill) throw new Error("Missing a color token");
      expect(contrastRatio(ring, bar)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(ring, pill)).toBeGreaterThanOrEqual(3);
    },
  );
});
