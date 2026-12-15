import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { sayWhoIAm } from "../e2e/caregiver-helpers";
import { checkScreen, checkWholeScreen, taggedBoxes, untag, type Finding } from "./visual-checks";
import { demoBuild, PREVIEW_BASE } from "../tooling/demo-build.mjs";
import { SCREENS, screenKey } from "./visual-screens";
import { writeShot, type SheetFlag } from "./visual-sheet";

/**
 * The visual gate (ADR 0021, walkthrough chapter 38). Walks every main screen and state the way a
 * person does, by tapping, at each size and theme in playwright.demo.config.ts (projects v360-*,
 * v390-*, v430-*, iphone-13, iphone-se). On each screen it:
 * 1. compares the whole screen, scrolled part included, with its approved picture in
 *    e2e-demo/visual-baselines/<project>/; a difference over the threshold fails the test,
 * 2. runs the layout checks and axe (e2e-demo/visual-checks.ts); a hard finding fails the test,
 * 3. on v390-light only, writes the screen and its flags for the review sheet.
 * Every problem on a screen is collected and the walk goes on, so one run shows them all.
 * Every screen a walk pictures is listed, in order, in visual-screens.json; a walk that pictures
 * one not listed there, or skips one, fails. The baselines workflow uses the same list to check
 * that a new set of pictures is whole.
 *
 * Run against the preview build (docs/runbook.md, "Preview before promote"):
 * DEMO_PREVIEW=1 pnpm test:e2e:demo. The same walks and the same approved pictures, served from
 * /tummy-time-app/preview/ the way GitHub Pages serves it.
 */

/** The project whose screens go on the review sheet. */
const SHEET_PROJECT = "v390-light";

/**
 * Problems the gate found on main that another branch is fixing. Each one still shows on the
 * review sheet, marked known, and does not fail the gate. When the fix lands the problem stops
 * happening, and the gate fails until its line here is deleted, so this list cannot go stale.
 * Never add a line to get a green build for new work: fix the screen.
 */
const KNOWN_ISSUES: readonly {
  rule: Finding["rule"];
  /** Screens (the names below) and projects it happens on. */
  screens: RegExp;
  projects: RegExp;
  /** Part of the finding's message, to tell it from another finding of the same rule. */
  message: RegExp;
  /**
   * When set, only a finding about an element matching this CSS selector is known: the element
   * the finding is about is the last of its tags (for a halo, the element drawing the ring).
   */
  element?: string;
  /** What is wrong and which branch or PR fixes it. */
  fixedBy: string;
}[] = [
  {
    rule: "tab-bar",
    screens: /./,
    projects: /./,
    message: /^The tab label "When to call" wraps onto two lines\.$/,
    fixedBy: 'the bottom bar redesign on claude/nav-five-tabs; "When to call" wraps at every width',
  },
  {
    rule: "overlap",
    screens: /^crying-1-breath/,
    projects: /./,
    message: /^The ring drawn around .* spreads over /,
    element: ".breathe__circle",
    fixedBy:
      "the Baby crying redesign on claude/crying-design (PR #92); the breathing circle's outer " +
      "halo (2rem box-shadow spread, 1.125rem margin) is painted over the words above it and " +
      "the button below. Only the breathing circle: a halo from anything else still fails",
  },
];

/**
 * What every name the app stores under in this browser starts with: "preview-" when the tests
 * run against the preview build (DEMO_PREVIEW=1), nothing for the live demo (src/storage-names.ts).
 */
const STORAGE_PREFIX =
  process.env.DEMO_PREVIEW === "1" ? demoBuild(PREVIEW_BASE).storagePrefix : "";

/** The fake clock's start: a weekday morning, so the greeting and the sample week never change. */
const START = new Date("2026-03-04T15:00:00Z");

test.use({ timezoneId: "America/New_York", locale: "en-US" });

/** Waits for fonts and for every picture in sight to finish loading, without the page's clock. */
async function settle(page: Page): Promise<void> {
  await page.mouse.move(0, 0);
  for (let i = 0; i < 100; i++) {
    const ready = await page.evaluate(
      () =>
        document.fonts.status === "loaded" &&
        [...document.images].every((img) => {
          const box = img.getBoundingClientRect();
          const inSight = box.width > 0 && box.top < window.innerHeight && box.bottom > 0;
          return !inSight || img.complete;
        }),
    );
    if (ready) return;
    await page.waitForTimeout(100);
  }
  throw new Error("Fonts or pictures did not finish loading.");
}

