import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { axeViolations } from "../e2e/axe";
import { sidewaysOverflow } from "../e2e/layout";

/**
 * "Add to your home screen" on the demo build: the guide page's tabs at three phone widths, and
 * the "Add TeleTummy to your home screen" card on Home, day and night. Pictures go next to the
 * screen tour's (the "screen-tour" artifact), named install-*.
 *
 * The demo has no service worker, so Chrome may never offer to install it. These tests stand in
 * for Chrome's offer with a made-up event, the way the unit tests do; the card's answer to a real
 * offer is the same code. Each test runs once, on the android project, and sets its own widths.
 */

const OUT = resolve(import.meta.dirname, "..", "tour-shots");
const WIDTHS = [360, 390, 430] as const;
const THEMES = ["light", "dark"] as const;
const TABS = [
  ["iPhone", 3],
  ["Android", 3],
  ["Computer", 2],
] as const;

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

test.beforeEach(() => {
  test.skip(
    test.info().project.name !== "android",
    "widths are set in the test; one project is enough",
  );
  mkdirSync(OUT, { recursive: true });
});

/**
 * The demo keeps screens in memory, so a typed address opens Home: tap the way a person does.
 * Home has no footer any more, so the steps page is reached from the Draft badge, which is on
 * Home only, at its foot in the main area (no longer in the header).
 */
async function openGuide(page: Page) {
  await expect(
    page.getByRole("banner").getByRole("button", { name: "About this draft" }),
  ).toHaveCount(0);
  await page
    .getByRole("main")
    .locator(".home-draft")
    .getByRole("button", { name: "About this draft" })
    .click();
  const popover = page.getByRole("dialog", { name: "About this draft" });
  await expect(popover).toBeVisible();
  await popover.locator('a[href="/add-to-home-screen"]').click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Add to your home screen" }),
  ).toBeVisible();
  await expect(page.getByRole("tablist", { name: "Your device" })).toBeVisible();
}

/**
 * A made-up plan with lessons done on an earlier visit, stored before the app opens. It must
 * NOT bring the card: only something done during this visit does. The first lesson is among them,
 * so the timer is open (ADR 0024) and timeATummyTime can time one.
 */
async function doneOnAnEarlierVisit(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "tummy-plan",
      JSON.stringify({
        profile: null,
        done: ["sample-lesson", "what-counts-as-tummy-time"],
        activities: {},
      }),
    );
  });
}

/** Times a short tummy time during this visit, the way a person does, then goes back to Home. */
async function timeATummyTime(page: Page) {
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "Timer" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("button", { name: /^Stop/ }).click();
  await nav.getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
}

/** The card never comes on the first screen, even with an offer and a lesson from before. */
async function noCardOnFirstScreen(page: Page) {
  await page.waitForTimeout(1500);
  await expect(page.locator(".install-card")).toHaveCount(0);
}

/**
 * Watches every frame from the moment the card first appears until its entrance has long ended,
 * and keeps the most the card's bottom edge ever went past the top of the tab bar (0 or less:
 * never on the bar). One measure after the card is visible can miss the first frames.
 */
async function watchCardOverBar(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __cardOverBar: number | null };
    w.__cardOverBar = null;
    let firstSeen = 0;
    const frame = (now: number) => {
      const card = document.querySelector(".install-card");
      const bar = document.querySelector("nav.bottom-bar");
      if (card && bar) {
        if (!firstSeen) firstSeen = now;
        const over = card.getBoundingClientRect().bottom - bar.getBoundingClientRect().top;
        w.__cardOverBar = Math.max(w.__cardOverBar ?? over, over);
      }
      if (!firstSeen || now - firstSeen < 1000) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

/** The worst frame seen by watchCardOverBar, once the entrance is over. */
async function cardOverBar(page: Page): Promise<number> {
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { __cardOverBar: number | null }).__cardOverBar),
    )
    .not.toBeNull();
  await page.waitForTimeout(1100);
  return page.evaluate(() => (window as unknown as { __cardOverBar: number }).__cardOverBar);
}

/** Chrome's "you may offer to install" event, made up, with the answer the person gives. */
async function offerInstall(page: Page, outcome: "accepted" | "dismissed") {
  await page.evaluate((choice) => {
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: () => Promise.resolve(),
      userChoice: Promise.resolve({ outcome: choice }),
    });
    window.dispatchEvent(event);
  }, outcome);
}

