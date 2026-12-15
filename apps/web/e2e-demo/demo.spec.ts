import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { axeViolations } from "../e2e/axe";
import { sayWhoIAm } from "../e2e/caregiver-helpers";
import { doubleTextSize, sidewaysOverflow } from "../e2e/layout";
import { rootAddresses } from "../../../scripts/demo-manifest.mjs";
import { shortCommit } from "../src/buildCommit";
import { buildLabel, gitHead } from "../tooling/build-commit.ts";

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
  await expect(page.getByText("Test site. Sample data.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeVisible();
  await noViolations(page);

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

  // The guided lesson (ADR 0011): one screen at a time, axe on every screen with real colors.
  await page.getByRole("link", { name: "Start the first lesson" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "What Is Tummy Time?" })).toBeVisible();
  await expect(page.getByText("Step 1 of 6")).toBeVisible();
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

  // When to call is one tap away and keeps the fixed emergency line.
  await nav(page).getByRole("link", { name: "When to call" }).click();
  await expect(page.getByTestId("emergency-line")).toHaveText(
    "Trouble breathing or turning blue: call 911.",
  );

  // Signed out, the big Start tummy time button opens a timer that saves nothing.
  await nav(page).getByRole("link", { name: "Home" }).click();
  await page.getByRole("link", { name: "Start tummy time" }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByText(/^That was .* of tummy time|^That was very short/)).toBeVisible();
  await noViolations(page);

  // Sign in as the sample family; the log shows the made-up week; start and stop the timer.
  await nav(page).getByRole("link", { name: "Log" }).click();
  await page.getByRole("link", { name: "Sign in with a family code" }).click();
  await page.getByRole("textbox", { name: "Family code", exact: true }).fill("DEMQ 2345 TEST");
  await page.getByLabel("PIN", { exact: true }).fill("246810");
  await page.getByRole("button", { name: "Sign in" }).click();
  await nav(page).getByRole("link", { name: "Log" }).click();
  // A family code phone says who is using it first; Jordan is one of the sample caregivers.
  await sayWhoIAm(page, "Jordan");
  await expect(page.getByRole("heading", { level: 2, name: "This week" })).toBeVisible();
  await noViolations(page);
  await page.getByRole("link", { name: "Start tummy time" }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForTimeout(2200);
  await page.getByRole("button", { name: "Stop and save" }).click();
  await expect(page.getByText(/Saved .* of tummy time/)).toBeVisible();

  // About: the demo panel can reset everything for the next viewer.
  await nav(page).getByRole("link", { name: "Home" }).click();
  await page.getByRole("link", { name: "About this app" }).click();
  await expect(page.getByText("DEMQ 2345 TEST")).toBeVisible();
  // The version line shows the commit this demo was built from (tooling/build-commit.ts), the
  // way the GitHub Pages demo, built from a git checkout of main, shows it (walkthrough 35).
  const built = shortCommit(buildLabel(process.env, gitHead(import.meta.dirname))) ?? "dev";
  await expect(page.getByTestId("build-version")).toHaveText(`Version: ${built}`);
  await noViolations(page);
  await page.getByRole("button", { name: "Reset the demo" }).click();
  await expect(page.getByRole("link", { name: "Get started" })).toBeVisible();

  expect(errors).toEqual([]);
});

test("nothing scrolls sideways at 200% text size on the main screens", async ({ page }) => {
  await page.goto("/");
  await doubleTextSize(page);
  const h1 = page.getByRole("heading", { level: 1 });
  // Wait for each screen's own heading, so the check measures that screen and not a loading one.
  for (const [name, heading] of [
    ["Lessons", "Lessons"],
    ["Timer", "Start tummy time"],
    ["Log", "Welcome"],
    ["When to call", "When to call"],
    ["Home", "TeleTummy"],
  ] as const) {
    await nav(page).getByRole("link", { name }).click();
    await expect(h1).toHaveText(heading);
    expect(await sidewaysOverflow(page), name).toBeLessThanOrEqual(0);
  }
  await page.getByRole("link", { name: /^Baby crying\? Try this/ }).click();
  await expect(h1).toHaveText("Baby crying? Try this");
  expect(await sidewaysOverflow(page), "Baby crying?").toBeLessThanOrEqual(0);
});

test("nothing sticks out at 200% text size on a lesson, the timer and the signed-in screens", async ({
  page,
}) => {
  await page.goto("/");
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
  await page.getByRole("link", { name: "Start tummy time" }).click();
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
  await nav(page).getByRole("link", { name: "Log" }).click();
  await page.getByRole("link", { name: "Sign in with a family code" }).click();
  await expect(h1).toHaveText("Sign in with a family code");
  await fits("Sign in with a family code");
  await page.getByRole("textbox", { name: "Family code", exact: true }).fill("DEMQ 2345 TEST");
  await page.getByLabel("PIN", { exact: true }).fill("246810");
  await page.getByRole("button", { name: "Sign in" }).click();
  await nav(page).getByRole("link", { name: "Log" }).click();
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
  // There is no server in the demo, so Home says what is true: it is a demo with sample data.
  await expect(page.getByText(/^Demo with sample data\./)).toBeVisible();
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe(nightBg());
  await noViolations(page);
  // Signed out, Log opens Welcome.
  for (const [name, heading] of [
    ["Lessons", "Lessons"],
    ["Log", "Welcome"],
    ["When to call", "When to call"],
  ] as const) {
    await nav(page).getByRole("link", { name }).click();
    await expect(h1).toHaveText(heading);
    await noViolations(page);
  }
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
  await page.getByRole("button", { name: "It went okay." }).click();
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
      if (await page.getByRole("heading", { level: 2, name: "Nice work" }).isVisible()) break;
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
