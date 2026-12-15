import { expect, test } from "@playwright/test";
import { axeViolations } from "./axe";

test("home page works on a phone and has no accessibility violations", async ({ page }) => {
  // Home asks the server once on load. Wait for that answer, so the check below means "the
  // server answered and Home stayed quiet", not "Home has not heard back yet".
  const health = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/health");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
  expect((await health).ok()).toBe(true);
  // The server is up in these tests, so Home says nothing about it (src/pages/Home.tsx).
  await expect(page.getByText("We can't connect right now.", { exact: false })).toHaveCount(0);
  // The lessons are drafts, so the real site's header has the Draft badge. Its popover says so,
  // and says nothing about a test site. Home has no footer and no notice in the page.
  const badge = page.getByRole("banner").getByRole("button", { name: "About this draft" });
  await expect(badge).toHaveText("Draft");
  await expect(page.locator("main")).not.toContainText("Draft. Not yet reviewed by a clinician.");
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
  // React draws the page after load: wait for it, or the first Tab can land before the skip
  // link exists (a race in the test, not in the app).
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
  // The skip link is the first stop and is visible when focused.
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();

  // Tab through to the When to call link in the bottom bar.
  const target = page.getByRole("navigation", { name: "Main" }).getByRole("link", {
    name: "When to call",
  });
  for (let i = 0; i < 12; i++) {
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
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeFocused();
});

test("When to call is in the bottom bar on every screen", async ({ page }) => {
  for (const path of ["/", "/start-tummy-time", "/baby-crying", "/lessons", "/log"]) {
    await page.goto(path);
    await page.getByRole("navigation").getByRole("link", { name: "When to call" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "When to call" })).toBeVisible();
  }
});