/**
 * Runs work with the window as tall as the whole screen. The page scrolls inside .app-scroll,
 * whose height follows the window, so a taller window shows every part of the screen at once,
 * with the bottom bar under it, the way a person sees each part when they scroll. Nothing in the
 * app changes; the window goes back to the phone's size after.
 */
async function wholeScreen<T>(page: Page, work: () => Promise<T>): Promise<T> {
  const size = page.viewportSize();
  if (!size) throw new Error("The visual gate needs a fixed viewport.");
  try {
    let height = size.height;
    // Settle before each measure: a picture or a font that lands late makes the screen taller.
    for (let i = 0; i < 5; i++) {
      await settle(page);
      const hidden = await page
        .locator(".app-scroll")
        .evaluate((el) => el.scrollHeight - el.clientHeight);
      if (hidden <= 0) break;
      height = Math.min(height + hidden, 16_000);
      await page.setViewportSize({ width: size.width, height });
    }
    return await work();
  } finally {
    await page.setViewportSize(size);
  }
}

/**
 * The page's clock is a fake one that starts at START and runs at real speed. freeze() stops it
 * at a set point, so a running timer or the breathing circle looks the same in every picture.
 * Tests never run axe while it is stopped: axe waits on timers.
 */
async function freeze(page: Page): Promise<number> {
  const now = await page.evaluate(() => Date.now());
  const at = now + 1000;
  await page.clock.pauseAt(at);
  return at;
}

/** Parts of a screen left out of the compare: a new family's code is random; About's version
 * line is the build's commit. */
function masks(page: Page) {
  return [page.locator(".family-code"), page.getByTestId("build-version")];
}

/**
 * Every localStorage key and IndexedDB database this page's origin holds belongs to this build:
 * all start with STORAGE_PREFIX in the preview, and none starts with "preview-" in the live demo,
 * so the two, served from one origin on GitHub Pages, never share or reset each other's data.
 * The names in `present` must be there (without the prefix), so the check is never empty.
 */
async function expectOwnStorage(
  page: Page,
  present: { local?: string[]; databases?: string[] },
): Promise<void> {
  const held = await page.evaluate(async () => ({
    local: Object.keys(localStorage),
    databases:
      "databases" in indexedDB ? (await indexedDB.databases()).map((d) => d.name ?? "") : null,
  }));
  const own = (name: string) =>
    STORAGE_PREFIX === "" ? !name.startsWith("preview-") : name.startsWith(STORAGE_PREFIX);
  expect(
    held.local.filter((k) => !own(k)),
    "localStorage keys of another build",
  ).toEqual([]);
  for (const k of present.local ?? []) expect(held.local).toContain(`${STORAGE_PREFIX}${k}`);
  // Older WebKit has no indexedDB.databases(); the localStorage check still runs there.
  if (held.databases !== null) {
    expect(
      held.databases.filter((d) => !own(d)),
      "databases of another build",
    ).toEqual([]);
    for (const d of present.databases ?? []) {
      expect(held.databases).toContain(`${STORAGE_PREFIX}${d}`);
    }
  }
}

