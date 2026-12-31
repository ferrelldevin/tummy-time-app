import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { doubleTextSize, sidewaysOverflow } from "../e2e/layout";
import { openTheTimer } from "../e2e/timer-helpers";

/**
 * The three-tab bottom bar (Home, Timer, Lessons; Devin's pick, Dec 30), measured in a real
 * browser (walkthrough chapter 36). The bar was once restyled with nothing comparing it to the
 * design studio or measuring it on a phone, and it was thrown off balance. These checks read the
 * boxes the browser drew. When to call is no longer a tab: it is "Worried?" in the header.
 *
 * Each project in playwright.demo.config.ts checks its own size (320, 393 and 430 px wide). One
 * test also walks the common phone sizes 360 x 780, 390 x 844 and 430 x 932, and one turns the
 * phone on its side (568 x 320 and 851 x 393), where the bar becomes a slim strip.
 */

const TABS = ["Home", "Timer", "Lessons"] as const;
type TabName = (typeof TABS)[number];

/**
 * Each main screen, how a person gets there, its heading, and the tab marked as current there.
 * - The tabs' own screens, by their tabs. Before the first lesson the Timer tab opens the locked
 *   timer screen, whose heading is still "Start tummy time" (ADR 0024).
 * - When to call, from the header's "Worried?": the bar is on that screen too, with no tab marked.
 * The Log, which keeps the Timer tab marked, has its own test below: signed out it has no way in
 * (no Log tab, and the signed-out timer has no link to it), and the demo opens Home for any typed
 * address, so it is reached by signing in to the sample family.
 */
type Way = TabName | "Worried";
const SCREENS: readonly (readonly [Way, string, readonly TabName[]])[] = [
  ["Home", "TeleTummy", ["Home"]],
  ["Timer", "Start tummy time", ["Timer"]],
  ["Lessons", "Lessons", ["Lessons"]],
  ["Worried", "When to call", []],
];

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
  /** Each tab's drawing; a hidden one has no size. */
  icons: Box[];
  /** Each tab's word. */
  labels: Box[];
  /** Each tab's lock badge, or null where the tab has none. A hidden badge has no size. */
  locks: (Box | null)[];
  /** The red "When to call" chips of the old bar, anywhere in the bar. */
  chips: number;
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
      // The drawing itself, not its box: the locked Timer tab's box stays to hold the lock where
      // the drawings hide.
      icons: links.map((a) => {
        const icon = a.querySelector(".bar-item__icon > .icon");
        if (!icon) throw new Error("a tab with no icon");
        return box(icon);
      }),
      labels: links.map((a) => {
        const label = a.querySelector(".bar-item__label");
        if (!label) throw new Error("a tab with no word");
        return box(label);
      }),
      locks: links.map((a) => {
        const lock = a.querySelector(".bar-item__lock");
        return lock ? box(lock) : null;
      }),
      chips: nav.querySelectorAll(".bar-item--call").length,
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
  expect(m.hrefs, where).toEqual(["/", "/start-tummy-time", "/lessons"]);
  // The old red "When to call" chip is gone, with its tab.
  expect(m.chips, `${where}: no red chip`).toBe(0);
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
 * The Timer tab's lock (ADR 0024), before lesson 1a is done: only the Timer tab has one, and it
 * always shows, wholly inside the Timer tab's box, so it never reaches into Home or Lessons. Where
 * the bar hides its icons (a phone on its side, large text), the lock stays, beside the word.
 */
/**
 * Where the drawings hide (a phone on its side, large text), the lock stays, left of the Timer
 * word and on the same line, so it adds no height; every drawing makes way.
 */
function expectLockBeside(m: BarMeasure, where: string) {
  const t = TABS.indexOf("Timer");
  const lock = m.locks[t];
  const word = m.labels[t];
  if (!lock || !word) throw new Error(`${where}: no lock or word on the Timer tab`);
  expect(lock.right, `${where}: the lock is left of the word`).toBeLessThanOrEqual(word.left + 0.5);
  expect(lock.top, `${where}: the lock is beside the word`).toBeLessThan(word.bottom);
  expect(lock.bottom, `${where}: the lock is beside the word`).toBeGreaterThan(word.top);
  expectIcons(m, where, false);
}

