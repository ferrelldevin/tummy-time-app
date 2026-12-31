import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { axeViolations } from "../e2e/axe";
import { sayWhoIAm } from "../e2e/caregiver-helpers";
import { draftBoxes, expectDraftTag } from "../e2e/draft-tag";
import { doubleTextSize, sidewaysOverflow } from "../e2e/layout";
import { rootAddresses } from "../../../scripts/demo-manifest.mjs";
import { shortCommit } from "../src/buildCommit";
import { buildLabel, gitHead } from "../tooling/build-commit.ts";
import { openTheTimer } from "../e2e/timer-helpers";

/**
 * The night page color as the browser reports it, read from tokens.css so a new palette does not
 * need this file changed (the "Oat and sage" change broke a hard-coded value here). Expects a
 * six-digit hex value and throws a clear error otherwise.
 */
function nightBg(): string {
  const css = readFileSync(new URL("../src/design/tokens.css", import.meta.url), "utf8");
  const night = css.slice(css.indexOf("@media (prefers-color-scheme: dark)"));
  const hex = /--color-bg:\s*#([0-9a-fA-F]{6})/.exec(night)?.[1];
  if (!hex) throw new Error("no night --color-bg in tokens.css");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${String(r)}, ${String(g)}, ${String(b)})`;
}

const nav = (page: Page) => page.getByRole("navigation", { name: "Main" });
/** "Worried?" in the header: one tap to When to call from every screen (no tab for it now). */
const worried = (page: Page) => page.getByRole("banner").getByRole("link", { name: /^Worried\?/ });
/** The Draft badge: on Home only, at its foot in the main area, no longer in the header. */
const badge = (page: Page) =>
  page.getByRole("main").locator(".home-draft").getByRole("button", { name: "About this draft" });
const popover = (page: Page) => page.getByRole("dialog", { name: "About this draft" });

/** Fails the test on any script error or blocked resource (a CSP refusal is a console error). */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

async function noViolations(page: Page) {
  expect(await axeViolations(page)).toEqual([]);
}

test("the whole demo click path works, passes axe on every screen, with no errors", async ({
  page,
}) => {
  // One long walk through every demo screen, with axe on each. It already took about 29 s of
  // the 30 s default before the phone and screen reader pass, so it gets its own budget, as the
  // other long walks in this file and the screen tour do. Every step and check is unchanged.
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto("/");
  // The Draft badge at the foot of Home (not in the header): closed, nothing of its words in the
  // page; open, test site and draft. Its own checks (keyboard, outside tap, widths) are in the
  // test after this one.
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
  await expect(
    page.getByRole("banner").getByRole("button", { name: "About this draft" }),
  ).toHaveCount(0);
  await expect(badge(page)).toHaveText("Draft");
  await expect(page.getByText("Test site. Sample data.")).toHaveCount(0);
  await noViolations(page);
  await badge(page).click();
  await expect(popover(page)).toContainText("Test site. Sample data.");
  await expect(popover(page)).toContainText("Draft. Not yet reviewed by a clinician.");
  await noViolations(page);
  await badge(page).click();
  await expect(popover(page)).toHaveCount(0);

  // Getting started: 4 questions, then the plan.
  await page.getByRole("link", { name: "Get started" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("alert")).toHaveText("Pick one answer to go on.");
  await noViolations(page);
  await page.getByLabel("2 to 4 months").check();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Early (28 to 33 weeks)").check();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("None of these, or not sure").check();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("My baby cries or fusses").check();
  const scroller = page.locator(".app-scroll");
  await scroller.evaluate((el) => {
    el.scrollTo(0, el.scrollHeight);
  });
  // On a tall phone the last question can fit without scrolling; then there is nothing to scroll.
  const canScroll = await scroller.evaluate((el) => el.scrollHeight > el.clientHeight + 1);
  if (canScroll) expect(await scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "See my plan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your plan" })).toBeFocused();
  // A new screen opens at the top, header in sight, even from far down the last one.
  expect(await scroller.evaluate((el) => el.scrollTop)).toBe(0);
  await expect(page.getByText("About 0 to 2 months")).toBeVisible();
  await noViolations(page);

  // Each draft lesson in the plan is marked with the Draft tag where it is picked.
  await expectDraftTag(page.locator("main .tag--draft").first());

  // The guided lesson (ADR 0011): one screen at a time, axe on every screen with real colors.
  await page.getByRole("link", { name: "Start the first lesson" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "What Is Tummy Time?" })).toBeVisible();
  await expect(page.getByText("Step 1 of 6")).toBeVisible();
  // On a lesson screen: no draft box, only the small Draft tag by the step count (and the badge).
  await expect(page.getByText("Test site. Sample data.")).toHaveCount(0);
  await expect(draftBoxes(page)).toHaveCount(0);
  await expectDraftTag(page.locator(".guided-progress .tag--draft"));
  await noViolations(page);
  await page.getByRole("button", { name: "Let's go" }).click();
  await expect(page.getByRole("heading", { level: 2, name: /^Awake to play/ })).toBeFocused();
  await noViolations(page);
  await page.getByRole("button", { name: "Let's practice" }).click();
  for (const [n, pick] of [
    [1, "Tummy time"],
    [2, "Safe sleep"],
    [3, "Neither"],
  ] as const) {
    await expect(page.getByText(`Picture ${String(n)} of 3`)).toBeVisible();
    // A wrong pick first on the first picture, to see the kind feedback with the right group.
    if (n === 1) {
      await page.getByLabel("Safe sleep").check();
      await expect(page.getByText("Answer: Tummy time.")).toBeVisible();
      await noViolations(page);
    }
    await page.getByLabel(pick).check();
    await expect(page.getByText("That's right.")).toBeVisible();
    await page.getByRole("button", { name: n === 3 ? "Keep going" : "Next picture" }).click();
  }
  await expect(page.getByRole("heading", { level: 2, name: "Remember" })).toBeFocused();
  await noViolations(page);
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Tummy to tummy" })).toBeFocused();
  await expect(page.getByText("Ask your baby's care team")).toBeVisible();
  await noViolations(page);
  await page.getByRole("button", { name: "I'll do that later" }).click();
  await expect(page.getByText("Saved. We'll ask you about it next time.")).toBeVisible();
  await noViolations(page);
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("Done. Nice work.")).toBeVisible();
  // The path (ADR 0013): Next is the next open lesson in the plan.
  await page.getByRole("link", { name: /^Next lesson: Why Tummy Time Matters/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Why Tummy Time Matters" }),
  ).toBeVisible();

  // Saved a minute ago: no check-in yet, as the lesson promised ("next time").
  await expect(page.getByRole("dialog")).toBeHidden();

  // A new visit (the page opened again): one gentle check-in, on a lesson other than that one.
  await page.reload();
  await nav(page).getByRole("link", { name: "Lessons" }).click();
  await page.getByRole("link", { name: /^Why Tummy Time Matters/ }).click();
  const checkIn = page.getByRole("dialog", { name: "Let's check in" });
  await expect(checkIn).toBeVisible();
  await expect(checkIn.getByText(/"Tummy to tummy"/)).toBeVisible();
  await noViolations(page);
  await checkIn.getByRole("button", { name: "Not yet" }).click();
  await expect(checkIn).toBeHidden();

  // A lesson moved from one scrolling page to one screen at a time (ADR 0017): the goal, short
  // text screens, numbered steps, then one quick check on its own screen, and Finish.
  await expect(
    page.getByRole("heading", { level: 1, name: "Why Tummy Time Matters" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("Step 1 of 8")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Goal" })).toBeVisible();
  await page.getByRole("button", { name: "Let's go" }).click();
  // Text with no heading of its own: focus goes to the lesson's h1.
  await expect(
    page.getByRole("heading", { level: 1, name: "Why Tummy Time Matters" }),
  ).toBeFocused();
  await expect(
    page.getByText("Baby awake, always watched, on a firm, flat surface."),
  ).toBeVisible();
  await noViolations(page);
  for (const n of [3, 4, 5]) {
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText(`Step ${String(n)} of 8`)).toBeVisible();
  }
  await expect(page.getByRole("heading", { level: 2, name: "Steps" })).toBeFocused();
  await noViolations(page);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Quick check" })).toBeFocused();
  // No way on until a choice is picked; a wrong pick gets kind feedback and can be changed.
  await expect(page.getByRole("button", { name: "Next", exact: true })).toHaveCount(0);
  await page.getByLabel("When your baby falls asleep").check();
  await expect(page.getByText("Not quite.")).toBeVisible();
  await page.getByLabel("When your baby is awake and you are watching").check();
  await expect(page.getByText("That's right.")).toBeVisible();
  await noViolations(page);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("Done. Nice work.")).toBeVisible();

  // Lessons: the plan shows what is open, what each locked lesson waits for (all of them), and
  // what is not written yet.
  await nav(page).getByRole("link", { name: "Lessons" }).click();
  await expect(page.getByText("Opens after When Should Tummy Time Begin?")).toHaveCount(1);
  await expect(page.getByText("Not written yet").first()).toBeVisible();
  await noViolations(page);

  // Home shows the plan's progress (both lessons are in the plan) and the corrected age.
  await nav(page).getByRole("link", { name: "Home" }).click();
  await expect(page.getByText(/^2 of \d+ lessons done$/)).toBeVisible();
  await expect(page.getByText(/Corrected age: 0 to 2 months/)).toBeVisible();
  await noViolations(page);

  // Baby crying? coach: skip the breathing, pick an idea, still crying.
  await page.getByRole("link", { name: /^Baby crying\? Try this/ }).click();
  await page.getByRole("button", { name: "Start breathing" }).click();
  await page.getByRole("button", { name: "Try one thing" }).click();
  await page.getByRole("button", { name: /chest/ }).click();
  await page.getByRole("button", { name: "Still crying" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "It is OK to stop" })).toBeVisible();
  await noViolations(page);

  // When to call is one tap away ("Worried?" in the header) and keeps the fixed emergency line.
  await worried(page).click();
  await expect(page.getByTestId("emergency-line")).toHaveText(
    "Trouble breathing or turning blue: call 911.",
  );

  // Signed out, the big Start tummy time button opens a timer that saves nothing. (The lead
  // pill: Today's play button has the same name, so the locator looks in the lead.)
  await nav(page).getByRole("link", { name: "Home" }).click();
  await page.locator(".home-lead").getByRole("link", { name: "Start tummy time" }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByText(/^That was .* of tummy time|^That was very short/)).toBeVisible();
  await noViolations(page);

  // Sign in as the sample family; the log shows the made-up week; start and stop the timer.
  // There is no Log tab now: signed out, the way in is the timer's own "Sign in to keep a log"
  // (Welcome), and signing in then moves to the Log by itself.
  await page.getByRole("link", { name: "Sign in to keep a log" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Welcome" })).toBeVisible();
  await page.getByRole("link", { name: "Sign in with a family code" }).click();
  await page.getByRole("textbox", { name: "Family code", exact: true }).fill("DEMQ 2345 TEST");
  await page.getByLabel("PIN", { exact: true }).fill("246810");
  await page.getByRole("button", { name: "Sign in" }).click();
  // A family code phone says who is using it first; Jordan is one of the sample caregivers.
  await sayWhoIAm(page, "Jordan");
  await expect(page.getByRole("heading", { level: 2, name: "This week" })).toBeVisible();
  await noViolations(page);
  await page.getByRole("link", { name: "Start tummy time" }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForTimeout(2200);
  await page.getByRole("button", { name: "Stop and save" }).click();
  await expect(page.getByText(/Saved .* of tummy time/)).toBeVisible();

  // Account keeps its own About row, which stays once the Draft badge goes (every lesson signed
  // off): a plain link, at least 44 px tall.
  // Signed in, the header's round button opens "Who is this for?"; Your account is a row in it.
  await page
    .getByRole("banner")
    .getByRole("button", { name: /open your account/ })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /^Your account/ })
    .click();
  const aboutRow = page.locator("main").getByRole("link", { name: "About this app" });
  await expect(aboutRow).toBeVisible();
  expect((await aboutRow.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  await noViolations(page);

  // About: the demo panel can reset everything for the next viewer.
  // Home has no footer: About is reached from the popover of the Draft badge at Home's foot.
  await nav(page).getByRole("link", { name: "Home" }).click();
  await badge(page).click();
  await popover(page).getByRole("link", { name: "About this app" }).click();
  await expect(page.getByText("DEMQ 2345 TEST")).toBeVisible();
  // The popover closed with the move; About says "draft" in its own card and links on to Add to
  // home screen.
  await expect(popover(page)).toHaveCount(0);
  await expect(
    page.locator("main").getByRole("link", { name: "Add TeleTummy to your home screen" }),
  ).toBeVisible();
  // The version line shows the commit this demo was built from (tooling/build-commit.ts), the
  // way the GitHub Pages demo, built from a git checkout of main, shows it (walkthrough 35).
  const built = shortCommit(buildLabel(process.env, gitHead(import.meta.dirname))) ?? "dev";
  await expect(page.getByTestId("build-version")).toHaveText(`Version: ${built}`);
  await noViolations(page);
  await page.getByRole("button", { name: "Reset the demo" }).click();
  await expect(page.getByRole("link", { name: "Get started" })).toBeVisible();

  expect(errors).toEqual([]);
});

/**
 * Taps the page just beside the open popover: in the page's left gutter, level with the middle of
 * the popover. The popover is a card that opens upward over Home's last lines, so a tap aimed at
 * them would land on the popover itself. This
 * spot is never under the popover (its left edge stays at least a gutter in from the screen's
 * edge), and the check below fails if it ever is, or if it lands on a link, button or field, so
 * "a tap outside closes it" cannot pass by tapping the popover or by opening another screen.
 */
async function tapBesidePopover(page: Page, at: string) {
  const p = await popover(page).boundingBox();
  if (!p) throw new Error(`popover not drawn ${at}`);
  const x = 4;
  const y = Math.round(p.y + p.height / 2);
  expect(x, `the tap is left of the popover ${at}`).toBeLessThan(p.x);
  const spot = await page.evaluate(
    ({ px, py }) => {
      const el = document.elementFromPoint(px, py);
      return {
        found: el !== null,
        inBadge: Boolean(el?.closest(".draft-badge-wrap")),
        acts: Boolean(
          el?.closest(
            'a[href], button, input, select, textarea, summary, label, [tabindex]:not([tabindex="-1"])',
          ),
        ),
      };
    },
    { px: x, py: y },
  );
  expect(spot, `the tap lands on plain page, outside the popover ${at}`).toEqual({
    found: true,
    inBadge: false,
    acts: false,
  });
  await page.mouse.click(x, y);
}

// The Draft badge at the foot of Home (components/DraftBadge.tsx) and Home without its footer, at
// the three phone widths Devin checks and at 320 px (small phones; there the badge shows its icon
// only), one test per width so each has its own result and time budget. Each width is set here,
// so the checks do not depend on which phone project runs them. The header row it left is the
// logo, "Worried?" and the round Sign in button.
for (const width of [320, 360, 390, 430]) {
  test(`the Draft badge opens and closes by tap and keyboard, and Home has no footer, at ${String(width)} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const at = `at ${String(width)} px`;
    await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();

    // The header row: the logo, then "Worried?", then the round Sign in button, all on one row,
    // in that order, each a full-size target. The badge is not in it.
    const banner = page.getByRole("banner");
    await expect(banner.getByRole("button", { name: "About this draft" }), at).toHaveCount(0);
    const logo = await page.locator(".brand").boundingBox();
    const worriedBox = await worried(page).boundingBox();
    const signIn = await banner.getByRole("link", { name: "Sign in" }).boundingBox();
    if (!logo || !worriedBox || !signIn) throw new Error(`header parts not drawn ${at}`);
    const middle = (box: { y: number; height: number }) => box.y + box.height / 2;
    expect(
      Math.abs(middle(worriedBox) - middle(signIn)),
      `Worried? and Sign in share a row ${at}`,
    ).toBeLessThan(2);
    expect(
      Math.abs(middle(worriedBox) - middle(logo)),
      `Worried? and logo share a row ${at}`,
    ).toBeLessThan(4);
    expect(logo.x + logo.width, `logo ends before Worried? ${at}`).toBeLessThanOrEqual(
      worriedBox.x,
    );
    expect(worriedBox.x + worriedBox.width, at).toBeLessThanOrEqual(signIn.x);
    expect(signIn.x + signIn.width, `Sign in stays on the screen ${at}`).toBeLessThanOrEqual(width);
    for (const box of [worriedBox, signIn]) {
      expect(box.height, at).toBeGreaterThanOrEqual(44);
      expect(box.width, at).toBeGreaterThanOrEqual(44);
    }

    // A real button with its name, closed, in the main area at the foot of Home, at the right.
    const button = badge(page);
    await expect(button, at).toHaveText("Draft");
    await expect(button, at).toHaveAttribute("aria-expanded", "false");
    await button.scrollIntoViewIfNeeded();
    const b = await button.boundingBox();
    const row = await page.locator(".home-draft").boundingBox();
    if (!b || !row) throw new Error(`badge not drawn ${at}`);
    expect(b.height, at).toBeGreaterThanOrEqual(44);
    expect(b.width, at).toBeGreaterThanOrEqual(44);
    expect(Math.abs(b.x + b.width - (row.x + row.width)), `badge at the right ${at}`).toBeLessThan(
      1,
    );
    // At the foot: nothing else in main ends below the top of the badge's row (the boxes that
    // hold the row are left out, and so are the 1 px screen-reader-only parts and empty live
    // regions).
    const lowest = await page.evaluate(() => {
      let last = 0;
      for (const el of document.querySelectorAll("main *")) {
        if (el.closest(".home-draft") || el.querySelector(".home-draft")) continue;
        const r = el.getBoundingClientRect();
        if (r.width > 1 && r.height > 1) last = Math.max(last, r.bottom);
      }
      return last;
    });
    expect(lowest, `the badge is at the foot of Home ${at}`).toBeLessThanOrEqual(row.y + 0.5);
    // Under 360 px the word is hidden on screen (the button's name still holds it); from 360 px
    // the word shows.
    const word = await button.locator(".draft-badge__word").boundingBox();
    if (!word) throw new Error(`badge word not in the page ${at}`);
    if (width < 360) {
      expect(word.width, `icon only ${at}`).toBeLessThanOrEqual(1);
      expect(b.width, `a round icon button ${at}`).toBeLessThan(50);
    } else {
      expect(word.width, `the word shows ${at}`).toBeGreaterThan(20);
    }

    // Tap: opens, focus moves in, both lines and both links, all on screen and 44 px tall.
    await button.click();
    await expect(button, at).toHaveAttribute("aria-expanded", "true");
    const panel = popover(page);
    await expect(panel, at).toBeFocused();
    await expect(button, at).toHaveAttribute(
      "aria-controls",
      (await panel.getAttribute("id")) ?? "",
    );
    await expect(panel, at).toContainText("Test site. Sample data.");
    await expect(panel, at).toContainText("Draft. Not yet reviewed by a clinician.");
    await expect(panel.getByRole("link", { name: "About this app" }), at).toBeVisible();
    await expect(
      panel.getByRole("link", { name: "Add TeleTummy to your home screen" }),
      at,
    ).toBeVisible();
    const p = await panel.boundingBox();
    if (!p) throw new Error(`popover not drawn ${at}`);
    expect(p.x, at).toBeGreaterThanOrEqual(0);
    expect(p.x + p.width, at).toBeLessThanOrEqual(width);
    // It opens upward from the badge, so it never runs under the bottom bar.
    const opened = await button.boundingBox();
    const barTop = (await page.locator(".bottom-bar").boundingBox())?.y ?? 0;
    if (!opened) throw new Error(`badge not drawn ${at}`);
    expect(p.y + p.height, `the popover is above the badge ${at}`).toBeLessThanOrEqual(
      opened.y + 0.5,
    );
    expect(p.y + p.height, `the popover is clear of the bar ${at}`).toBeLessThanOrEqual(barTop);
    for (const control of await panel.locator("a, button").all()) {
      const box = await control.boundingBox();
      expect(box?.height ?? 0, at).toBeGreaterThanOrEqual(44);
    }
    await noViolations(page);

    // A tap outside, on plain page, closes it and puts focus back on the badge (focus was in the
    // popover, and would otherwise be left on <body> or the page's scrolling area).
    await tapBesidePopover(page, at);
    await expect(panel, at).toHaveCount(0);
    await expect(button, at).toHaveAttribute("aria-expanded", "false");
    const focused = await page.evaluate(() => {
      const el = document.activeElement;
      return el ? `${el.tagName.toLowerCase()}.${el.className}` : "nothing";
    });
    await expect(button, `focus back on the badge, not on ${focused}, ${at}`).toBeFocused();

    // Keyboard: Enter opens, Escape closes and gives focus back; Space opens, the close button
    // closes and gives focus back.
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(panel, at).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(panel, at).toHaveCount(0);
    await expect(button, at).toBeFocused();
    await page.keyboard.press("Space");
    await expect(panel, at).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(panel.getByRole("button", { name: "Close" }), at).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(panel, at).toHaveCount(0);
    await expect(button, at).toBeFocused();

    // No footer on Home: no links to About or Add to home screen, and no fine print, in the page.
    const main = page.locator("main");
    await expect(main.getByRole("link", { name: "About this app" }), at).toHaveCount(0);
    await expect(
      main.getByRole("link", { name: "Add TeleTummy to your home screen" }),
      at,
    ).toHaveCount(0);
    await expect(main.locator(".fine-print"), at).toHaveCount(0);

    // Nothing sits under the tab bar: scrolled to the end, the last thing on Home ends above the
    // scrolling area's bottom, and that area ends where the bar begins.
    const scroller = page.locator(".app-scroll");
    await scroller.evaluate((el) => {
      el.scrollTo(0, el.scrollHeight);
    });
    const edges = await page.evaluate(() => {
      const scroll = document.querySelector(".app-scroll")?.getBoundingClientRect();
      const bar = document.querySelector(".bottom-bar")?.getBoundingClientRect();
      let last = 0;
      for (const el of document.querySelectorAll("main *")) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) last = Math.max(last, r.bottom);
      }
      return { last, scrollBottom: scroll?.bottom ?? 0, barTop: bar?.top ?? 0 };
    });
    expect(edges.last, `last thing on Home is above the bar ${at}`).toBeLessThanOrEqual(
      edges.scrollBottom + 0.5,
    );
    expect(edges.scrollBottom, at).toBeLessThanOrEqual(edges.barTop + 0.5);
    expect(edges.barTop, at).toBeGreaterThan(0);
    expect(await sidewaysOverflow(page), at).toBeLessThanOrEqual(0);
  });
}

