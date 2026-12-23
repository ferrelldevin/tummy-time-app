import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { doubleTextSize, sidewaysOverflow } from "../e2e/layout";

/**
 * The five-tab bottom bar, measured in a real browser (walkthrough chapter 36). The bar was once
 * restyled with nothing comparing it to the design studio or measuring it on a phone, and a wide
 * red "When to call" pill threw it off balance. These checks read the boxes the browser drew.
 *
 * Each project in playwright.demo.config.ts checks its own size (320, 393 and 430 px wide). One
 * test also walks the common phone sizes 360 x 780, 390 x 844 and 430 x 932, and one turns the
 * phone on its side (568 x 320 and 851 x 393), where the bar becomes a slim strip.
 */

const TABS = ["Home", "Lessons", "Timer", "Log", "When to call"] as const;
/**
 * Each tab's screen, by its heading, and the tab marked as current there. Signed out in the demo,
 * Log sends you on to Welcome (its own address, /welcome), so no tab is marked there.
 */
const SCREENS = [
  ["Home", "TeleTummy", ["Home"]],
  ["Lessons", "Lessons", ["Lessons"]],
  ["Timer", "Start tummy time", ["Timer"]],
  ["Log", "Welcome", []],
  ["When to call", "When to call", ["When to call"]],
] as const;

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}
interface BarMeasure {
  texts: string[];
  hrefs: string[];
  current: string[];
  links: Box[];
  /** Lines each label takes: its height over its line height, rounded. */
  lines: number[];
  /** Each tab's icon box; a hidden icon has no size. */
  icons: Box[];
  /** Each tab's word. */
  labels: Box[];
  pill: Box;
  bar: Box;
  barPaddingBottom: number;
  viewport: { width: number; height: number };
}

function measureBar(page: Page): Promise<BarMeasure> {
  return page.evaluate(() => {
    const box = (el: Element): Box => {
      const r = el.getBoundingClientRect();
      return {
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      };
    };
    const nav = document.querySelector('nav[aria-label="Main"]');
    const pill = nav?.querySelector("ul");
    if (!nav || !pill) throw new Error("no Main navigation");
    const links = Array.from(nav.querySelectorAll("a"));
    return {
      texts: links.map((a) => a.textContent.trim()),
      hrefs: links.map((a) => new URL(a.href).pathname),
      current: links
        .filter((a) => a.getAttribute("aria-current") === "page")
        .map((a) => a.textContent.trim()),
      links: links.map(box),
      lines: links.map((a) => {
        const label = a.querySelector(".bar-item__label");
        if (!label) return 0;
        const lineHeight = Number.parseFloat(getComputedStyle(label).lineHeight);
        return Math.round(label.getBoundingClientRect().height / lineHeight);
      }),
      icons: links.map((a) => {
        const icon = a.querySelector(".bar-item__icon");
        if (!icon) throw new Error("a tab with no icon box");
        return box(icon);
      }),
      labels: links.map((a) => {
        const label = a.querySelector(".bar-item__label");
        if (!label) throw new Error("a tab with no word");
        return box(label);
      }),
      pill: box(pill),
      bar: box(nav),
      barPaddingBottom: Number.parseFloat(getComputedStyle(nav).paddingBottom),
      viewport: { width: document.documentElement.clientWidth, height: window.innerHeight },
    };
  });
}

/** The checks that hold at every size and text size. */
function expectSound(m: BarMeasure, where: string) {
  const half = 0.5;
  expect(m.texts, where).toEqual([...TABS]);
  expect(m.hrefs, where).toEqual(["/", "/lessons", "/start-tummy-time", "/log", "/when-to-call"]);
  m.links.forEach((a, i) => {
    const name = `${where}: ${TABS[i] ?? ""}`;
    // A finger-sized target (our rule, 44 px; WCAG 2.2 asks 24).
    expect(a.width, name).toBeGreaterThanOrEqual(44);
    expect(a.height, name).toBeGreaterThanOrEqual(44);
    // Inside the pill, and so on the screen.
    expect(a.left, name).toBeGreaterThanOrEqual(m.pill.left - half);
    expect(a.right, name).toBeLessThanOrEqual(m.pill.right + half);
    expect(a.top, name).toBeGreaterThanOrEqual(m.pill.top - half);
    expect(a.bottom, name).toBeLessThanOrEqual(m.pill.bottom + half);
    // No two tabs share any space.
    m.links.slice(i + 1).forEach((b, j) => {
      const apart =
        a.right <= b.left + half ||
        b.right <= a.left + half ||
        a.bottom <= b.top + half ||
        b.bottom <= a.top + half;
      expect(apart, `${name} overlaps ${TABS[i + 1 + j] ?? ""}`).toBe(true);
    });
  });
  expect(m.pill.left, where).toBeGreaterThanOrEqual(-half);
  expect(m.pill.right, where).toBeLessThanOrEqual(m.viewport.width + half);
  // The pill ends above the bar's own bottom gap, which holds the safe-area inset, and the bar
  // ends at the screen's bottom edge, not below it.
  expect(m.pill.bottom, where).toBeLessThanOrEqual(m.bar.bottom - m.barPaddingBottom + half);
  expect(m.bar.bottom, where).toBeLessThanOrEqual(m.viewport.height + half);
}