/** Everything one walk needs: shoot() checks and pictures a screen; done() fails on problems. */
function camera(page: Page, info: TestInfo, walk: number) {
  const project = info.project.name;
  const sheet = project === SHEET_PROJECT;
  const problems: string[] = [];
  const listed = SCREENS.walks[walk - 1] ?? [];
  if (!SCREENS.projects.includes(project)) {
    throw new Error(`Project ${project} is not in e2e-demo/visual-screens.json.`);
  }
  let n = 0;

  return {
    /**
     * Pictures the screen (frozen if the clock is stopped; it is started again after), then
     * checks it. title is what a person calls the screen, for the sheet and the report.
     */
    async shoot(name: string, title: string): Promise<void> {
      n += 1;
      if (listed[n - 1] !== name) {
        throw new Error(
          `Walk ${String(walk)} pictures "${name}" as screen ${String(n)}, but ` +
            `e2e-demo/visual-screens.json lists "${listed[n - 1] ?? "nothing"}" there. ` +
            "Change the list in the same PR (and make the pictures again).",
        );
      }
      const key = screenKey(walk, n, name);
      await settle(page);
      const picture = await wholeScreen(page, async () => {
        await expect
          .soft(page, `${title} looks as approved`)
          // A tall screen on an iPhone (3 device pixels per CSS pixel) takes a few seconds.
          .toHaveScreenshot(`${key}.png`, { mask: masks(page), timeout: 30_000 });
        if (!sheet) return null;
        const png = await page.screenshot({ animations: "disabled", caret: "hide", scale: "css" });
        return { png, height: page.viewportSize()?.height ?? 0 };
      });
      await page.clock.resume();

      const findings = await checkScreen(page, title, sheet);
      const { more, boxes } = await wholeScreen(page, async () => ({
        more: await checkWholeScreen(page),
        boxes: await taggedBoxes(page),
      }));
      findings.push(...more);
      // Which tagged elements match each known issue's element selector, asked of the page
      // while the tags are still on.
      const matching = await page.evaluate(
        (selectors) =>
          selectors.map((sel) =>
            sel === null
              ? []
              : [...document.querySelectorAll<HTMLElement>("[data-vg]")]
                  .filter((el) => el.matches(sel))
                  .map((el) => el.dataset.vg ?? ""),
          ),
        KNOWN_ISSUES.map((k) => k.element ?? null),
      );
      const isKnown = (k: (typeof KNOWN_ISSUES)[number], f: Finding): boolean => {
        if (k.rule !== f.rule || !k.message.test(f.message)) return false;
        if (k.element === undefined) return true;
        const about = f.tags.at(-1);
        return about !== undefined && (matching[KNOWN_ISSUES.indexOf(k)] ?? []).includes(about);
      };
      const knownFor = findings.map((f) =>
        KNOWN_ISSUES.find((k) => k.screens.test(name) && k.projects.test(project) && isKnown(k, f)),
      );
      findings.forEach((f, i) => {
        if (f.hard && !knownFor[i]) problems.push(`${title}: ${f.message}`);
      });
      for (const k of KNOWN_ISSUES) {
        if (!k.screens.test(name) || !k.projects.test(project)) continue;
        if (!findings.some((f) => isKnown(k, f))) {
          problems.push(
            `${title}: the known issue "${k.fixedBy}" no longer happens. Delete its line in KNOWN_ISSUES.`,
          );
        }
      }
      if (picture) {
        const flags: SheetFlag[] = findings.map((f, i) => {
          const known = knownFor[i];
          return {
            rule: f.rule,
            hard: f.hard,
            message: f.message,
            ...(known ? { known: known.fixedBy } : {}),
            boxes: f.tags.flatMap((t) => {
              const box = boxes[t];
              return box ? [box] : [];
            }),
          };
        });
        const width = page.viewportSize()?.width ?? 0;
        writeShot({ key, title, width, height: picture.height, flags }, picture.png);
      }
      await untag(page);
    },
    done(): void {
      if (n !== listed.length) {
        problems.push(
          `Walk ${String(walk)} pictured ${String(n)} screens, but e2e-demo/visual-screens.json ` +
            `lists ${String(listed.length)}. Change the list in the same PR.`,
        );
      }
      expect(problems, `Problems found on ${project}`).toEqual([]);
    },
  };
}

const nav = (page: Page) => page.getByRole("navigation", { name: "Main" });
const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const h2 = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 2, name });

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: START });
});