// Devin: "we don't always need to take up the entire width". On a tablet or a computer the page
// is one centered column (--measure, 40rem, plus its gutters), and the header and tab bar line up
// with it. Phones are unchanged: there the column is the screen.
test("on wider screens the page is one centered column, with the header and tab bar on it", async ({
  page,
}) => {
  for (const width of [768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
    await expect(badge(page)).toBeVisible();
    const boxes = await page.evaluate(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const box = (sel: string) => {
        const r = document.querySelector(sel)?.getBoundingClientRect();
        return r ? { left: r.left, right: r.right, width: r.width } : null;
      };
      return { rem, main: box("main"), header: box(".app-header"), bar: box(".bottom-bar ul") };
    });
    const at = `at ${String(width)} px`;
    for (const [name, b] of Object.entries({
      main: boxes.main,
      header: boxes.header,
      bar: boxes.bar,
    })) {
      if (!b) throw new Error(`${name} not drawn ${at}`);
      // At most the 40rem column plus its two 0.75rem gutters, and well short of the screen.
      expect(b.width, `${name} ${at}`).toBeLessThanOrEqual(41.5 * boxes.rem + 1);
      expect(b.width, `${name} ${at}`).toBeLessThan(width - 100);
      // Centered: the same room on each side.
      expect(Math.abs(b.left - (width - b.right)), `${name} centered ${at}`).toBeLessThan(2);
    }
  }
});