function expectLock(m: BarMeasure, where: string) {
  const half = 0.5;
  const t = TABS.indexOf("Timer");
  m.locks.forEach((lock, i) => {
    if (i !== t) expect(lock, `${where}: ${TABS[i] ?? ""} has no lock`).toBeNull();
  });
  const lock = m.locks[t];
  const tab = m.links[t];
  if (!lock || !tab) throw new Error(`${where}: no lock on the Timer tab`);
  const inside = `${where}: the lock is inside the Timer tab`;
  expect(lock.width, `${where}: the lock shows`).toBeGreaterThan(0);
  expect(lock.height, `${where}: the lock shows`).toBeGreaterThan(0);
  expect(lock.left, inside).toBeGreaterThanOrEqual(tab.left - half);
  expect(lock.right, inside).toBeLessThanOrEqual(tab.right + half);
  expect(lock.top, inside).toBeGreaterThanOrEqual(tab.top - half);
  expect(lock.bottom, inside).toBeLessThanOrEqual(tab.bottom + half);
}

/**
 * What a screen reader hears for the Timer tab while it is locked: its name stays "Timer" (what
 * voice control users say), and the lock is its description. The badge itself is hidden from them.
 */
async function expectLockWords(page: Page) {
  const timer = page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Timer", exact: true });
  await expect(timer).toHaveAccessibleName("Timer");
  await expect(timer).toHaveAccessibleDescription("opens after the first lesson");
  await expect(timer.locator(".bar-item__lock")).toHaveAttribute("aria-hidden", "true");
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
 * How many px the widest tab has to spare in its equal share of the row before its word must
 * wrap: the pill's inside width less the gaps, shared by three, less the widest tab at its natural
 * (one-line) width. Read by letting the tabs take their natural width for a moment, then putting
 * them back.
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
    const widest = Math.max(...lis.map((li) => li.getBoundingClientRect().width));
    for (const el of items) el.style.removeProperty("flex");
    return (inside - gaps) / lis.length - widest;
  });
}

/**
 * The studio's look at ordinary text size: one row of three, all the same width and height (they
 * share the row evenly), every word on one line.
 */
function expectOneRow(m: BarMeasure, where: string) {
  const first = m.links[0];
  if (!first) throw new Error("no links");
  for (const [i, a] of m.links.entries()) {
    const name = `${where}: ${TABS[i] ?? ""}`;
    expect(Math.abs(a.top - first.top), `${name} is in the same row`).toBeLessThanOrEqual(1);
    expect(Math.abs(a.height - first.height), `${name} is as tall as Home`).toBeLessThanOrEqual(1);
    expect(Math.abs(a.width - first.width), `${name} is as wide as Home`).toBeLessThanOrEqual(1);
    expect(m.lines[i], `${name}: lines of text`).toBeLessThanOrEqual(1);
  }
}

/** Every tab's icon shows (the pill), or none does (the slim strip). */
function expectIcons(m: BarMeasure, where: string, shown: boolean) {
  m.icons.forEach((icon, i) => {
    const name = `${where}: ${TABS[i] ?? ""} icon`;
    if (shown) expect(icon.width, `${name} shows`).toBeGreaterThan(0);
    else expect(icon.width, `${name} hidden`).toBe(0);
  });
}

/** Goes to a screen as a person would, by a tap, then waits for its heading. */
async function openScreen(page: Page, way: Way, heading: string): Promise<void> {
  if (way === "Worried") {
    await page
      .getByRole("banner")
      .getByRole("link", { name: /^Worried\?/ })
      .click();
  } else {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: way }).click();
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
  // Measure with the app's own font, not the fallback drawn before it loads.
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

test("the bottom bar: three equal tabs, timer in the middle, one balanced row on every main screen", async ({
  page,
}) => {
  await page.goto("/");
  for (const [way, heading, current] of SCREENS) {
    await openScreen(page, way, heading);
    const m = await measureBar(page);
    const where = `${String(m.viewport.width)} px, ${way}`;
    expectSound(m, where);
    expectOneRow(m, where);
    expectIcons(m, where, true);
    expectLock(m, where);
    expect(m.current, where).toEqual([...current]);
    expect(await sidewaysOverflow(page), where).toBeLessThanOrEqual(0);
  }
  await expectLockWords(page);
});

test("after the first lesson the Timer tab has no lock and no lock words", async ({ page }) => {
  await page.goto("/");
  await openTheTimer(page);
  for (const [way, heading, current] of SCREENS) {
    await openScreen(page, way, heading);
    const m = await measureBar(page);
    const where = `${String(m.viewport.width)} px, timer open, ${way}`;
    expectSound(m, where);
    expectOneRow(m, where);
    m.locks.forEach((lock, i) => {
      expect(lock, `${where}: ${TABS[i] ?? ""} has no lock`).toBeNull();
    });
    expect(m.current, where).toEqual([...current]);
  }
  const timer = page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Timer", exact: true });
  await expect(timer).not.toHaveAttribute("aria-describedby");
  await expect(page.locator("#timer-tab-lock")).toHaveCount(0);
});

