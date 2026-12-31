import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import { axeViolations } from "../e2e/axe";
import { sidewaysOverflow } from "../e2e/layout";

/**
 * The live demo, opened the way a person opens it. Every screen in the bottom bar, then every
 * screen the header links to, is opened in turn; on each one the page must show its heading,
 * raise no errors, load every file it asks for, fit the screen with no sideways scrolling, and
 * pass axe. The day and night themes come from the
 * phone's own setting (each project sets it), and the page color must match that setting.
 */

const nav = (page: Page) => page.getByRole("navigation", { name: "Main" });

/** Collects script errors, console errors and any file the page could not load. */
function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`script error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console error: ${m.text()}`);
  });
  // The browser's reason (such as net::ERR_ABORTED for a request the page itself stopped) is kept,
  // so a report shows a stopped request apart from a real network fault.
  page.on("requestfailed", (r) =>
    problems.push(`failed to load: ${r.url()} (${r.failure()?.errorText ?? "no reason given"})`),
  );
  page.on("response", (r) => {
    if (r.status() >= 400) problems.push(`HTTP ${String(r.status())}: ${r.url()}`);
  });
  return problems;
}

/**
 * True when the page color is dark (its brightness is under half). Reads the body, or the page
 * behind it when the body has no color of its own; with no color at all the theme is broken.
 */
async function pageIsDark(page: Page): Promise<boolean> {
  const rgba = await page.evaluate(() =>
    [document.body, document.documentElement]
      .map((el) => getComputedStyle(el).backgroundColor)
      .find((c) => !/^rgba\(.*,\s*0\)$/.test(c) && c !== "transparent"),
  );
  if (!rgba) throw new Error("the page has no background color");
  const [r, g, b] = (rgba.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  if (r === undefined || g === undefined || b === undefined) throw new Error(`no color: ${rgba}`);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.5;
}

/**
 * The address to open. The workflow passes the version it waited for, so the query string asks
 * past the host's cache for that exact copy (the demo's screens live in memory, so the app ignores
 * it). Run by hand, a timestamp does the same.
 */
const start = `./?v=${process.env.LIVE_SHA ?? String(Date.now())}`;

/** Waits until the main heading reads the same three times in a row, a quarter second apart. */
async function settledHeading(page: Page): Promise<void> {
  const read = () =>
    page
      .getByRole("heading", { level: 1 })
      .first()
      .innerText()
      .catch(() => "");
  let last = await read();
  let same = 0;
  for (let i = 0; i < 40 && same < 2; i++) {
    await page.waitForTimeout(250);
    const now = await read();
    same = now === last && now !== "" ? same + 1 : 0;
    last = now;
  }
}

async function checkScreen(page: Page, testInfo: TestInfo, label: string) {
  const heading = page.getByRole("heading", { level: 1 }).first();
  await expect(heading, `${label}: no main heading`).toBeVisible();
  expect(await sidewaysOverflow(page), `${label}: scrolls sideways`).toBeLessThanOrEqual(0);
  expect(await pageIsDark(page), `${label}: wrong theme`).toBe(
    testInfo.project.use.colorScheme === "dark",
  );
  expect(await axeViolations(page), `${label}: accessibility`).toEqual([]);
  await testInfo.attach(label, {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
}

test("every screen in the bottom bar opens, fits, matches the theme and passes axe", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  const problems = watch(page);
  await page.goto(start);
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
  await checkScreen(page, testInfo, "Home");

  const tabs = nav(page).getByRole("link");
  const names = (await tabs.allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  expect(names.length, "the bottom bar has no links").toBeGreaterThan(1);
  for (const name of names) {
    const tab = nav(page).getByRole("link", { name, exact: true });
    const heading = page.getByRole("heading", { level: 1 }).first();
    const before = await heading.innerText();
    const alreadyHere = (await tab.getAttribute("aria-current")) === "page";
    await tab.click();
    // Wait for the new screen: unless it was already the screen shown, the heading changes. A
    // tab can lead on to another screen (Log asks who you are first), so also wait until the
    // heading has held still for half a second. Checking sooner would measure a screen in passing.
    if (!alreadyHere) await expect(heading).not.toHaveText(before);
    await settledHeading(page);
    await checkScreen(page, testInfo, name);
  }
  // The header's links after the logo open screens too ("Worried?" opens When to call, which is
  // no longer a tab, and the round button opens Sign in). Walked the same way, by position, so
  // the check fits whichever version of the header is live.
  const headerLinks = page.getByRole("banner").getByRole("link");
  const count = await headerLinks.count();
  for (let i = 1; i < count; i++) {
    const link = headerLinks.nth(i);
    const label = (await link.getAttribute("aria-label")) ?? (await link.innerText()).trim();
    const heading = page.getByRole("heading", { level: 1 }).first();
    const before = await heading.innerText();
    await link.click();
    await expect(heading).not.toHaveText(before);
    await settledHeading(page);
    await checkScreen(page, testInfo, `header: ${label}`);
  }
  expect(problems).toEqual([]);
});

test("no service worker: every open of the home-screen app asks for the newest files", async ({
  page,
}) => {
  // The demo has no service worker (ADR 0010), so the installed home-screen app loads the newest
  // version each time it opens. A worker registered on the first open only takes over on the
  // next, so check that none was registered, then open again and check the page came from the
  // network.
  const problems = watch(page);
  await page.goto(start);
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
  expect(
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
  ).toBe(0);
  // Let the first open finish loading before opening again. The heading shows before the lazily
  // loaded screen code, the font and the pictures arrive; a reload while they are on the way
  // stops them, and the browser reports each stopped file as a failed load. That is this test's
  // own doing, not the host's, and it is what failed the first try of three live checks
  // (walkthrough chapter 51). Waiting makes the check stricter, not looser: the first open's files
  // get to finish (network idle is half a second with no requests: close to, not a promise of,
  // every file done).
  await page.waitForLoadState("networkidle");
  const again = await page.reload();
  expect(again?.fromServiceWorker()).toBe(false);
  expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
  // The same for the second open: wait for its files, so a failure among them is seen too.
  await page.waitForLoadState("networkidle");
  const manifest = await page.request.get("manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  expect(problems).toEqual([]);
});