test("nothing scrolls sideways at 200% text size on the main screens", async ({ page }) => {
  await page.goto("/");
  await doubleTextSize(page);
  const h1 = page.getByRole("heading", { level: 1 });
  // Wait for each screen's own heading, so the check measures that screen and not a loading one.
  // The bar's three tabs, then When to call from the header's "Worried?", then the header's round
  // Sign in button. (Welcome, which the Log tab used to open signed out, is reached from the open
  // timer, and measured at 200% in the next test.)
  for (const [name, heading] of [
    ["Lessons", "Lessons"],
    ["Timer", "Start tummy time"],
    ["Home", "TeleTummy"],
  ] as const) {
    await nav(page).getByRole("link", { name }).click();
    await expect(h1).toHaveText(heading);
    expect(await sidewaysOverflow(page), name).toBeLessThanOrEqual(0);
  }
  await worried(page).click();
  await expect(h1).toHaveText("When to call");
  expect(await sidewaysOverflow(page), "When to call").toBeLessThanOrEqual(0);
  await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
  await expect(h1).toHaveText("Sign in");
  expect(await sidewaysOverflow(page), "Sign in").toBeLessThanOrEqual(0);
  await nav(page).getByRole("link", { name: "Home" }).click();
  await expect(h1).toHaveText("TeleTummy");
  await page.getByRole("link", { name: /^Baby crying\? Try this/ }).click();
  await expect(h1).toHaveText("Baby crying? Try this");
  expect(await sidewaysOverflow(page), "Baby crying?").toBeLessThanOrEqual(0);
});