test("first open and getting started", async ({ page }, info) => {
  test.setTimeout(240_000);
  const cam = camera(page, info, 1);
  await page.goto("./");
  await expect(h1(page)).toHaveText("TeleTummy");
  await cam.shoot("home-first-open", "Home, first open");
  await page.locator('a[href="/getting-started"]').first().click();
  await expect(h1(page)).toHaveText("Getting started");
  await cam.shoot("getting-started-1", "Getting started, question 1");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("alert")).toHaveText("Pick one answer to go on.");
  await cam.shoot("getting-started-1-no-answer", "Getting started, no answer picked");
  const answers = [
    "2 to 4 months",
    "Early (28 to 33 weeks)",
    "None of these, or not sure",
    "My baby cries or fusses",
  ];
  for (const [i, answer] of answers.entries()) {
    await page.getByLabel(answer).check();
    const nextAnswer = answers[i + 1];
    if (nextAnswer !== undefined) {
      await page.getByRole("button", { name: "Next" }).click();
      await expect(page.getByLabel(nextAnswer)).toBeVisible();
      const q = String(i + 2);
      await cam.shoot(`getting-started-${q}`, `Getting started, question ${q}`);
    }
  }
  await page.getByRole("button", { name: "See my plan" }).click();
  await expect(h1(page)).toHaveText("Your plan");
  await cam.shoot("your-plan", "Your plan");
  await nav(page).getByRole("link", { name: "Home" }).click();
  await expect(h2(page, "Your next lesson")).toBeVisible();
  await cam.shoot("home-with-plan", "Home, with a plan");
  await expectOwnStorage(page, { local: ["tummy-plan"] });
  cam.done();
});

test("lessons and every step of lesson 1a", async ({ page }, info) => {
  test.setTimeout(240_000);
  const cam = camera(page, info, 2);
  await page.goto("./");
  await nav(page).getByRole("link", { name: "Lessons" }).click();
  await expect(h1(page)).toHaveText("Lessons");
  await cam.shoot("lessons", "Lessons");
  await page.getByRole("link", { name: /^What Is Tummy Time\?/ }).click();
  await expect(h1(page)).toHaveText("What Is Tummy Time?");
  await expect(page.getByText("Step 1 of 6")).toBeVisible();
  await cam.shoot("lesson-1a-step-1-intro", "Lesson 1a, step 1: intro");
  await page.getByRole("button", { name: "Let's go" }).click();
  await expect(h2(page, /^Awake to play/)).toBeVisible();
  await cam.shoot("lesson-1a-step-2-learn", "Lesson 1a, step 2: learn");
  await page.getByRole("button", { name: "Let's practice" }).click();
  await expect(page.getByText("Picture 1 of 3")).toBeVisible();
  await cam.shoot("lesson-1a-step-3-picture-1", "Lesson 1a, step 3: picture 1");
  for (const [n, pick] of [
    [1, "Tummy time"],
    [2, "Safe sleep"],
    [3, "Neither"],
  ] as const) {
    if (n > 1) await page.getByRole("button", { name: "Next picture" }).click();
    await expect(page.getByText(`Picture ${String(n)} of 3`)).toBeVisible();
    await page.getByLabel(pick).check();
    await expect(page.getByText("That's right.")).toBeVisible();
    await cam.shoot(
      `lesson-1a-step-3-picture-${String(n)}-answered`,
      `Lesson 1a, step 3: picture ${String(n)} answered`,
    );
  }
  await page.getByRole("button", { name: "Keep going" }).click();
  await expect(h2(page, "Remember")).toBeVisible();
  await cam.shoot("lesson-1a-step-4-remember", "Lesson 1a, step 4: remember");
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(h2(page, "Tummy to tummy")).toBeVisible();
  await cam.shoot("lesson-1a-step-5-tummy-to-tummy", 'Lesson 1a, step 5: "Tummy to tummy"');
  await page.getByRole("button", { name: "I did it" }).click();
  await expect(page.getByRole("heading", { name: "How did it go?" })).toBeVisible();
  await cam.shoot("lesson-1a-step-5-how-did-it-go", "Lesson 1a, step 5: how did it go");
  await page.getByRole("button", { name: "It went okay." }).click();
  await expect(page.getByText("Thanks for telling us.")).toBeVisible();
  await cam.shoot("lesson-1a-step-6-finish", "Lesson 1a, step 6: finish");
  // Stopped clock: the "Lesson done" bar stays up for the picture instead of timing out.
  await freeze(page);
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("Done. Nice work.")).toBeVisible();
  await cam.shoot("lesson-1a-done", "Lesson 1a, done");
  cam.done();
});

