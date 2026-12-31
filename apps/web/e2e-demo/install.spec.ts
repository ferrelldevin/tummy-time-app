import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { axeViolations } from "../e2e/axe";
import { sidewaysOverflow } from "../e2e/layout";

/**
 * "Add to your home screen" on the demo build: the guide page's tabs at three phone widths, and
 * the "Add TeleTummy to your home screen" card in Home's page, day and night. Pictures go next to the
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
 * A made-up plan with lessons done on an earlier visit, stored before the app opens. Since Dec 31
 * the card comes once the first lesson is done, on any visit, as a card in Home's page under Your
 * lessons (it used to float above the tab bar and covered Start lesson).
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

const CARD = "Add TeleTummy to your home screen";

/**
 * The card is in Home's page: a named section inside main, right after Your lessons, and it
 * overlaps neither the next lesson card nor any button above it.
 */
async function checkInPage(page: Page) {
  const card = page.getByRole("main").getByRole("region", { name: CARD });
  await expect(card).toBeVisible();
  const placed = await page.evaluate(() => {
    const el = document.querySelector(".install-card");
    const lessons = document.querySelector('[data-studio="journey"]');
    const spot = el?.parentElement;
    if (!el || !lessons || !spot) return { afterLessons: false, overlaps: ["missing"] };
    const box = el.getBoundingClientRect();
    const overlaps = [
      ...document.querySelectorAll<HTMLElement>(".next-card, .home-lead a, [data-studio] a"),
    ]
      .filter((other) => !el.contains(other))
      .filter((other) => {
        const r = other.getBoundingClientRect();
        return r.bottom > box.top && r.top < box.bottom && r.right > box.left && r.left < box.right;
      })
      .map((other) => other.textContent.trim().slice(0, 40));
    return {
      afterLessons:
        spot.previousElementSibling === lessons && spot.classList.contains("home-install"),
      overlaps,
    };
  });
  expect(placed).toEqual({ afterLessons: true, overlaps: [] });
  return card;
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

  test(`before the first lesson there is no card, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
    await offerInstall(page, "accepted");
    await page.waitForTimeout(1500);
    await expect(page.locator(".install-card")).toHaveCount(0);
  });

  test(`the card on Home: in the page under Your lessons, Install, then No problem, then the steps, ${theme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 390, height: 844 });
    await doneOnAnEarlierVisit(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
    await offerInstall(page, "dismissed");
    const card = await checkInPage(page);
    await expect(card.getByRole("button", { name: "Install", exact: true })).toBeVisible();
    await expect(card.getByRole("button", { name: "Not now" })).toBeVisible();
    // The main thing to press at the top of Home stays clear: the card is lower in the page.
    await page.evaluate(() => {
      document.querySelector(".app-scroll")?.scrollTo(0, 0);
    });
    await expect(page.locator(".home-lead a").first()).toBeVisible();
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
    expect(await axeViolations(page)).toEqual([]);
    await page.screenshot({ path: resolve(OUT, `install-card-home-top-${theme}-390.png`) });
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({ path: resolve(OUT, `install-card-${theme}-390.png`) });

    // No in the browser's question: the card points to the steps, and focus goes with it.
    await card.getByRole("button", { name: "Install", exact: true }).click();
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

  test(`Escape closes the card and focus goes to Your lessons, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await doneOnAnEarlierVisit(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
    await offerInstall(page, "accepted");
    const notNow = page.getByRole("button", { name: "Not now" });
    await notNow.focus();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("region", { name: CARD })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 2, name: "Your lessons" })).toBeFocused();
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
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
      const card = await checkInPage(page);
      await expect(card.getByRole("listitem")).toHaveCount(3);
      await expect(card.getByRole("button", { name: "Install", exact: true })).toHaveCount(0);
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      expect(await axeViolations(page)).toEqual([]);
      await card.scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(OUT, `install-card-iphone-${theme}-390.png`) });

      await card.getByRole("link", { name: "See all the steps" }).click();
      await expect(page.getByRole("tab", { selected: true })).toHaveText("iPhone");
      await expect(card).toHaveCount(0);
    });
  }
});