test("nothing sticks out at 200% text size on a lesson, the timer and the signed-in screens", async ({
  page,
}) => {
  await page.goto("/");
  // The timer is open once the first lesson is done (ADR 0024); this test measures the timer.
  await openTheTimer(page);
  await doubleTextSize(page);
  const h1 = page.getByRole("heading", { level: 1 });
  const fits = async (name: string) => {
    expect(await sidewaysOverflow(page), name).toBeLessThanOrEqual(0);
  };
  await nav(page).getByRole("link", { name: "Lessons" }).click();
  await expect(h1).toHaveText("Lessons");
  // The first lesson in the list, not the "Get started" card above it.
  const lesson = page.locator(".lesson-rows a").first();
  const title = (await lesson.locator(".lesson-row__title").textContent())?.trim() ?? "";
  expect(title).not.toBe("");
  await lesson.click();
  await expect(h1).toHaveText(title);
  await fits("a lesson");
  await nav(page).getByRole("link", { name: "Home" }).click();
  await page.locator(".home-lead").getByRole("link", { name: "Start tummy time" }).click();
  await expect(h1).toHaveText("Start tummy time");
  await fits("timer, signed out");
  // With a plan, Home shows the next lesson card beside its drawing.
  await nav(page).getByRole("link", { name: "Home" }).click();
  await page.getByRole("link", { name: "Get started" }).first().click();
  for (const answer of [
    "2 to 4 months",
    "Early (28 to 33 weeks)",
    "None of these, or not sure",
    "My baby cries or fusses",
  ]) {
    await page.getByLabel(answer).check();
    await fits(answer);
    await page.getByRole("button", { name: /^(Next|See my plan)$/ }).click();
  }
  await expect(h1).toHaveText("Your plan");
  await fits("Your plan");
  await nav(page).getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Your next lesson" })).toBeVisible();
  await fits("Home with a plan");
  // No Log tab now: signed out, the open timer's "Sign in to keep a log" leads to Welcome.
  await nav(page).getByRole("link", { name: "Timer" }).click();
  await expect(h1).toHaveText("Start tummy time");
  await page.getByRole("link", { name: "Sign in to keep a log" }).click();
  await expect(h1).toHaveText("Welcome");
  await fits("Welcome");
  await page.getByRole("link", { name: "Sign in with a family code" }).click();
  await expect(h1).toHaveText("Sign in with a family code");
  await fits("Sign in with a family code");
  await page.getByRole("textbox", { name: "Family code", exact: true }).fill("DEMQ 2345 TEST");
  await page.getByLabel("PIN", { exact: true }).fill("246810");
  await page.getByRole("button", { name: "Sign in" }).click();
  // Signing in moves to the Log by itself, which first asks who is using the phone.
  await expect(h1).toHaveText("Who is using this phone?");
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  await fits("Who is using this phone?");
  await sayWhoIAm(page, "Jordan");
  await expect(page.getByRole("heading", { level: 2, name: "This week" })).toBeVisible();
  await fits("Log, signed in");
  await page.getByRole("link", { name: "Start tummy time" }).click();
  // Signed in, the timer has no "will not be saved" note.
  await expect(h1).toHaveText("Start tummy time");
  await expect(page.getByText(/will not be saved/)).toHaveCount(0);
  await fits("timer, signed in");
});