test("every step of Baby crying", async ({ page }, info) => {
  test.setTimeout(240_000);
  const cam = camera(page, info, 3);
  await page.goto("./");
  await page.getByRole("link", { name: /^Baby crying\? Try this/ }).click();
  await expect(h1(page)).toHaveText("Baby crying? Try this");
  await cam.shoot("crying-1-breathe", "Baby crying, step 1: breathe");
  // Stopped clock: the first breath in, two seconds along, in every picture.
  await freeze(page);
  await page.getByRole("button", { name: "Start breathing" }).click();
  await page.clock.runFor(2000);
  await expect(page.locator(".breathe__word")).toHaveText("Breathe in");
  await cam.shoot("crying-1-breathing", "Baby crying, step 1: breathing");
  await page.getByRole("button", { name: /^(Try one thing|Done)$/ }).click();
  await expect(h2(page, "Try one thing")).toBeVisible();
  await cam.shoot("crying-2-try", "Baby crying, step 2: try one thing");
  await page.getByRole("button", { name: /chest/ }).click();
  await expect(h2(page, "How is it going?")).toBeVisible();
  await cam.shoot("crying-3-how", "Baby crying, step 3: how is it going");
  await page.getByRole("button", { name: "Still crying" }).click();
  await expect(h2(page, "It is OK to stop")).toBeVisible();
  await cam.shoot("crying-3-stop", "Baby crying, step 3: it is OK to stop");
  await page.getByRole("button", { name: "Try another idea" }).click();
  await page.getByRole("button", { name: /chest/ }).click();
  await page.getByRole("button", { name: "Better. Keep going" }).click();
  await expect(h2(page, "Nice work")).toBeVisible();
  await cam.shoot("crying-3-good", "Baby crying, step 3: nice work");
  cam.done();
});

test("sign-in, log, timer running, About and When to call", async ({ page }, info) => {
  test.setTimeout(240_000);
  const cam = camera(page, info, 4);
  await page.goto("./");
  await page.locator('header a[href="/sign-in"]').click();
  await expect(h1(page)).toHaveText("Sign in");
  await cam.shoot("sign-in", "Sign in");
  await page.getByRole("link", { name: "Sign in with a family code" }).first().click();
  await expect(h1(page)).toHaveText("Sign in with a family code");
  await cam.shoot("sign-in-family-code", "Sign in with a family code");
  await page.getByRole("textbox", { name: "Family code", exact: true }).fill("DEMQ 2345 TEST");
  await page.getByLabel("PIN", { exact: true }).fill("246810");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  // Signing in takes the phone to the Log by itself (SignIn.tsx), so wait for that instead of
  // tapping the Log tab: a tap while the sign-in is still finishing is an open app problem
  // (docs/testing/open-issues.md), and the Sign in button cannot tell us it is over, because it
  // only changes its name to "Signing in..." while it works.
  await sayWhoIAm(page, "Jordan");
  await expect(h2(page, "This week")).toBeVisible();
  await cam.shoot("log", "Log, signed in");
  await page.getByRole("link", { name: "Start tummy time" }).click();
  await expect(h1(page)).toHaveText("Start tummy time");
  await cam.shoot("timer-ready", "Start tummy time, ready");
  // Stopped clock: the timer reads 1:05 in every picture.
  await freeze(page);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.clock.runFor(65_000);
  await expect(page.getByRole("timer")).toHaveText(/1:05/);
  await cam.shoot("timer-running", "Start tummy time, timer running");
  await page.getByRole("button", { name: "Stop and save" }).click();
  await expect(page.getByText(/Saved .* of tummy time/)).toBeVisible();
  await nav(page).getByRole("link", { name: "Home" }).click();
  await page.getByRole("link", { name: "About this app" }).click();
  await expect(h1(page)).toHaveText("About this app");
  // The version line (where the build has one) names the commit CI built.
  const version = page.getByTestId("build-version");
  if (process.env.GITHUB_SHA && (await version.count()) > 0) {
    await expect(version).toContainText(process.env.GITHUB_SHA.slice(0, 7));
  }
  // The demo's own panel loads on its own after the page (lazy), so wait for it, or the picture
  // can be taken before it is there (seen once on iphone-13).
  await expect(page.getByRole("button", { name: "Reset the demo" })).toBeVisible();
  await cam.shoot("about", "About this app");
  await nav(page).getByRole("link", { name: "When to call" }).click();
  await expect(h1(page)).toHaveText("When to call");
  await cam.shoot("when-to-call", "When to call");
  await expectOwnStorage(page, { local: ["tummy-demo-server"], databases: ["tummy-time"] });
  cam.done();
});

