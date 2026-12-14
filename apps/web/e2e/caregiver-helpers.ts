import { expect, type Page } from "@playwright/test";
import { axeViolations } from "./axe";

/**
 * The "Who is using this phone?" screen (ADR 0015). Every phone signed in with a family code
 * meets it once per sign-in, before the log. These helpers answer it the way a person would:
 * pick your name if it is already there, otherwise say you are new, type a first name and pick
 * who you are to the baby. The short start that follows for someone new is skipped here; its own
 * tests are in src/pages/caregivers/caregivers.test.tsx.
 */

const WHO = "Who is using this phone?";
const NEXT = /^(The basics|Log)$/;

function existing(page: Page, name: string) {
  return page.getByRole("radio", { name: new RegExp(`^${name} \\(`) });
}

/** Answers the screen with clicks and taps, then waits for the log. */
export async function sayWhoIAm(page: Page, name = "Pat"): Promise<void> {
  await expect(page.getByRole("heading", { level: 1, name: WHO })).toBeVisible();
  // The button shows once the family's list has loaded.
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);
  if ((await existing(page, name).count()) > 0) {
    await existing(page, name).check();
  } else {
    const someoneNew = page.getByRole("radio", { name: "I'm new here" });
    if ((await someoneNew.count()) > 0) await someoneNew.check();
    await page.getByLabel("Your first name or a nickname", { exact: true }).fill(name);
    await page.getByRole("radio", { name: "Mom", exact: true }).check();
  }
  await page.getByRole("button", { name: "Continue" }).click();
  const next = page.getByRole("heading", { level: 1, name: NEXT });
  await expect(next).toBeVisible();
  if ((await next.innerText()).trim() === "The basics") {
    await page.getByRole("link", { name: "Skip for now" }).click();
  }
  await expect(page.getByRole("heading", { level: 1, name: "Log" })).toBeVisible();
}

/** Presses Tab until `target` has focus. Fails if it never does. */
async function tabTo(page: Page, target: ReturnType<Page["getByRole"]>): Promise<void> {
  for (let i = 0; i < 40; i += 1) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

/** The same with the keyboard only: Tab, Space and Enter. Ends with focus on the Log heading. */
export async function sayWhoIAmWithKeyboard(page: Page, name = "Pat"): Promise<void> {
  // Arriving from another screen, focus is on the heading, so a screen reader announces it.
  await expect(page.getByRole("heading", { level: 1, name: WHO })).toBeFocused();
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  if ((await existing(page, name).count()) > 0) {
    await tabTo(page, existing(page, name));
    await page.keyboard.press("Space");
    await expect(existing(page, name)).toBeChecked();
  } else {
    // These tests only reach this screen with an empty family or one that already has `name`.
    await expect(page.getByRole("radio", { name: "I'm new here" })).toHaveCount(0);
    await tabTo(page, page.getByRole("textbox", { name: "Your first name or a nickname" }));
    await page.keyboard.type(name);
    const mom = page.getByRole("radio", { name: "Mom", exact: true });
    await tabTo(page, mom);
    await page.keyboard.press("Space");
    await expect(mom).toBeChecked();
  }
  await tabTo(page, page.getByRole("button", { name: "Continue" }));
  await page.keyboard.press("Enter");
  const next = page.getByRole("heading", { level: 1, name: NEXT });
  await expect(next).toBeFocused();
  if ((await next.innerText()).trim() === "The basics") {
    await tabTo(page, page.getByRole("link", { name: "Skip for now" }));
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("heading", { level: 1, name: "Log" })).toBeFocused();
}