test("with reduced motion asked for, nothing animates", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("link", { name: /^Baby crying\? Try this/ }).click();
  await page.getByRole("button", { name: "Start breathing" }).click();
  const running = await page.evaluate(() => document.getAnimations().length);
  expect(running).toBe(0);
  // The circle keeps its own size on both halves of the breath: no grow, no shrink, and both
  // scales read 1 (the room kept around it is worked out from them).
  const circle = page.locator(".breathe__circle");
  for (const half of ["in", "out"] as const) {
    await expect(circle).toHaveClass(new RegExp(`breathe__circle--${half}`), { timeout: 6000 });
    const m = await circle.evaluate((el: HTMLElement) => {
      const stage = el.closest<HTMLElement>(".breathe__stage");
      const style = stage ? getComputedStyle(stage) : null;
      return {
        painted: el.getBoundingClientRect().width,
        own: el.offsetWidth,
        transform: getComputedStyle(el).transform,
        grow: style?.getPropertyValue("--breathe-grow").trim(),
        shrink: style?.getPropertyValue("--breathe-shrink").trim(),
      };
    });
    expect(m.transform, `breathe ${half}`).toBe("none");
    expect(Math.abs(m.painted - m.own), `breathe ${half}: painted vs own width`).toBeLessThan(0.5);
    expect([m.grow, m.shrink], `breathe ${half}: scales`).toEqual(["1", "1"]);
  }
});