test("the Log lives inside the timer: its screen keeps the Timer tab marked", async ({ page }) => {
  // Signed out, nothing leads to the Log, and the demo opens Home for a typed address. Signing in
  // does: the sample family's code (docs/demo.md) ends on the Log's own address, where the phone
  // first asks who is using it. Taps all the way, as a person signs in.
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  await page.locator('a[href="/sign-in/family-code"]').first().click();
  await page.getByRole("textbox", { name: "Family code", exact: true }).fill("DEMQ 2345 TEST");
  await page.getByLabel("PIN", { exact: true }).fill("246810");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Who is using this phone?");
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const m = await measureBar(page);
  const where = `${String(m.viewport.width)} px, the Log (signed in)`;
  expectSound(m, where);
  expectOneRow(m, where);
  expectIcons(m, where, true);
  expectLock(m, where);
  expect(m.current, where).toEqual(["Timer"]);
  expect(await sidewaysOverflow(page), where).toBeLessThanOrEqual(0);
  // Signed in now, the header's round button is the way to the account (ADR 0026).
  // Before the babies are first read it is the plain Account link.
  const banner = page.getByRole("banner");
  await expect(
    banner
      .getByRole("button", { name: /open your account/ })
      .or(banner.getByRole("link", { name: "Account", exact: true })),
  ).toBeVisible();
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
    for (const [way, heading, current] of SCREENS) {
      await openScreen(page, way, heading);
      const m = await measureBar(page);
      const where = `${String(width)} x ${String(height)}, ${way}`;
      expect(m.viewport.width, where).toBe(width);
      expectSound(m, where);
      expectOneRow(m, where);
      expectIcons(m, where, true);
      expectLock(m, where);
      expect(m.current, where).toEqual([...current]);
      expect(await sidewaysOverflow(page), where).toBeLessThanOrEqual(0);
    }
    // For the review: the room the widest word has left in its equal share before it would wrap.
    const spare = await spareWidth(page);
    console.log(`${String(width)} x ${String(height)}: ${spare.toFixed(1)} px to spare in a tab`);
    expect(
      spare,
      `${String(width)} px: every word fits its share of the row`,
    ).toBeGreaterThanOrEqual(0);
  }
});

test("on a phone on its side, the slim strip keeps three equal tabs in one row", async ({
  page,
}, testInfo) => {
  // A short screen (under 30rem tall) turns the pill into a strip along the edge, which hides the
  // icons; the Timer tab's lock stays, beside its word. The sizes are set here, so
  // one project is enough.
  test.skip(testInfo.project.name !== "android", "runs once, in the android project");
  await page.goto("/");
  for (const [width, height] of [
    [568, 320],
    [851, 393],
  ] as const) {
    await page.setViewportSize({ width, height });
    const heights: number[] = [];
    for (const [way, heading, current] of SCREENS) {
      await openScreen(page, way, heading);
      const m = await measureBar(page);
      const where = `${String(width)} x ${String(height)}, ${way}`;
      expectSound(m, where);
      expectOneRow(m, where);
      expectLock(m, where);
      expectLockBeside(m, where);
      expect(m.current, where).toEqual([...current]);
      expect(await sidewaysOverflow(page), where).toBeLessThanOrEqual(0);
      heights.push(m.bar.height);
    }
    expectSteady(heights, `${String(width)} x ${String(height)}`);
  }
  await expectLockWords(page);
});

test("at 200% text nothing in the bar overlaps or leaves the screen", async ({ page }) => {
  await page.goto("/");
  await doubleTextSize(page);
  const heights: number[] = [];
  for (const [way, heading, current] of SCREENS) {
    await openScreen(page, way, heading);
    const m = await measureBar(page);
    const where = `${String(m.viewport.width)} px at 200% text, ${way}`;
    expectSound(m, where);
    expectLock(m, where);
    expectLockBeside(m, where);
    expect(m.current, where).toEqual([...current]);
    expect(await sidewaysOverflow(page), where).toBeLessThanOrEqual(0);
    // The bar may grow with the text, but never past a third of the screen's height, so the
    // screen above it keeps most of the room (WCAG 1.4.10).
    console.log(
      `${where}: bar ${String(Math.round(m.bar.height))} of ${String(m.viewport.height)} px`,
    );
    expect(m.bar.height, `${where}: bar height`).toBeLessThanOrEqual(m.viewport.height / 3);
    heights.push(m.bar.height);
  }
  expectSteady(heights, "200% text");
  await expectLockWords(page);
});
