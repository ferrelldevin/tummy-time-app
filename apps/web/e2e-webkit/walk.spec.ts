import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { sayWhoIAm } from "../e2e/caregiver-helpers";
import { sidewaysOverflow } from "../e2e/layout";

/**
 * The main screens in WebKit (Safari's engine) at iPhone sizes, day and night, with a picture of
 * each in webkit-shots/ (CI keeps them as the "webkit-walk" artifact) and a report of what each
 * step measured. It looks for what tends to differ in Safari: the bottom bar and the bottom of the
 * screen, the sheets that open from the bottom, the font, and the timer after the page was away.
 * The checks are soft, so one problem does not hide the screens after it.
 */
const OUT = resolve(import.meta.dirname, "..", "webkit-shots");

interface Note {
  step: string;
  sideways: number;
  barGap: number | null;
  font: boolean;
  errorsSoFar: number;
}

test("the main screens in WebKit at iPhone sizes", async ({ page, context }, info) => {
  test.setTimeout(240_000);
  mkdirSync(OUT, { recursive: true });
  const prefix = info.project.name;
  const errors: string[] = [];
  let n = 0;
  // In WebKit, Playwright adds and at once removes a <style>body {}</style> on every picture (to
  // keep animations in step), which the app's Content Security Policy refuses: exactly one
  // "Refused to apply a stylesheet" line per picture, at line 0. Those are the tool's, so they are
  // counted apart, and the walk then checks there was exactly one per picture: a refused style of
  // the app's own during a picture makes the count too high and fails it. Any other error, or one
  // outside a picture, fails the walk as before.
  let capturing = false;
  let toolNotes = 0;
  page.on("pageerror", (e) => errors.push(`page: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") {
      const at = m.location();
      if (
        capturing &&
        at.lineNumber === 0 &&
        m.text().startsWith("Refused to apply a stylesheet")
      ) {
        toolNotes += 1;
        return;
      }
      errors.push(
        `console (after ${String(n)} pictures, ${at.url}:${String(at.lineNumber)}): ${m.text()}`,
      );
    }
  });
  const notes: Note[] = [];
  const h1 = page.getByRole("heading", { level: 1 });
  const nav = page.getByRole("navigation", { name: "Main" });

  const shoot = async (step: string, full = false) => {
    await page.waitForTimeout(400);
    n += 1;
    capturing = true;
    await page.screenshot({
      path: resolve(OUT, `${prefix}-${String(n).padStart(2, "0")}-${step}.png`),
      fullPage: full,
    });
    await page.waitForTimeout(100);
    capturing = false;
    const sideways = await sidewaysOverflow(page);
    // How far the bottom bar's bottom edge sits above the bottom of the screen (it floats).
    const barGap = await page.evaluate(() => {
      const bar = document.querySelector(".bottom-bar");
      return bar ? Math.round(window.innerHeight - bar.getBoundingClientRect().bottom) : null;
    });
    const font = await page.evaluate(() => document.fonts.check('700 16px "Nunito"'));
    notes.push({ step, sideways, barGap, font, errorsSoFar: errors.length });
    expect.soft(sideways, `${step}: scrolls sideways`).toBeLessThanOrEqual(0);
    expect.soft(font, `${step}: Nunito loaded`).toBe(true);
    if (barGap !== null)
      expect.soft(barGap, `${step}: bottom bar on screen`).toBeGreaterThanOrEqual(0);
  };

  // A clock the test can move, so "the page was away for five minutes" can be shown.
  await page.clock.install();
  await page.goto("/");
  await expect(h1).toHaveText("TeleTummy");
  await shoot("home");

  // Getting started, then the plan.
  await page.getByRole("link", { name: "Get started" }).click();
  await shoot("setup-question");
  await page.getByLabel("2 to 4 months").check();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Early (28 to 33 weeks)").check();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("None of these, or not sure").check();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("My baby cries or fusses").check();
  await page.getByRole("button", { name: "See my plan" }).click();
  await expect(h1).toHaveText("Your plan");
  await shoot("your-plan");

  // Lesson 1a, every screen.
  await page.getByRole("link", { name: "Start the first lesson" }).click();
  await expect(h1).toHaveText("What Is Tummy Time?");
  await shoot("lesson-1-intro");
  await page.getByRole("button", { name: "Let's go" }).click();
  await shoot("lesson-2-learn");
  await page.getByRole("button", { name: "Let's practice" }).click();
  for (const [i, pick] of [
    [1, "Tummy time"],
    [2, "Safe sleep"],
    [3, "Neither"],
  ] as const) {
    await page.getByLabel(pick).check();
    await expect(page.getByText("That's right.")).toBeVisible();
    if (i === 1) await shoot("lesson-3-sort");
    await page.getByRole("button", { name: i === 3 ? "Keep going" : "Next picture" }).click();
  }
  await shoot("lesson-4-remember");
  await page.getByRole("button", { name: "Got it" }).click();
  await shoot("lesson-5-try");
  await page.getByRole("button", { name: "I'll do that later" }).click();
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("Done. Nice work.")).toBeVisible();
  // The short "Lesson done" message covers no button or link while it shows (it covered Next
  // lesson at the bottom before Dec 31; now it sits under the header).
  await expect(page.locator(".done-toast")).toBeVisible();
  const covered = await page.evaluate(() => {
    const toast = document.querySelector(".done-toast")?.getBoundingClientRect();
    if (!toast) return ["no toast"];
    return [
      ...document.querySelectorAll<HTMLElement>("main a, main button, header a, header button"),
    ]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.bottom > toast.top &&
          r.top < toast.bottom &&
          r.right > toast.left &&
          r.left < toast.right
        );
      })
      .map((el) => el.textContent.trim().slice(0, 40));
  });
  expect.soft(covered, "the Lesson done message covers no button").toEqual([]);
  await shoot("lesson-6-done");

  // Home with a plan, and the draft popover that opens over it.
  await nav.getByRole("link", { name: "Home" }).click();
  await expect(h1).toHaveText("TeleTummy");
  await shoot("home-with-plan");
  await shoot("home-with-plan-full", true);

  // When to call.
  await page
    .getByRole("banner")
    .getByRole("link", { name: /^Worried\?/ })
    .click();
  await expect(h1).toHaveText("When to call");
  await shoot("when-to-call");

  // Sign in with the sample family code.
  await nav.getByRole("link", { name: "Timer" }).click();
  await page.getByRole("link", { name: "Sign in to keep a log" }).click();
  await page.locator('a[href="/sign-in/family-code"]').first().click();
  await page.getByLabel("Family code", { exact: false }).first().fill("DEMQ 2345 TEST");
  await page.getByLabel("PIN", { exact: false }).first().fill("246810");
  await shoot("sign-in-family-code");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await sayWhoIAm(page, "Jordan");
  await shoot("log");

  // The sheet that opens from the bottom, then adding a baby.
  await page
    .getByRole("banner")
    .getByRole("button", { name: /open your account/ })
    .click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await shoot("sheet-who-is-this-for");
  await sheet.getByRole("link", { name: /Add (your|a) baby/ }).click();
  await shoot("add-a-baby");
  await page.getByRole("radio", { name: /^Fox/ }).check();
  await page.getByRole("radio", { name: /^Peach/ }).check();
  await shoot("add-a-baby-picked");
  await page.getByRole("button", { name: /^Save/ }).click();
  await page.waitForTimeout(1500);
  await shoot("after-adding-a-baby");

  // The timer: start, five minutes away (the page hidden, the clock moved on), back.
  await nav.getByRole("link", { name: "Timer" }).click();
  await expect(h1).toHaveText("Start tummy time");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.waitForTimeout(1500);
  await shoot("timer-running");
  const now = await page.evaluate(() => Date.now());
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.setSystemTime(now + 5 * 60_000);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(1500);
  await shoot("timer-after-five-minutes-away");
  const shown = (await page.locator(".timer-panel").innerText()).replace(/\s+/g, " ");
  expect.soft(shown, "the timer counts the time it was away").toMatch(/Time so far 5:0\d/);
  await page.getByRole("button", { name: "Stop and save" }).click();
  await expect(page.locator(".timer-panel__message")).toHaveText(/^Saved /);
  await shoot("timer-saved");
  await page.getByRole("link", { name: "See every day" }).click();
  await shoot("log-after-save");

  // Offline and back.
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await nav.getByRole("link", { name: "Home" }).click();
  await expect(page.getByText(/You are offline/)).toBeVisible();
  await shoot("offline-home");
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText(/You are offline/)).toHaveCount(0);
  await shoot("back-online-home");

  writeFileSync(
    resolve(OUT, `${prefix}-report.json`),
    JSON.stringify({ notes, errors, toolNotes, timerAfterAway: shown }, null, 2),
  );
  expect.soft(errors, "no script errors").toEqual([]);
  expect
    .soft(toolNotes, "one refused tool style per picture, and no refused style of the app's")
    .toBe(n);
});