test("at 200% text the breathing circle keeps its floor and the word 'Breathe' on one line inside it", async ({
  page,
}, testInfo) => {
  // Found in review: at 200% text the circle's 58% width won, the circle shrank below the word,
  // and "Breathe" split mid-word. The sizes are set here, so one project is enough.
  test.skip(testInfo.project.name !== "android", "runs once, in the android project");
  for (const [width, height] of [
    [360, 780],
    [390, 844],
    [430, 932],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await doubleTextSize(page);
    await page.getByRole("link", { name: /^Baby crying\? Try this/ }).click();
    await page.getByRole("button", { name: "Start breathing" }).click();
    const circle = page.locator(".breathe__circle");
    for (const half of ["in", "out"] as const) {
      const where = `${String(width)} px at 200% text, breathe ${half}`;
      await expect(circle).toHaveClass(new RegExp(`breathe__circle--${half}`), { timeout: 6000 });
      const m = await circle.evaluate((el: HTMLElement) => {
        const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
        const word = el.querySelector<HTMLElement>(".breathe__word");
        const text = word?.firstChild;
        if (text?.nodeType !== Node.TEXT_NODE || !word) throw new Error("no word");
        const content = text.textContent ?? "";
        // "Breathe" itself: one client rect per line it sits on.
        const range = document.createRange();
        range.setStart(text, 0);
        range.setEnd(text, "Breathe".length);
        const c = el.getBoundingClientRect();
        const w = word.getBoundingClientRect();
        // Both boxes are scaled together by the breath, so compare them unscaled.
        const scale = c.width / el.offsetWidth;
        return {
          content,
          own: el.offsetWidth,
          floor: 5.5 * rem,
          breatheLines: range.getClientRects().length,
          left: (w.left - c.left) / scale,
          right: (c.right - w.right) / scale,
          top: (w.top - c.top) / scale,
          bottom: (c.bottom - w.bottom) / scale,
        };
      });
      expect(m.content, where).toMatch(/^Breathe /);
      expect(m.own, `${where}: circle width vs its 5.5rem floor`).toBeGreaterThanOrEqual(
        m.floor - 0.5,
      );
      expect(m.breatheLines, `${where}: lines "Breathe" sits on`).toBe(1);
      for (const side of ["left", "right", "top", "bottom"] as const) {
        expect(
          m[side],
          `${where}: px from the word to the circle's ${side} edge`,
        ).toBeGreaterThanOrEqual(-0.5);
      }
      expect(await sidewaysOverflow(page), where).toBeLessThanOrEqual(0);
    }
  }
});

test("on the first breath in, the circle's halo stays inside the well and clear of the dots", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: /^Baby crying\? Try this/ }).click();
  await page.getByRole("button", { name: "Start breathing" }).click();
  // Watch every frame of the first "Breathe in" (it grows for 4 seconds) and keep the closest the
  // painted halo came to the dots below and to the top of the well. The halo is a box-shadow, so
  // it is not in the circle's box: its widest spread is read from the computed style and grown by
  // the same scale as the circle.
  const seen = await page.evaluate(
    () =>
      new Promise<{ belowRoom: number; aboveRoom: number; grew: number }>((resolve, reject) => {
        const stage = document.querySelector<HTMLElement>(".breathe__stage");
        const circle = stage?.querySelector<HTMLElement>(".breathe__circle");
        const dots = stage?.querySelector<HTMLElement>(".dots");
        if (!stage || !circle || !dots) {
          reject(new Error("no breathing guide"));
          return;
        }
        const start = performance.now();
        let belowRoom = Infinity;
        let aboveRoom = Infinity;
        let grew = 1;
        const frame = () => {
          const box = circle.getBoundingClientRect();
          const scale = box.width / circle.offsetWidth;
          const spreads = [
            ...getComputedStyle(circle).boxShadow.matchAll(/0px 0px 0px ([0-9.]+)px/g),
          ].map((m) => Number(m[1]));
          const halo = Math.max(0, ...spreads) * scale;
          belowRoom = Math.min(belowRoom, dots.getBoundingClientRect().top - (box.bottom + halo));
          aboveRoom = Math.min(aboveRoom, box.top - halo - stage.getBoundingClientRect().top);
          grew = Math.max(grew, scale);
          if (performance.now() - start < 4500) requestAnimationFrame(frame);
          else resolve({ belowRoom, aboveRoom, grew });
        };
        requestAnimationFrame(frame);
      }),
  );
  expect(seen.grew, "the circle grew while it was watched").toBeGreaterThan(1.15);
  expect(seen.belowRoom, "px between the grown halo and the dots").toBeGreaterThanOrEqual(0);
  expect(
    seen.aboveRoom,
    "px between the grown halo and the top of the well",
  ).toBeGreaterThanOrEqual(0);
});

test("the night theme follows the phone's dark mode and passes axe, contrast included", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toBeVisible();
  // There is no server in the demo, so Home says nothing about the server, and its Draft badge
  // says it is a test site with sample data.
  await expect(page.getByText("We can't connect right now.", { exact: false })).toHaveCount(0);
  await badge(page).click();
  await expect(popover(page)).toContainText("Test site. Sample data.");
  await noViolations(page);
  await badge(page).click();
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe(nightBg());
  await noViolations(page);
  // The bar's tabs (before the first lesson, Timer opens the locked timer screen), then When to
  // call from the header's "Worried?".
  for (const [name, heading] of [
    ["Lessons", "Lessons"],
    ["Timer", "Start tummy time"],
  ] as const) {
    await nav(page).getByRole("link", { name }).click();
    await expect(h1).toHaveText(heading);
    await noViolations(page);
  }
  await worried(page).click();
  await expect(h1).toHaveText("When to call");
  await noViolations(page);
  // Signed out, Welcome. With no Log tab, it is reached from the open timer's "Sign in to keep a
  // log", so the first lesson is marked done first (openTheTimer reloads; the demo opens Home).
  await openTheTimer(page);
  await expect(h1).toHaveText("TeleTummy");
  await nav(page).getByRole("link", { name: "Timer" }).click();
  await expect(h1).toHaveText("Start tummy time");
  await page.getByRole("link", { name: "Sign in to keep a log" }).click();
  await expect(h1).toHaveText("Welcome");
  await noViolations(page);
  await nav(page).getByRole("link", { name: "Lessons" }).click();
  await page
    .getByRole("link", { name: /Why Tummy Time Matters/ })
    .first()
    .click();
  await expect(h1).toHaveText("Why Tummy Time Matters");
  await noViolations(page);
  await nav(page).getByRole("link", { name: "Home" }).click();
  await page.getByRole("link", { name: /^Baby crying\? Try this/ }).click();
  await expect(h1).toHaveText("Baby crying? Try this");
  await noViolations(page);
});

test("every guided lesson screen fits at 200% text and passes axe at night", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await doubleTextSize(page);
  const fits = async (name: string) => {
    expect(await sidewaysOverflow(page), name).toBeLessThanOrEqual(0);
    await noViolations(page);
  };
  await nav(page).getByRole("link", { name: "Lessons" }).click();
  await page.getByRole("link", { name: /^What Is Tummy Time\?/ }).click();
  await fits("intro");
  await page.getByRole("button", { name: "Let's go" }).click();
  await fits("learn");
  await page.getByRole("button", { name: "Let's practice" }).click();
  await page.getByLabel("Neither").check();
  await fits("sort, with feedback");
  for (const pick of ["Safe sleep", "Neither"]) {
    await page.getByRole("button", { name: "Next picture" }).click();
    await page.getByLabel(pick).check();
  }
  await page.getByRole("button", { name: "Keep going" }).click();
  await fits("remember");
  await page.getByRole("button", { name: "Got it" }).click();
  await fits("try");
  await page.getByRole("button", { name: "I did it" }).click();
  await fits("how did it go");
  await page.getByRole("button", { name: "It went okay" }).click();
  await fits("finish");
});