test("a new family shares its family code", async ({ page }, info) => {
  test.setTimeout(240_000);
  const cam = camera(page, info, 5);
  await page.goto("./");
  await nav(page).getByRole("link", { name: "Log" }).click();
  await expect(h1(page)).toHaveText("Welcome");
  await page.locator('a[href="/create-family"]').first().click();
  await expect(h1(page)).toHaveText("Create a family");
  // Made-up sample sign-in (docs/demo.md); it lives only in this test's browser.
  await page.getByLabel("Email", { exact: true }).fill("sam@example.test");
  await page.getByLabel("Password", { exact: true }).fill("green boats sing at noon");
  await page
    .getByLabel("Type the password again", { exact: true })
    .fill("green boats sing at noon");
  await page.getByRole("button", { name: "Create family" }).click();
  await expect(h1(page)).toHaveText("Your family is ready");
  await page.getByRole("link", { name: "Share with a caregiver" }).click();
  await expect(h1(page)).toHaveText("Share with a caregiver");
  await expect(page.locator(".family-code")).toBeVisible();
  await cam.shoot("account-share", "Share with a caregiver");
  cam.done();
});

/**
 * Proof that the compare is strict enough (playwright.demo.config.ts: threshold 0.1, at most 10
 * different pixels): Home's first screen matches its approved picture, and then, with one word on
 * it changed, does not. The new word has the same number of letters, so nothing on the screen
 * moves; only the word's own pixels differ. Runs on one Chromium and one WebKit project. Never
 * while making pictures (--update-snapshots), because then it would save the changed screen.
 */
test("one changed word fails the picture compare", async ({ page }, info) => {
  test.skip(
    !["v390-light", "iphone-13"].includes(info.project.name),
    "One Chromium and one WebKit project are enough.",
  );
  test.skip(
    info.config.updateSnapshots === "all" || info.config.updateSnapshots === "changed",
    "Making pictures: this test would save the changed screen as approved.",
  );
  test.setTimeout(120_000);
  await page.goto("./");
  await expect(h1(page)).toHaveText("TeleTummy");
  const picture = `${screenKey(1, 1, "home-first-open")}.png`;
  const compare = () =>
    wholeScreen(page, () =>
      expect(page).toHaveScreenshot(picture, { mask: masks(page), timeout: 10_000 }),
    );

  // 1. Unchanged, it matches, so the failure below can only be the word.
  await compare();

  // 2. The first word of five or more letters in the page's text, each letter moved one on.
  const change = await page.evaluate(() => {
    const walk = document.createTreeWalker(
      document.querySelector("main") ?? document.body,
      NodeFilter.SHOW_TEXT,
    );
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const word = /\b[a-z]{5,}\b/.exec(n.textContent ?? "")?.[0];
      if (!word || !n.parentElement?.checkVisibility()) continue;
      // a to b, b to c ... z to a: the word matched only a to z, so a plain replace is safe.
      const swapped = word.replace(/[a-z]/g, (c) =>
        String.fromCharCode(((c.charCodeAt(0) - 97 + 1) % 26) + 97),
      );
      n.textContent = (n.textContent ?? "").replace(word, swapped);
      return { word, swapped };
    }
    return null;
  });
  expect(change, "a word to change on Home").not.toBeNull();

  let error = "";
  try {
    await compare();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  const differ = /(\d+) pixels/.exec(error)?.[1] ?? "?";
  const note = `"${change?.word ?? ""}" to "${change?.swapped ?? ""}": ${differ} pixels differ`;
  info.annotations.push({ type: "one changed word", description: note });
  // In the CI log too, so the size of the gap between "one word" and the limit is on record.
  console.log(`One changed word on ${info.project.name}: ${note} (limit: 10).`);
  expect(error, `Changing "${change?.word ?? ""}" must fail the compare`).toMatch(
    /pixels .*different/,
  );
});