for (const theme of THEMES) {
  test(`the guide's tabs at 360, 390 and 430 px, ${theme}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: theme });
    await page.goto("/");
    await openGuide(page);
    // A Pixel phone opens on the Android tab.
    await expect(page.getByRole("tab", { selected: true })).toHaveText("Android");

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 860 });
      for (const [name, count] of TABS) {
        await page.getByRole("tab", { name }).click();
        await expect(page.getByRole("tab", { selected: true })).toHaveText(name);
        const panel = page.getByRole("tabpanel");
        const steps = panel.locator("ol.install-steps > li");
        await expect(steps).toHaveCount(count);

        const layout = await page.evaluate(() => {
          const tabs = [...document.querySelectorAll<HTMLElement>('[role="tab"]')].map((el) =>
            el.getBoundingClientRect(),
          );
          const list = document.querySelector('[role="tablist"]')?.getBoundingClientRect();
          const column = document.querySelector(".install-guide")?.getBoundingClientRect();
          const items = [
            ...document.querySelectorAll<HTMLElement>('[role="tabpanel"]:not([hidden]) li'),
          ].map((li) => {
            const visual = li.querySelector(".install-steps__visual")?.getBoundingClientRect();
            const text = li.querySelector(".install-steps__text")?.getBoundingClientRect();
            return {
              besideText: visual && text ? visual.right <= text.left : false,
              fits: li.scrollWidth <= li.clientWidth,
            };
          });
          return {
            oneRow: tabs.every((r) => Math.abs(r.top - (tabs[0]?.top ?? 0)) < 1),
            tabHeights: tabs.map((r) => r.height),
            tabWidths: tabs.map((r) => r.width),
            listWidth: list?.width ?? 0,
            columnWidth: column?.width ?? 0,
            items,
          };
        });
        // The tab row is one row, sized to its words, not stretched across the page.
        expect(layout.oneRow, `tabs wrap at ${String(width)} px`).toBe(true);
        expect(layout.listWidth).toBeLessThan(layout.columnWidth);
        for (const h of layout.tabHeights) expect(h).toBeGreaterThanOrEqual(44);
        for (const w of layout.tabWidths) expect(w).toBeGreaterThanOrEqual(44);
        // Each step: the picture beside its words, nothing cut off.
        for (const item of layout.items) expect(item).toEqual({ besideText: true, fits: true });
        expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);

        await page.screenshot({
          path: resolve(OUT, `install-guide-${theme}-${String(width)}-${name.toLowerCase()}.png`),
          fullPage: true,
        });
      }
    }
    expect(await axeViolations(page)).toEqual([]);
  });

  test(`the card on Home: Install, then No problem, then the steps, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 390, height: 844 });
    await doneOnAnEarlierVisit(page);
    await watchCardOverBar(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
    await offerInstall(page, "dismissed");
    await noCardOnFirstScreen(page);
    await timeATummyTime(page);
    const card = page.getByRole("complementary", { name: "Add TeleTummy to your home screen" });
    await expect(card).toBeVisible();
    await expect(page.getByRole("button", { name: "Install", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Not now" })).toBeVisible();

    // Sized to its words and above the tab bar: not edge to edge, not on the bar.
    const box = await card.boundingBox();
    const bar = await page.getByRole("navigation", { name: "Main" }).boundingBox();
    if (!box || !bar) throw new Error("card and tab bar expected");
    expect(box.x).toBeGreaterThan(0);
    expect(box.x + box.width).toBeLessThan(390);
    expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
    // Not on the bar in any frame of its entrance either.
    expect(await cardOverBar(page)).toBeLessThanOrEqual(0);
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
    expect(await axeViolations(page)).toEqual([]);
    await page.screenshot({ path: resolve(OUT, `install-card-${theme}-390.png`) });

    // No in the browser's question: the card points to the steps, and focus goes with it.
    await page.getByRole("button", { name: "Install", exact: true }).click();
    const later = page.getByRole("heading", { level: 2, name: "No problem" });
    await expect(later).toBeFocused();
    expect(await axeViolations(page)).toEqual([]);
    await page.screenshot({ path: resolve(OUT, `install-card-later-${theme}-390.png`) });
    await page.getByRole("link", { name: "How to add it" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Add to your home screen" }),
    ).toBeVisible();
    await expect(later).toHaveCount(0);
  });

  test(`Escape closes the card and focus stays in the page, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    // Opens the timer (ADR 0024); done on an earlier visit, it does not bring the card itself.
    await doneOnAnEarlierVisit(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
    await offerInstall(page, "accepted");
    await timeATummyTime(page);
    const notNow = page.getByRole("button", { name: "Not now" });
    await notNow.focus();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("complementary", { name: "Add TeleTummy to your home screen" }),
    ).toHaveCount(0);
    await expect(page.locator("#main")).toBeFocused();
  });
}

test.describe("on an iPhone", () => {
  test.use({ userAgent: IPHONE_UA });

  for (const theme of THEMES) {
    test(`the card shows the taps to make, and the guide opens on the iPhone tab, ${theme}`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width: 390, height: 844 });
      await doneOnAnEarlierVisit(page);
      await watchCardOverBar(page);
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
      await noCardOnFirstScreen(page);
      await timeATummyTime(page);
      const card = page.getByRole("complementary", { name: "Add TeleTummy to your home screen" });
      await expect(card).toBeVisible();
      await expect(card.getByRole("listitem")).toHaveCount(3);
      await expect(card.getByRole("button", { name: "Install", exact: true })).toHaveCount(0);
      const box = await card.boundingBox();
      const bar = await page.getByRole("navigation", { name: "Main" }).boundingBox();
      if (!box || !bar) throw new Error("card and tab bar expected");
      expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
      expect(await cardOverBar(page)).toBeLessThanOrEqual(0);
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      expect(await axeViolations(page)).toEqual([]);
      await page.screenshot({ path: resolve(OUT, `install-card-iphone-${theme}-390.png`) });

      await card.getByRole("link", { name: "See all the steps" }).click();
      await expect(page.getByRole("tab", { selected: true })).toHaveText("iPhone");
      await expect(card).toHaveCount(0);
    });
  }
});
