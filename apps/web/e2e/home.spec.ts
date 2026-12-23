import { expect, test } from "@playwright/test";
import { axeViolations } from "./axe";
import { draftBoxes, expectDraftTag } from "./draft-tag";
import { openTheTimer } from "./timer-helpers";

test("home page works on a phone and has no accessibility violations", async ({ page }) => {
  // Home asks the server once on load. Wait for that answer, so the check below means "the
  // server answered and Home stayed quiet", not "Home has not heard back yet".
  const health = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/health");
  await page.goto("/");
  // Home's h1 is for screen readers only (the header shows the name), so it is in the page but
  // not drawn: attached, not visible. The focus checks in the tests below show it still works.
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeAttached();
  expect((await health).ok()).toBe(true);
  // The server is up in these tests, so Home says nothing about it (src/pages/Home.tsx).
  await expect(page.getByText("We can't connect right now.", { exact: false })).toHaveCount(0);
  // The lessons are drafts, so the real site's header has the Draft badge. Its popover says so,
  // and says nothing about a test site. Home has no footer and no draft box in the page: the only
  // place the full label is in Home's text is inside a lesson's Draft tag (Your lessons), where
  // sighted people see "Draft" and screen readers hear the whole label.
  const badge = page.getByRole("banner").getByRole("button", { name: "About this draft" });
  await expect(badge).toHaveText("Draft");
  await expect(draftBoxes(page)).toHaveCount(0);
  await expectDraftTag(page.locator(".your-lessons .tag--draft").first());
  await expect(page.locator("main").getByRole("link", { name: "About this app" })).toHaveCount(0);
  await expect(page).toHaveTitle("TeleTummy");
  expect(await axeViolations(page)).toEqual([]);
  await badge.click();
  const popover = page.getByRole("dialog", { name: "About this draft" });
  await expect(popover).toContainText("Draft. Not yet reviewed by a clinician.");
  await expect(popover).not.toContainText("Test site. Sample data.");
  expect(await axeViolations(page)).toEqual([]);
});

test("Home, then When to call, then back (tap)", async ({ page }) => {
  await page.goto("/");
  // Home now has two ways to When to call: the tab bar (on every screen) and a card. Tap the tab
  // bar's, the one that is always there; then check the card leads to the same screen.
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "When to call" })
    .click();
  const heading = page.getByRole("heading", { level: 1, name: "When to call" });
  await expect(heading).toBeVisible();
  await expect(heading).toBeFocused();
  await expect(page).toHaveTitle("When to call | TeleTummy");
  expect(await axeViolations(page)).toEqual([]);

  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeFocused();
  await expect(page).toHaveTitle("TeleTummy");

  await page
    .getByRole("main")
    .getByRole("link", { name: /^When to call/ })
    .click();
  await expect(heading).toBeFocused();
});

test("keyboard only: Home, then When to call, then back", async ({ page }) => {
  await page.goto("/");
  // The timer is open (ADR 0024), so the lead's first tile is "Start tummy time" (checked below).
  await openTheTimer(page);
  // React draws the page after load: wait for it, or the first Tab can land before the skip
  // link exists (a race in the test, not in the app). Home's h1 is screen-reader only, so wait
  // for it to be in the page, not drawn.
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeAttached();
  // The skip link is the first stop and is visible when focused.
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();

  // Tab through to the When to call link in the bottom bar. Home has about 18 stops before it
  // (the lead, the studio's four sections with Today's play button and the lesson rows, the
  // footer links, then the bar), so 24 presses leave room without hiding a lost focus.
  const target = page.getByRole("navigation", { name: "Main" }).getByRole("link", {
    name: "When to call",
  });
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((el) => el === document.activeElement)) {
      break;
    }
  }
  await expect(target).toBeFocused();
  // Focus must be clearly visible: a thick outline.
  const outline = await target.evaluate((el) => getComputedStyle(el).outlineWidth);
  expect(parseFloat(outline)).toBeGreaterThanOrEqual(3);

  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "When to call" })).toBeFocused();

  // Back with the keyboard: Home in the bottom bar.
  const home = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home" });
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Shift+Tab");
    if (await home.evaluate((el) => el === document.activeElement)) {
      break;
    }
  }
  await expect(home).toBeFocused();
  await page.keyboard.press("Enter");
  const homeHeading = page.getByRole("heading", { level: 1, name: "TeleTummy" });
  await expect(homeHeading).toBeFocused();
  // Home's h1 is hidden from sight, but with keyboard focus it is drawn with the same thick ring
  // as every other screen's h1, so a keyboard user can see where they are (styles.css, Home).
  const box = await homeHeading.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThan(1);
  const ring = await homeHeading.evaluate((el) => getComputedStyle(el).outlineWidth);
  expect(parseFloat(ring)).toBeGreaterThanOrEqual(3);
  // It hides again once focus moves on: the next stop is the lesson card at the top of Home
  // (before there is a plan, its "Get started"), then the lead's "Start tummy time" (Today's play
  // button shares its name and comes later, so the locator looks in the lead).
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Get started" })).toBeFocused();
  expect((await homeHeading.boundingBox())?.height ?? 0).toBeLessThanOrEqual(1);
  await page.keyboard.press("Tab");
  await expect(
    page.locator(".home-lead").getByRole("link", { name: /Start tummy time/ }),
  ).toBeFocused();
  expect((await homeHeading.boundingBox())?.height ?? 0).toBeLessThanOrEqual(1);
});

test("When to call is in the bottom bar on every screen", async ({ page }) => {
  for (const path of ["/", "/start-tummy-time", "/baby-crying", "/lessons", "/log"]) {
    await page.goto(path);
    await page.getByRole("navigation").getByRole("link", { name: "When to call" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "When to call" })).toBeVisible();
  }
});