/**
 * The red chip is the one mark that "When to call" is urgent, so it shows at every size. Where the
 * bar hides the other icons (a phone on its side, large text), the chip sits beside the word.
 */
function expectChip(m: BarMeasure, where: string, beside: boolean) {
  const i = TABS.indexOf("When to call");
  const chip = m.icons[i];
  const word = m.labels[i];
  if (!chip || !word) throw new Error("no When to call tab");
  expect(chip.width, `${where}: the red chip shows`).toBeGreaterThan(0);
  expect(chip.height, `${where}: the red chip shows`).toBeGreaterThan(0);
  if (beside) {
    expect(chip.right, `${where}: the chip is left of the word`).toBeLessThanOrEqual(
      word.left + 0.5,
    );
    // Side by side: the chip and the word share some of the same height.
    expect(chip.top, `${where}: the chip is beside the word`).toBeLessThan(word.bottom);
    expect(chip.bottom, `${where}: the chip is beside the word`).toBeGreaterThan(word.top);
    // The other icons are the ones that make way.
    m.icons.forEach((icon, j) => {
      if (j !== i) expect(icon.width, `${where}: ${TABS[j] ?? ""} icon hidden`).toBe(0);
    });
  }
}

/**
 * The bar is the same height on every screen: marking the current tab must not reflow the tabs
 * (heavier words on the current tab once pushed a tab to a new row on one screen only).
 */
function expectSteady(heights: number[], where: string) {
  const first = heights[0] ?? 0;
  heights.forEach((h, i) => {
    expect(Math.abs(h - first), `${where}: bar height on ${SCREENS[i]?.[0] ?? ""}`).toBeLessThan(1);
  });
}

/**
 * How many px the five tabs could still lose before a word must wrap: the pill's inside width
 * less the gaps and each tab at its natural (one-line) width. Read by letting the tabs take their
 * natural width for a moment, then putting them back.
 */
function spareWidth(page: Page): Promise<number> {
  return page.evaluate(() => {
    const ul = document.querySelector('nav[aria-label="Main"] ul');
    if (!ul) throw new Error("no Main navigation");
    const items = Array.from(ul.querySelectorAll<HTMLElement>("li, a"));
    for (const el of items) el.style.setProperty("flex", "0 0 auto");
    const lis = Array.from(ul.querySelectorAll("li"));
    const css = getComputedStyle(ul);
    const inside =
      ul.clientWidth - Number.parseFloat(css.paddingLeft) - Number.parseFloat(css.paddingRight);
    const gaps = Number.parseFloat(css.columnGap) * (lis.length - 1);
    const tabs = lis.reduce((sum, li) => sum + li.getBoundingClientRect().width, 0);
    for (const el of items) el.style.removeProperty("flex");
    return inside - gaps - tabs;
  });
}

/** The studio's look at ordinary text size: one row of five, same height, words on one line. */
function expectOneRow(m: BarMeasure, where: string) {
  const first = m.links[0];
  if (!first) throw new Error("no links");
  for (const [i, a] of m.links.entries()) {
    const name = `${where}: ${TABS[i] ?? ""}`;
    expect(Math.abs(a.top - first.top), `${name} is in the same row`).toBeLessThanOrEqual(1);
    expect(Math.abs(a.height - first.height), `${name} is as tall as Home`).toBeLessThanOrEqual(1);
    // From 360 px wide, every word is on one line. Narrower (the 320 px phone), "When to call"
    // alone may take two.
    const most = m.viewport.width >= 360 || TABS[i] !== "When to call" ? 1 : 2;
    expect(m.lines[i], `${name}: lines of text`).toBeLessThanOrEqual(most);
  }
}

