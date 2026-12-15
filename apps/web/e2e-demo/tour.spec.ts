import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { axeViolations } from "../e2e/axe";
import { sidewaysOverflow } from "../e2e/layout";

/**
 * A screenshot of every screen, day and night, at each phone size in playwright.demo.config.ts,
 * for a person to look through (CI keeps them as the "screen-tour" artifact). Each screen must
 * also pass axe, not scroll sideways, and have no control smaller than 44 by 44 px other than a
 * link inside a sentence (WCAG 2.2 2.5.8 lets those be smaller; our own rule is 44 px).
 */

const OUT = resolve(import.meta.dirname, "..", "tour-shots");

interface SmallTarget {
  screen: string;
  text: string;
  width: number;
  height: number;
}

/** Controls a finger has to hit that are under 44 px either way. Links inside running text are left out. */
function smallTargets(page: Page, screen: string): Promise<SmallTarget[]> {
  return page.evaluate((name) => {
    const out: { screen: string; text: string; width: number; height: number }[] = [];
    // The area a finger can press: the control's box, grown by a button's invisible tap layer
    // (.btn::after). The same measure as pressBox in ../e2e/layout.ts, written out here because a
    // function sent to the page cannot call one imported in this file.
    const pressBox = (
      el: Element,
    ): { width: number; height: number; bottom: number; right: number } => {
      const r = el.getBoundingClientRect();
      let { left, top, right, bottom } = r;
      const own = getComputedStyle(el);
      if (own.position !== "static") {
        const px = (v: string): number => (v.endsWith("px") ? Number.parseFloat(v) : Number.NaN);
        for (const pseudo of ["::before", "::after"]) {
          const s = getComputedStyle(el, pseudo);
          if (s.content === "none" || s.display === "none" || s.position !== "absolute") continue;
          if (s.pointerEvents === "none" || s.visibility === "hidden") continue;
          const [t, b, l, rr] = [px(s.top), px(s.bottom), px(s.left), px(s.right)];
          if ([t, b, l, rr].some((v) => Number.isNaN(v))) continue;
          top = Math.min(top, r.top + px(own.borderTopWidth) + t);
          bottom = Math.max(bottom, r.bottom - px(own.borderBottomWidth) - b);
          left = Math.min(left, r.left + px(own.borderLeftWidth) + l);
          right = Math.max(right, r.right - px(own.borderRightWidth) - rr);
        }
      }
      return { width: right - left, height: bottom - top, bottom, right };
    };
    const controls = document.querySelectorAll<HTMLElement>(
      "a[href], button, select, textarea, input:not([type=hidden]), summary, [role=button], [role=tab]",
    );
    for (const el of controls) {
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      // A radio or checkbox drawn as a card: the card (its label) is what a finger hits.
      const target =
        el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox")
          ? (el.closest("label") ?? el)
          : el;
      const box = pressBox(target);
      if (box.width === 0 || box.height === 0) continue;
      // The skip link sits off screen until focused.
      if (box.bottom < 0 || box.right < 0) continue;
      // A link inside a sentence: its parent block has other text around it.
      if (el.tagName === "A") {
        const block = el.closest("p, li, dd, td");
        const blockText = block ? block.textContent.trim() : "";
        const ownText = el.textContent.trim();
        if (block && blockText.length > ownText.length + 1) continue;
      }
      if (box.width < 44 || box.height < 44) {
        out.push({
          screen: name,
          text: (el.getAttribute("aria-label") ?? el.textContent).trim().slice(0, 60),
          width: Math.round(box.width),
          height: Math.round(box.height),
        });
      }
    }
    return out;
  }, screen);
}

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
    await page.goto("/");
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
    await visit("/log", "who-is-using", "Who is using this phone?");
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