test("every screen of the other path lessons fits at 200% text and passes axe at night", async ({
  page,
}) => {
  // Nine lessons, axe on every screen: far longer than the default 30 seconds. It took about
  // 120 s for four; the five lessons moved to one screen at a time (ADR 0017) add about as much.
  test.setTimeout(300_000);
  // Open these lessons on this phone, as if each written lesson they wait for had been finished.
  // No lesson that is not written yet is listed: since ADR 0017 those never block (3b and 4a
  // open with only the written lessons below done).
  await page.addInitScript(() => {
    localStorage.setItem(
      "tummy-plan",
      JSON.stringify({
        profile: null,
        done: [
          "what-counts-as-tummy-time",
          "why-tummy-time",
          "when-to-begin",
          "different-starting-points",
          "when-and-how-long",
          "safe-setup",
          "positions-to-try",
        ],
        activities: {},
      }),
    );
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await doubleTextSize(page);
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const title of [
    "Why Tummy Time Matters",
    "When Should Tummy Time Begin?",
    "Why Preterm Infants May Have Different Starting Points",
    "Using Corrected Age for Preterm Infants",
    "Choosing a Good Time for Tummy Time",
    "Choosing a Safe Tummy-Time Environment",
    "Different Ways to Do Tummy Time",
    "When Your Baby Cries or Resists Tummy Time",
    "Finding Time for Tummy Time in Daily Life",
  ]) {
    await nav(page).getByRole("link", { name: "Lessons" }).click();
    await page
      .getByRole("link", { name: new RegExp(`^${escape(title)}`) })
      .first()
      .click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    // Walk every screen with its own forward button. A sort or a quick check picks the first
    // choice each time: a wrong pick still shows feedback and lets the caregiver go on.
    for (let screen = 1; ; screen += 1) {
      expect(screen, `${title}: too many screens`).toBeLessThanOrEqual(12);
      await expect(page.getByText(/^Step \d+ of \d+$/)).toBeVisible();
      expect(
        await sidewaysOverflow(page),
        `${title}, screen ${String(screen)}`,
      ).toBeLessThanOrEqual(0);
      await noViolations(page);
      if (await page.getByRole("heading", { level: 2, name: "What you learned" }).isVisible())
        break;
      if (await page.getByText(/^Picture \d+ of \d+$/).isVisible()) {
        await page.getByRole("radio").first().check();
        const more = page.getByRole("button", { name: "Next picture" });
        if (await more.isVisible()) {
          await more.click();
          continue;
        }
        await page.getByRole("button", { name: "Keep going" }).click();
        continue;
      }
      if (await page.getByRole("heading", { level: 2, name: "Quick check" }).isVisible()) {
        await page.getByRole("radio").first().check();
        // The feedback is on screen too, so check it fits and passes axe before moving on.
        expect(
          await sidewaysOverflow(page),
          `${title}, screen ${String(screen)} with feedback`,
        ).toBeLessThanOrEqual(0);
        await noViolations(page);
      }
      for (const name of ["Let's go", "Let's practice", "Next", "Got it", "I'll do that later"]) {
        const button = page.getByRole("button", { name, exact: true });
        if (await button.isVisible()) {
          await button.click();
          break;
        }
      }
    }
  }
});

test("each Getting started question opens at the top, from far down the last one", async ({
  page,
}) => {
  // A short screen, so every question is taller than the screen and the check means something.
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto("/");
  await page.getByRole("link", { name: "Get started" }).click();
  const scroller = page.locator(".app-scroll");
  for (const [answer, next] of [
    ["2 to 4 months", "Question 2 of 4"],
    ["Early (28 to 33 weeks)", "Question 3 of 4"],
  ] as const) {
    await page.getByLabel(answer).check();
    await scroller.evaluate((el) => {
      el.scrollTo(0, el.scrollHeight);
    });
    // On a tall phone the last question can fit without scrolling; then there is nothing to scroll.
    const canScroll = await scroller.evaluate((el) => el.scrollHeight > el.clientHeight + 1);
    if (canScroll) expect(await scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByText(next)).toBeInViewport();
    expect(await scroller.evaluate((el) => el.scrollTop)).toBe(0);
  }
});

test("the built manifest points inside the demo's folder", async ({ request }) => {
  // scripts/build-demo.mjs rewrites the copied manifest (scripts/demo-manifest.mjs). This reads
  // the file the demo server actually sends, so a build that skips the step fails here.
  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBe(true);
  const manifest = (await response.json()) as Parameters<typeof rootAddresses>[0];
  expect(rootAddresses(manifest)).toEqual([]);
  expect(manifest.start_url).toBe("./");
});

/** The demo's own version check: a fetch of the page itself (src/update/demo-version.ts). */
function isPageCheck(url: string, resourceType: string): boolean {
  return resourceType === "fetch" && /\/(index\.html)?$/.test(new URL(url).pathname);
}

/** Waits for the next version check's answer. */
function pageCheck(page: Page) {
  return page.waitForResponse((r) => isPageCheck(r.url(), r.request().resourceType()));
}

/**
 * Makes the host answer the version check (not the page load) with a newer build: `times`
 * answers, then the real page again. Stands in for a new publish, or with Infinity for a CDN
 * whose copies disagree. Returns how many answers were changed.
 */
async function pretendNewerBuild(
  page: Page,
  rename: [RegExp, string],
  times: number,
  /** How long each changed answer takes, in order (a slow connection); none by default. */
  delays: number[] = [],
) {
  const changed = { count: 0 };
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (changed.count >= times || !isPageCheck(request.url(), request.resourceType())) {
      await route.continue();
      return;
    }
    const delay = delays[changed.count] ?? 0;
    changed.count += 1;
    const response = await route.fetch();
    const html = await response.text();
    if (delay > 0) {
      await new Promise((resolve) => {
        setTimeout(resolve, delay);
      });
    }
    try {
      await route.fulfill({ response, body: html.replace(rename[0], rename[1]) });
    } catch {
      // The page gave up waiting (its time limit) and dropped the request: nothing to answer.
    }
  });
  return changed;
}

/** Counts the version check's answers as they arrive. */
function countChecks(page: Page) {
  const checks = { count: 0 };
  page.on("response", (r) => {
    if (isPageCheck(r.url(), r.request().resourceType())) checks.count += 1;
  });
  return checks;
}

function countLoads(page: Page) {
  const loads = { count: 0 };
  page.on("load", () => {
    loads.count += 1;
  });
  return loads;
}

