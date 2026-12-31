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
import { planStore } from "../plan/store";
import { TIMER_OPENS_AFTER } from "../plan/timer-lock";

/**
 * The three-tab bar, Home, Timer and Lessons (Devin's pick, Dec 30; walkthrough chapter 71). jsdom
 * draws no page, so the layout itself (one row, no overlap, 44 px targets from 320 to 430 px) is
 * checked in a real browser by e2e-demo/nav.spec.ts. These check the words, the timer icon, which
 * tab is current (the log lives inside the Timer), the Timer tab's lock before the first lesson,
 * and the CSS rules behind them. When to call is one tap away through "Worried?" in the header.
 */

afterEach(() => {
  cleanup();
  planStore.clear();
});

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
  it("has a short word for each of the three tabs, and says why the Timer is locked", () => {
    expect(en.nav).toMatchObject({
      home: "Home",
      timer: "Timer",
      lessons: "Lessons",
      timerLocked: "opens after the first lesson",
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
    // The log lives inside the Timer (Dec 30), so its screens keep the Timer tab current.
    ["/log", en.nav.timer, "timer"],
    ["/log/add", en.nav.timer, "timer"],
    ["/", en.nav.home, "home"],
  ] as const)("on %s, only %s is current, with the filled icon", (path, label, icon) => {
    const nav = barAt(path);
    const current = nav.querySelectorAll('[aria-current="page"]');
    expect(Array.from(current).map((a) => a.textContent)).toEqual([label]);
    expect(pathOf(within(nav).getByRole("link", { name: label }))).toBe(drawn(icon, true));
  });

  it("marks no tab on a screen that belongs to none, such as When to call", () => {
    const nav = barAt("/when-to-call");
    expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(0);
  });

  it("gives every tab the same parts", () => {
    const nav = barAt("/");
    for (const a of nav.querySelectorAll("a")) {
      expect(a.querySelectorAll(".bar-item__icon > svg")).toHaveLength(1);
      expect(a.querySelectorAll(".bar-item__label")).toHaveLength(1);
    }
  });
});

describe("the Timer tab's lock", () => {
  it("before the first lesson: a small lock on the icon, named Timer, described as locked", () => {
    const nav = barAt("/");
    const timer = within(nav).getByRole("link", { name: en.nav.timer });
    expect(timer.querySelectorAll(".bar-item__lock svg")).toHaveLength(1);
    expect(timer.querySelector(".bar-item__lock")?.getAttribute("aria-hidden")).toBe("true");
    const note = document.getElementById(timer.getAttribute("aria-describedby") ?? "");
    expect(note?.textContent).toBe(en.nav.timerLocked);
    // The words are the tab's description, not part of its name.
    expect(timer.contains(note)).toBe(false);
    // Hidden, so a screen reader stepping through the page does not read them a second time.
    expect(note?.hidden).toBe(true);
  });

  it("after the first lesson: no lock and no description", () => {
    planStore.markDone(TIMER_OPENS_AFTER);
    const nav = barAt("/");
    const timer = within(nav).getByRole("link", { name: en.nav.timer });
    expect(timer.querySelector(".bar-item__lock")).toBeNull();
    expect(timer.hasAttribute("aria-describedby")).toBe(false);
    expect(within(nav).queryByText(en.nav.timerLocked)).toBeNull();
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
  it("keeps the tabs in one row, all three the same width", () => {
    expect(base(".bottom-bar ul")).toMatch(/flex-wrap:\s*nowrap/);
    expect(base(".bottom-bar li")).toMatch(/flex:\s*1 1 0/);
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

  it("in the short-screen strip, hides the icons and rings the current tab", () => {
    const strip = all.filter(
      (r) =>
        r.within.some((w) => w.startsWith("@media (max-height: 30rem)")) &&
        !r.within.some((w) => w.includes("forced-colors")),
    );
    const body = (selector: string) =>
      strip
        .filter((r) => r.prelude === selector)
        .map((r) => r.body)
        .join(";");
    expect(body(".bar-item__icon")).toMatch(/display:\s*none/);
    expect(body('.bar-item[aria-current="page"]')).toMatch(
      /box-shadow:\s*inset 0 0 0 2px var\(--color-primary\)/,
    );
  });

  // The lock is what says the timer is not open yet. The short-screen strip (a phone on its side)
  // and large page text hide the other icons to save room, but never the lock, and it sits beside
  // the word there, so it adds no height.
  it.each([
    ["the short-screen strip", "@media (max-height: 30rem)"],
    ["large page text", "@container bottom-bar"],
  ] as const)("keeps the lock, beside the word, in %s", (_, block) => {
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
    // ...but the locked tab's icon box, which is more specific (two classes), comes back with only
    // the lock, wherever its rule stands in the block.
    expect(body(".bar-item__icon.bar-item__icon--locked")).toMatch(/display:\s*grid/);
    expect(body(".bar-item__icon.bar-item__icon--locked > .icon")).toMatch(/display:\s*none/);
    expect(body(".bar-item__lock")).toMatch(/position:\s*static/);
    // Nothing in the block hides the lock again by another selector.
    for (const r of inside) {
      if (/display:\s*none/.test(r.body)) {
        expect(r.prelude, block).not.toMatch(/__lock\b|--locked(?! > \.icon)/);
      }
    }
    expect(body(".bar-item--locked")).toMatch(/flex-direction:\s*row/);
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
    // The lock's ring is a box-shadow, which these themes drop: it gets a border instead.
    expect(body(".bar-item__lock")).toMatch(/border:\s*1px solid CanvasText/);
  });
});

describe("the bar's and the header's colors", () => {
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
  const ratioIn = (c: Record<string, string>) => (a: string, b: string) => {
    const x = c[a];
    const y = c[b];
    if (!x || !y) throw new Error(`Missing token: ${a} or ${b}`);
    return contrastRatio(x, y);
  };

  it.each([
    ["day", day],
    ["night", night],
  ] as const)(
    "%s: the Timer tab's lock shows on the bar and its drawing on the badge (3:1)",
    (_, c) => {
      const ratio = ratioIn(c);
      expect(ratio("--color-text-muted", "--color-surface")).toBeGreaterThanOrEqual(3);
      expect(ratio("--color-text-muted", "--color-teal-soft")).toBeGreaterThanOrEqual(3);
    },
  );

  it.each([
    ["day", day],
    ["night", night],
  ] as const)("%s: the Worried? words are text on their pill (4.5:1)", (_, c) => {
    expect(ratioIn(c)("--color-danger", "--color-danger-bg")).toBeGreaterThanOrEqual(4.5);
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
