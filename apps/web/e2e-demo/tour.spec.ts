import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { axeViolations } from "../e2e/axe";
import { sidewaysOverflow, tapBox } from "../e2e/layout";
import { openTheTimer } from "../e2e/timer-helpers";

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

/** Everything a finger can press, in the order the page has them. */
const CONTROLS =
  "a[href], button, select, textarea, input:not([type=hidden]), summary, [role=button], [role=tab]";

/**
 * Controls a finger has to hit that are under 44 px either way. Links inside running text are
 * left out. The size is the area that takes a press, a button's tap layer included, measured by
 * the same pressBox as every other 44 px check (../e2e/layout.ts), which proves each grown edge
 * with the browser's own hit test.
 */
async function smallTargets(page: Page, screen: string): Promise<SmallTarget[]> {
  const all = page.locator(CONTROLS);
  // Which controls to measure, and whether a finger hits the control or the card around it.
  const picked = await all.evaluateAll((els) =>
    els.flatMap((el, i) => {
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") return [];
      // A link inside a sentence: its parent block has other text around it.
      if (el.tagName === "A") {
        const block = el.closest("p, li, dd, td");
        const blockText = block ? block.textContent.trim() : "";
        const ownText = el.textContent.trim();
        if (block && blockText.length > ownText.length + 1) return [];
      }
      // A radio or checkbox drawn as a card: the card (its label) is what a finger hits.
      const card =
        el instanceof HTMLInputElement &&
        (el.type === "radio" || el.type === "checkbox") &&
        el.closest("label") !== null;
      const text = (el.getAttribute("aria-label") ?? el.textContent).trim().slice(0, 60);
      return [{ i, card, text }];
    }),
  );
  const out: SmallTarget[] = [];
  for (const { i, card, text } of picked) {
    const control = all.nth(i);
    const box = await tapBox(card ? control.locator("xpath=ancestor::label[1]") : control);
    if (box.width === 0 || box.height === 0) continue;
    // The skip link sits off screen until focused.
    if (box.bottom < 0 || box.right < 0) continue;
    if (box.width < 44 || box.height < 44) {
      out.push({
        screen,
        text,
        width: Math.round(box.width),
        height: Math.round(box.height),
      });
    }
  }
  return out;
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
    const openBadge = async () => {
      await page.getByRole("button", { name: "About this draft" }).click();
      await expect(page.getByRole("dialog", { name: "About this draft" })).toBeVisible();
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
    // Before the first lesson the timer shows its locked card (ADR 0024); it gets its own
    // picture. Then the first lesson is marked done, so the next pictures are the real timer.
    await visit("/start-tummy-time", "timer-locked", "Start tummy time");
    await openTheTimer(page);
    await visit("/start-tummy-time", "timer-signed-out", "Start tummy time");
    await tap("/");
    // About and Add to home screen are reached from the Draft badge in the header (Home has no
    // footer). The open popover gets its own picture, for the same checks as a screen.
    await openBadge();
    await shoot("home-draft-badge-open", "TeleTummy");
    await visit("/about", "about", "About this app");
    await visit("/privacy", "privacy", "Your privacy");
    await tap("/");
    await openBadge();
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
    // ADR 0025: the way back in with a recovery code, then back to the family code sign-in.
    await visit("/sign-in/recover", "recover", "Get back into your family");
    await tap("/sign-in/family-code");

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
    // Still open: lesson progress stays on the phone through sign-in (openTheTimer above).
    await visit("/start-tummy-time", "timer-signed-in", "Start tummy time");
    await visit("/account", "account", "Your account");
    await visit("/account/who-is-logging", "who-is-logging", "Who is logging");
    // Each caregiver's card is the list item: the list draws no bullet of its own beside the
    // cards (it did, with no style for the list), and the cards do not touch.
    const cards = page.locator(".caregiver-list > li");
    await expect(cards.first()).toHaveCSS("list-style-type", "none");
    const [first, second] = await Promise.all([
      cards.nth(0).boundingBox(),
      cards.nth(1).boundingBox(),
    ]);
    if (!first || !second) throw new Error("Who is logging shows fewer than two caregivers");
    expect(second.y - (first.y + first.height)).toBeGreaterThan(0);
    await page.locator(".caregiver-card__name a").first().click();
    await shoot("person-times", /^Times logged by /);
    await tap("/account");
    await visit("/account/who-is-using", "change-who", "Who is using this phone?");
    // Share with a caregiver is for the family's owner; the sample family code signs in a helper.
    await tap("/account");
    await visit("/account/add-sign-in", "add-sign-in", "Add your own sign-in");

    // ADR 0025: the sample family has no recovery code yet; make one with its PIN.
    await tap("/account");
    await visit("/account/recovery-code", "new-recovery-code", "Make a new recovery code");
    await page.getByLabel("Your PIN", { exact: true }).fill("246810");
    await page.getByRole("button", { name: "Make a new code" }).click();
    await shoot("new-recovery-code-shown", "Your recovery code");
    await page.getByRole("button", { name: "Back to your account" }).click();
    await shoot("account-with-recovery-code", "Your account");

    // A new family without an email: the family code, then the recovery code, each once.
    await page.getByRole("button", { name: "Sign out on this phone" }).click();
    await expect(h1).toHaveText("Signed out");
    // Signed out, the Log shows the Signed out screen; Home's link opens Welcome.
    await tap("/");
    await tap("/welcome");
    await visit("/create-account", "create-account-again", "Start without an email");
    await page.getByLabel("PIN", { exact: true }).fill("593082");
    await page.getByLabel("Type the PIN again", { exact: true }).fill("593082");
    await page.getByRole("button", { name: "Make my family code" }).click();
    await shoot("your-family-code", "Your family code");
    await page.getByRole("button", { name: "I saved my code" }).click();
    await shoot("your-recovery-code", "Your recovery code");
    const recoveryCode = (await page.getByTestId("recovery-code").innerText()).replace(/\s/g, "");
    await page.getByRole("button", { name: "I saved my recovery code" }).click();
    await expect(h1).toHaveText("Who is using this phone?");

    // Lost the PIN: back in with the recovery code.
    await tap("/account");
    await page.getByRole("button", { name: "Sign out on this phone" }).click();
    await expect(h1).toHaveText("Signed out");
    // Signed out, the Log shows the Signed out screen; Home's link opens Welcome.
    await tap("/");
    await tap("/welcome");
    await tap("/sign-in/family-code");
    await visit("/sign-in/recover", "recover-again", "Get back into your family");
    await page.getByLabel("Recovery code", { exact: true }).fill("ABCD EFGH");
    await page.getByRole("button", { name: "Get back in" }).click();
    await shoot("recover-error", "Get back into your family");
    await page.getByLabel("Recovery code", { exact: true }).fill(recoveryCode);
    await page.getByLabel("New PIN", { exact: true }).fill("847361");
    await page.getByLabel("Type the new PIN again", { exact: true }).fill("847361");
    await page.getByRole("button", { name: "Get back in" }).click();
    await shoot("back-in", "You are back in");

    writeFileSync(resolve(OUT, `${prefix}-small-targets.json`), JSON.stringify(small, null, 2));
    expect(problems).toEqual([]);
    expect(small).toEqual([]);
  });
}
