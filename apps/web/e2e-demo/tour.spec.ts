import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { axeViolations } from "../e2e/axe";
import { sidewaysOverflow } from "../e2e/layout";
import { smallTargets, type SmallTarget } from "./visual-checks";

/**
 * A screenshot of every screen, day and night, at each phone size in playwright.demo.config.ts,
 * for a person to look through (CI keeps them as the "screen-tour" artifact). Each screen must
 * also pass axe, not scroll sideways, and have no control smaller than 44 by 44 px other than a
 * link inside a sentence (WCAG 2.2 2.5.8 lets those be smaller; our own rule is 44 px).
 */

const OUT = resolve(import.meta.dirname, "..", "tour-shots");

test.describe.configure({ mode: "serial" });

for (const theme of ["light", "dark"] as const) {
  test(`screen tour, ${theme}`, async ({ page }, info) => {
    test.setTimeout(300_000);
    await page.emulateMedia({ colorScheme: theme });
    mkdirSync(OUT, { recursive: true });
    const prefix = `${info.project.name}-${theme}`;
    const small: SmallTarget[] = [];
    const problems: string[] = [];
    const h1 = page.getByRole("heading", { level: 1 });
    let n = 0;

    const shoot = async (name: string, heading: string | RegExp) => {
      await expect(h1).toHaveText(heading);
      // Let a lazy screen and its fonts settle before the picture.
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(250);
      n += 1;
      const file = `${prefix}-${String(n).padStart(2, "0")}-${name}.png`;
      await page.screenshot({ path: resolve(OUT, file), fullPage: true });
      const violations = await axeViolations(page);
      if (violations.length > 0) problems.push(`${name}: axe ${JSON.stringify(violations)}`);
      const overflow = await sidewaysOverflow(page);
      if (overflow > 0) problems.push(`${name}: scrolls sideways by ${String(overflow)} px`);
      small.push(...(await smallTargets(page, name)));
    };
    // The demo uses an in-memory router (docs/demo.md), so a typed address always opens Home.
    // Every screen is reached the way a person reaches it: by tapping a link on the screen.
    const tap = async (path: string) => {
      await page.locator(`a[href="${path}"]`).first().click();
    };
    const visit = async (path: string, name: string, heading: string | RegExp) => {
      await tap(path);
      await shoot(name, heading);
    };

    // Signed out.
    await page.goto("./");
    await shoot("home", "TeleTummy");
    await visit("/getting-started", "getting-started", "Getting started");
    await page.getByRole("button", { name: "Next" }).click();
    await shoot("getting-started-missing-answer", "Getting started");
    await page.getByLabel("2 to 4 months").check();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByLabel("Early (28 to 33 weeks)").check();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByLabel("None of these, or not sure").check();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByLabel("My baby cries or fusses").check();
    await page.getByRole("button", { name: "See my plan" }).click();
    await shoot("your-plan", "Your plan");
    await tap("/");
    await shoot("home-with-plan", "TeleTummy");
    await visit("/lessons", "lessons", "Lessons");
    await page.locator(".lesson-rows a").first().click();
    await shoot("lesson-first", /.+/);
    await visit("/when-to-call", "when-to-call", "When to call");
    await tap("/");
    await visit("/baby-crying", "baby-crying", "Baby crying? Try this");
    await tap("/");
    await visit("/start-tummy-time", "timer-signed-out", "Start tummy time");
    await tap("/");
    await visit("/about", "about", "About this app");
    await visit("/privacy", "privacy", "Your privacy");
    await tap("/");
    await visit("/add-to-home-screen", "add-to-home-screen", "Add to your home screen");
    await visit("/log", "welcome", "Welcome");
    await visit("/create-family", "create-family", "Create a family");
    await tap("/log");
    await visit("/create-account", "create-account", "Start without an email");
    await tap("/log");
    await visit("/sign-in", "sign-in", "Sign in");
    await visit("/forgot-password", "forgot-password", "Forgot your password?");
    await tap("/log");
    await visit("/sign-in/family-code", "sign-in-code", "Sign in with a family code");

    // Signed in as the sample family, with its made-up week.
    await page.getByRole("textbox", { name: "Family code", exact: true }).fill("DEMQ 2345 TEST");
    await page.getByLabel("PIN", { exact: true }).fill("246810");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    // Signing in takes the phone to the Log by itself; a Log tap while it is still finishing is
    // an open app problem (docs/testing/open-issues.md), so the tour waits instead of tapping.
    await shoot("who-is-using", "Who is using this phone?");
    await page.getByRole("radio", { name: "I'm new here" }).check();
    await shoot("who-is-using-new", "Who is using this phone?");
    await page.getByLabel("Your first name or a nickname", { exact: true }).fill("Robin");
    await page.getByRole("radio", { name: "Sitter or other caregiver", exact: true }).check();
    await page.getByRole("button", { name: "Continue" }).click();
    await shoot("basics", "The basics");
    await page.getByRole("link", { name: "Next: how to log" }).click();
    await shoot("how-to-log", "How to log tummy time");
    await page.getByRole("button", { name: "Done" }).click();
    await shoot("log", "Log");
    await page.locator(".log-entry a").first().click();
    await shoot("entry", "Tummy time");
    await tap("/log");
    await visit("/log/add", "add-a-time", "Add a time");
    await tap("/");
    await shoot("home-signed-in", "TeleTummy");
    await visit("/start-tummy-time", "timer-signed-in", "Start tummy time");
    await visit("/account", "account", "Your account");
    await visit("/account/who-is-logging", "who-is-logging", "Who is logging");
    await page.locator(".caregiver-card__name a").first().click();
    await shoot("person-times", /^Times logged by /);
    await tap("/account");
    await visit("/account/who-is-using", "change-who", "Who is using this phone?");
    // Share with a caregiver is for the family's owner; the sample family code signs in a helper.
    await tap("/account");
    await visit("/account/add-sign-in", "add-sign-in", "Add your own sign-in");

    writeFileSync(resolve(OUT, `${prefix}-small-targets.json`), JSON.stringify(small, null, 2));
    expect(problems).toEqual([]);
    expect(small).toEqual([]);
  });
}
