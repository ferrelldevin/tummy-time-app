import { expect, type Page } from "@playwright/test";
import { sayWhoIAm } from "./caregiver-helpers";
import { tapBox } from "./layout";

/**
 * Helpers for the offline and update tests (Block 7). The sign-up, sign-in and add-a-time steps
 * are the same as in log.spec.ts; they are repeated here rather than moved, so the Block 6 tests
 * stay exactly as they were reviewed.
 */

/** Waits until the service worker has every file and is in charge of this page. */
export async function waitForServiceWorker(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

/** The build label in <meta name="tummy-build">, or null while the page is reloading. */
export async function buildLabel(page: Page): Promise<string | null> {
  try {
    return await page.evaluate(
      () => document.querySelector('meta[name="tummy-build"]')?.getAttribute("content") ?? null,
    );
  } catch {
    return null;
  }
}

export interface CachedEntry {
  cache: string;
  url: string;
  type: string;
  body: string;
}

/** Every entry in every Cache Storage cache, with the text of every text-like answer. */
export function cachedEntries(page: Page): Promise<CachedEntry[]> {
  return page.evaluate(async () => {
    const out: CachedEntry[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        const response = await cache.match(request);
        const type = response?.headers.get("content-type") ?? "";
        const textLike = /text|javascript|json|manifest|svg|xml/.test(type);
        const body = response && textLike ? await response.text() : "";
        out.push({ cache: name, url: request.url, type, body });
      }
    }
    return out;
  });
}

export async function hasLocalDatabase(page: Page): Promise<boolean> {
  return page.evaluate(async () =>
    (await indexedDB.databases()).some((d) => d.name === "tummy-time"),
  );
}

/** Creates an account. Answers its family code. */
export async function signUp(page: Page, pin: string): Promise<string> {
  await page.goto("/create-account");
  await page.getByLabel("PIN", { exact: true }).fill(pin);
  await page.getByLabel("Type the PIN again", { exact: true }).fill(pin);
  await page.getByRole("button", { name: "Make my family code" }).click();
  const code = (await page.getByTestId("family-code").innerText()).trim();
  await page.getByRole("button", { name: "I saved my code" }).click();
  await sayWhoIAm(page);
  return code;
}

export async function signIn(page: Page, code: string, pin: string): Promise<void> {
  await page.goto("/sign-in/family-code");
  await page.getByLabel("Family code", { exact: true }).fill(code);
  await page.getByLabel("PIN", { exact: true }).fill(pin);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await sayWhoIAm(page);
}

/** "Add a time" through the form, from the Log screen. */
export async function addTime(page: Page, minutesAgo: number, minutes: number): Promise<void> {
  await page.getByRole("link", { name: "Add a time" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Add a time" })).toBeVisible();
  const { day, time } = await page.evaluate((ago) => {
    const d = new Date(Date.now() - ago * 60_000);
    const two = (n: number) => String(n).padStart(2, "0");
    return {
      day: `${String(d.getFullYear())}-${two(d.getMonth() + 1)}-${two(d.getDate())}`,
      time: `${two(d.getHours())}:${two(d.getMinutes())}`,
    };
  }, minutesAgo);
  await page.getByLabel("Day", { exact: true }).fill(day);
  await page.getByLabel("Start time", { exact: true }).fill(time);
  await page.getByLabel("Minutes", { exact: true }).fill(String(minutes));
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Log" })).toBeVisible();
}

export async function targetsAtLeast44(page: Page, scope: string, where: string): Promise<void> {
  const targets = page.locator(`${scope} :is(a, button, input):visible`);
  const count = await targets.count();
  expect(count, where).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    // The area a finger can press, a button's tap layer included (layout.ts, pressBox).
    const box = await tapBox(targets.nth(i));
    const name = await targets.nth(i).innerText();
    expect(box.width, `${where}: ${name} width`).toBeGreaterThanOrEqual(44);
    expect(box.height, `${where}: ${name} height`).toBeGreaterThanOrEqual(44);
  }
}

/**
 * Goes to a screen with the bottom bar, as a person would (a screen change, not a reload). The bar
 * has three tabs: Home, Timer and Lessons.
 */
export async function tapNav(page: Page, name: "Home" | "Timer" | "Lessons"): Promise<void> {
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name }).click();
}

/** Goes to When to call as a person would: "Worried?" in the header, on every screen. */
export async function tapWorried(page: Page): Promise<void> {
  await page
    .getByRole("banner")
    .getByRole("link", { name: /^Worried\?/ })
    .click();
}

/**
 * Goes to the Log as a person would now that it lives inside the timer (no Log tab): the bar's
 * Timer, then the timer screen's "See every day". Two screen changes, no reload. Only for a
 * signed-in phone with the timer open (ADR 0024) and at least one time logged: signed out, or with
 * no times yet, the timer has no link to the log, and before the first lesson the Timer tab opens
 * the locked screen.
 */
export async function tapToLog(page: Page): Promise<void> {
  await tapNav(page, "Timer");
  await expect(page.getByRole("heading", { level: 1, name: "Start tummy time" })).toBeVisible();
  await page.getByRole("link", { name: "See every day" }).click();
}

/**
 * Waits until no change waits on this phone and none was refused: every time and delete has reached
 * the server. A time
 * that goes straight through gets no "Saved" line (its own message says so; "Saved" is only for a
 * time that waited offline), so tests wait on the sync line's count instead.
 */
export async function nothingWaiting(page: Page): Promise<void> {
  await expect(page.locator('.sync-status[data-pending="0"]').first()).toBeAttached();
  // A change the server refused also leaves the outbox: make sure none was refused.
  await expect(page.getByText(/could not be saved/)).toHaveCount(0);
}