async function openTab(page: Page, name: string, heading: string) {
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
  // Measure with the app's own font, not the fallback drawn before it loads.
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

test("the bottom bar: five tabs, timer in the middle, one balanced row on every main screen", async ({
  page,
}) => {
  await page.goto("/");
  for (const [name, heading, current] of SCREENS) {
    await openTab(page, name, heading);
    const m = await measureBar(page);
    const where = `${String(m.viewport.width)} px, ${name}`;
    expectSound(m, where);
    expectOneRow(m, where);
    expectChip(m, where, false);
    expect(m.current, where).toEqual([...current]);
    expect(await sidewaysOverflow(page), where).toBeLessThanOrEqual(0);
  }
});

test("the bottom bar at 360 x 780, 390 x 844 and 430 x 932", async ({ page }, testInfo) => {
  // The sizes are set here, so one project is enough; the others would repeat the same pages.
  test.skip(testInfo.project.name !== "android", "runs once, in the android project");
  await page.goto("/");
  for (const [width, height] of [
    [360, 780],
    [390, 844],
    [430, 932],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const [name, heading, current] of SCREENS) {
      await openTab(page, name, heading);
      const m = await measureBar(page);
      const where = `${String(width)} x ${String(height)}, ${name}`;
      expect(m.viewport.width, where).toBe(width);
      expectSound(m, where);
      expectOneRow(m, where);
      expectChip(m, where, false);
      expect(m.current, where).toEqual([...current]);
      expect(await sidewaysOverflow(page), where).toBeLessThanOrEqual(0);
    }
    // For the review: the room left in the row before "When to call" would wrap.
    const spare = await spareWidth(page);
    console.log(`${String(width)} x ${String(height)}: ${spare.toFixed(1)} px to spare in the row`);
    expect(spare, `${String(width)} px: the five words fit in one row`).toBeGreaterThanOrEqual(0);
  }
});

test("on a phone on its side, the slim strip keeps the red chip beside When to call", async ({
  page,
}, testInfo) => {
  // A short screen (under 30rem tall) turns the pill into a strip along the edge, which hides the
  // other icons. The sizes are set here, so one project is enough.
  test.skip(testInfo.project.name !== "android", "runs once, in the android project");
  await page.goto("/");
  for (const [width, height] of [
    [568, 320],
    [851, 393],
  ] as const) {
    await page.setViewportSize({ width, height });
    const heights: number[] = [];
    for (const [name, heading, current] of SCREENS) {
      await openTab(page, name, heading);
      const m = await measureBar(page);
      const where = `${String(width)} x ${String(height)}, ${name}`;
      expectSound(m, where);
      expectOneRow(m, where);
      expectChip(m, where, true);
      expect(m.current, where).toEqual([...current]);
      expect(await sidewaysOverflow(page), where).toBeLessThanOrEqual(0);
      heights.push(m.bar.height);
    }
    expectSteady(heights, `${String(width)} x ${String(height)}`);
  }
});

test("at 200% text the bar wraps into as few rows as fit, and still nothing overlaps or leaves the screen", async ({
  page,
}) => {
  await page.goto("/");
  await doubleTextSize(page);
  const heights: number[] = [];
  for (const [name, heading, current] of SCREENS) {
    await openTab(page, name, heading);
    const m = await measureBar(page);
    const where = `${String(m.viewport.width)} px at 200% text, ${name}`;
    expectSound(m, where);
    expectChip(m, where, true);
    expect(m.current, where).toEqual([...current]);
    expect(await sidewaysOverflow(page), where).toBeLessThanOrEqual(0);
    // The bar may grow with the text, but never past a third of the screen's height, so the
    // screen above it keeps most of the room (WCAG 1.4.10).
    console.log(
      `${where}: bar ${String(Math.round(m.bar.height))} of ${String(m.viewport.height)} px`,
    );
    expect(m.bar.height, `${where}: bar height`).toBeLessThanOrEqual(m.viewport.height / 3);
    // Each tab is as wide as its word, so a row holds as many as fit (walkthrough chapter 55):
    // from 390 px wide that is two rows at most. A 4rem basis once made it three.
    if (m.viewport.width >= 390) {
      const rows = new Set(m.links.map((a) => Math.round(a.top)));
      expect(rows.size, `${where}: rows of tabs`).toBeLessThanOrEqual(2);
    }
    heights.push(m.bar.height);
  }
  expectSteady(heights, "200% text");
});