async function backToFront(page: Page) {
  await page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

test("a newer published demo loads once on return to the front, on the same screen", async ({
  page,
}) => {
  // src/update/demo-version.ts. The demo has no service worker, so a home screen app that is
  // brought back from memory would keep the old version. Here the host pretends, once, that a
  // newer build was published; coming back to the front must reload the page exactly once, and
  // the person must still be on the screen they were on.
  const errors = watchErrors(page);
  const startCheck = pageCheck(page);
  await page.goto("/");
  await startCheck; // the start check found the same build: no reload
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveText("TeleTummy");
  await nav(page).getByRole("link", { name: "Lessons" }).click();
  await expect(h1).toHaveText("Lessons");

  const changed = await pretendNewerBuild(
    page,
    [/assets\/index-[\w-]+\.js/, "assets/index-PUBLISHEDLATER.js"],
    1,
  );
  const loads = countLoads(page);
  const reloaded = page.waitForEvent("load");
  await backToFront(page);
  await reloaded;
  expect(changed.count).toBe(1);
  await expect(h1).toHaveText("Lessons");
  // The new page's own start check sees the real build: no second load.
  await page.waitForTimeout(2000);
  expect(loads.count).toBe(1);
  expect(errors).toEqual([]);
});

test("a host whose copies disagree gets one reload, not a loop (a styles-only change)", async ({
  page,
}) => {
  // GitHub Pages' CDN can answer the check with a new build and the page load with the old one.
  // Every check here says "newer" (only the style sheet's name changed); the page load never is.
  const errors = watchErrors(page);
  const startCheck = pageCheck(page);
  await page.goto("/");
  await startCheck;
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();

  await pretendNewerBuild(
    page,
    [/assets\/index-[\w-]+\.css/, "assets/index-STYLESONLY.css"],
    Infinity,
  );
  const loads = countLoads(page);
  const checks = countChecks(page);
  const reloaded = page.waitForEvent("load");
  await backToFront(page);
  await reloaded;
  // The reloaded page asked again at its start and was told "newer" again.
  await expect.poll(() => checks.count).toBeGreaterThanOrEqual(2);
  await page.waitForTimeout(2000);
  expect(loads.count).toBe(1);
  // Coming back to the front again does not start a loop either.
  await backToFront(page);
  await expect.poll(() => checks.count).toBeGreaterThanOrEqual(3);
  await page.waitForTimeout(1000);
  expect(loads.count).toBe(1);
  expect(errors).toEqual([]);
});

test("a newer demo waits while Getting started answers are picked but not saved", async ({
  page,
}) => {
  const errors = watchErrors(page);
  const startCheck = pageCheck(page);
  await page.goto("/");
  await startCheck;
  await page.getByRole("link", { name: "Get started" }).click();
  await page.getByLabel("2 to 4 months").check();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByLabel("Early (28 to 33 weeks)")).toBeVisible();

  await pretendNewerBuild(page, [/assets\/index-[\w-]+\.js/, "assets/index-PUBLISHEDLATER.js"], 1);
  const loads = countLoads(page);
  const check = pageCheck(page);
  await backToFront(page);
  await check;
  await page.waitForTimeout(1000);
  expect(loads.count).toBe(0);
  // Still on step 2, and step 1's answer is still there.
  await expect(page.getByLabel("Early (28 to 33 weeks)")).toBeVisible();
  await page.locator("form").getByRole("button", { name: "Back" }).click();
  await expect(page.getByLabel("2 to 4 months")).toBeChecked();
  expect(errors).toEqual([]);
});

test("a newer demo waits in the middle of the crying coach, and loads once the person has left", async ({
  page,
}) => {
  // The coach keeps its step only in memory: a reload would start it again at the breathing.
  const errors = watchErrors(page);
  const startCheck = pageCheck(page);
  await page.goto("/");
  await startCheck;
  await page.getByRole("link", { name: /^Baby crying\? Try this/ }).click();
  await page.getByRole("button", { name: "Start breathing" }).click();
  await page.getByRole("button", { name: "Try one thing" }).click();
  const idea = page.getByRole("button", { name: /chest/ });
  await expect(idea).toBeVisible();

  // Two answers say "newer": one while in the coach, one after leaving it.
  await pretendNewerBuild(page, [/assets\/index-[\w-]+\.js/, "assets/index-PUBLISHEDLATER.js"], 2);
  const loads = countLoads(page);
  const check = pageCheck(page);
  await backToFront(page);
  await check;
  await page.waitForTimeout(1000);
  expect(loads.count).toBe(0);
  await expect(idea).toBeVisible();

  await nav(page).getByRole("link", { name: "Home" }).click();
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveText("TeleTummy");
  const reloaded = page.waitForEvent("load");
  await backToFront(page);
  await reloaded;
  await expect(h1).toHaveText("TeleTummy");
  await page.waitForTimeout(1000);
  expect(loads.count).toBe(1);
  expect(errors).toEqual([]);
});

test("a slow answer does not reload once the person has started using the app", async ({
  page,
}) => {
  // The answer takes 2 s. The person opens Lessons meanwhile: no reload under their tap. The next
  // return to the front (a quick answer) does reload, onto Lessons.
  const errors = watchErrors(page);
  const startCheck = pageCheck(page);
  await page.goto("/");
  await startCheck;
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveText("TeleTummy");

  await pretendNewerBuild(
    page,
    [/assets\/index-[\w-]+\.js/, "assets/index-PUBLISHEDLATER.js"],
    2,
    [2000, 0],
  );
  const loads = countLoads(page);
  const slow = pageCheck(page);
  await backToFront(page);
  await nav(page).getByRole("link", { name: "Lessons" }).click();
  await expect(h1).toHaveText("Lessons");
  await slow;
  await page.waitForTimeout(1000);
  expect(loads.count).toBe(0);
  await expect(h1).toHaveText("Lessons");

  const reloaded = page.waitForEvent("load");
  await backToFront(page);
  await reloaded;
  await expect(h1).toHaveText("Lessons");
  await page.waitForTimeout(1000);
  expect(loads.count).toBe(1);
  expect(errors).toEqual([]);
});

test("a check that takes longer than its time limit gives up instead of reloading later", async ({
  page,
}) => {
  // src/update/demo-version.ts waits 5 s at most. This answer would take 8 s.
  const scriptErrors: string[] = [];
  page.on("pageerror", (e) => scriptErrors.push(e.message));
  const startCheck = pageCheck(page);
  await page.goto("/");
  await startCheck;
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();

  await pretendNewerBuild(
    page,
    [/assets\/index-[\w-]+\.js/, "assets/index-PUBLISHEDLATER.js"],
    1,
    [8000],
  );
  const loads = countLoads(page);
  await backToFront(page);
  await page.waitForTimeout(9500);
  expect(loads.count).toBe(0);
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
  // The dropped request is not an unhandled error in the page.
  expect(scriptErrors).toEqual([]);
});
