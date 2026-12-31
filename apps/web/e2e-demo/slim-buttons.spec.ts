import { expect, test, type Page } from "@playwright/test";
import { sidewaysOverflow, tapBox, type PressBox } from "../e2e/layout";
import { openTheTimer } from "../e2e/timer-helpers";

/**
 * Slim buttons (walkthrough chapter 47), measured in a real browser. A button is drawn at
 * --control-height (40 px) or, when large, --control-height-large (48 px); an invisible tap layer
 * (.btn::after) keeps the area a finger can press at least 44 px tall. These checks read what the
 * browser drew and ask the browser what a press lands on, so they fail if the pill grows back,
 * the layer stops taking presses, or a layer reaches over another control.
 *
 * Three walks, each at 360 x 780, 390 x 844 and 430 x 932, light and dark, each in a fresh page:
 * signed out; signed in as the sample family (every screen the tour opens, and the log after a
 * delete, when Undo shows); and a guided lesson step by step, then the "Let's check in" dialog in
 * both of its states. The sizes and themes are set here, not by the project, so the tests run in
 * only three projects: android (Chromium) and the two iPhones (WebKit, Safari's engine), once the
 * config has them (RUNS_IN below). A last test checks the measure itself: a layer that is cut off
 * or covered must not count.
 */

const SIZES = [
  [360, 780],
  [390, 844],
  [430, 932],
] as const;

/**
 * The projects these tests run in. android is Chromium. iphone-13 and iphone-se are WebKit, the
 * engine Safari uses on an iPhone; the visual-gate config (PR 94) adds them, and until it does no
 * project has those names, so this list changes nothing. The walks set their own widths (SIZES),
 * so a project's own width (the iPhone SE's 320 px, the iPhone 13's 390 px) does not limit them.
 * What the two iPhones still differ in is pixel ratio (2 and 3; android's Pixel 5 is 2.75), which
 * changes how the tap layer's 2.5 px edges round to screen pixels. The small-phone and large-phone
 * projects are Chromium at one other size each, which SIZES already covers.
 */
const RUNS_IN = new Set(["android", "iphone-13", "iphone-se"]);
const RUNS_IN_REASON = "runs in android (Chromium) and the two iPhones (WebKit) only";

interface Measured {
  text: string;
  /** "default" and "large" follow the tokens; "own" is a button with its own height rule. */
  kind: "default" | "large" | "own";
  ownClass: string;
  height: number;
  width: number;
  /** The height the button would be with no minimum: its words, padding and border. */
  natural: number;
  /** The height the tokens ask for, in px. */
  token: number;
  press: { width: number; height: number };
  /** Probes at the press area's edges that did not land on the button. */
  missed: string[];
  /** The tap layer paints nothing. */
  layerPaint: string;
  /** Words cut off at the side. */
  clipped: boolean;
  /** Other controls this one's press area or box overlaps. */
  overlaps: string[];
}

/**
 * Buttons with their own height rule, owned elsewhere: Home's "Start tummy time" tile
 * (.home-tile, 48 px since the Dec 30 pick, icon beside the words) and the timer's Start and Stop (96 px).
 */
const OWN = ["home-tile", "timer-panel__button"];

/**
 * Where to look: a screen, or the open dialog. A modal dialog makes the page behind it inert and
 * covers it, so then only the dialog's buttons are measured, and only its controls are neighbours.
 */
type Scope = "screen" | "dialog";

async function measureButtons(page: Page, scope: Scope): Promise<Measured[]> {
  const buttons = page.locator(
    scope === "dialog" ? "dialog[open] .btn:visible" : ".app-main .btn:visible",
  );
  const out: Measured[] = [];
  for (let i = 0; i < (await buttons.count()); i += 1) {
    const button = buttons.nth(i);
    await button.evaluate((el) => {
      el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    });
    // The press area as the 44 px checks everywhere else measure it (../e2e/layout.ts), so this
    // test also proves that measure true: every edge it finds must take a press.
    const press = await tapBox(button);
    out.push(
      await button.evaluate(
        (el, [own, area, scope]: [string[], PressBox, Scope]) => {
          const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
          const tokenPx = (name: string): number =>
            Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) *
            rem;
          const label = (node: Element): string =>
            (node.getAttribute("aria-label") ?? node.textContent)
              .trim()
              .replace(/\s+/g, " ")
              .slice(0, 40);
          const r = el.getBoundingClientRect();
          const ownClass = own.find((c) => el.classList.contains(c)) ?? "";
          const large = el.classList.contains("btn--large");
          const token = tokenPx(large ? "--control-height-large" : "--control-height");

          const layer = getComputedStyle(el, "::after");
          const layerPaint = [
            layer.backgroundColor === "rgba(0, 0, 0, 0)" ? "" : `fill ${layer.backgroundColor}`,
            layer.boxShadow === "none" ? "" : "shadow",
            Number.parseFloat(layer.borderTopWidth) > 0 ? "border" : "",
            layer.content === "none" || layer.content === '""' ? "" : `content ${layer.content}`,
          ]
            .filter(Boolean)
            .join(", ");

          // Ask the browser what a press lands on: just inside the press area's top and bottom
          // edges, and just outside the drawn pill, at both ends of the button and its middle.
          const missed: string[] = [];
          const ys: [string, number][] = [
            ["press top", area.top + 1],
            ["press bottom", area.bottom - 1],
          ];
          if (area.top < r.top - 1) ys.push(["above the pill", r.top - 1]);
          if (area.bottom > r.bottom + 1) ys.push(["below the pill", r.bottom + 1]);
          // The ends are probed where a pill's round end meets its straight edge (half its
          // height in): a press in the rounded-off corner misses on any button, and should.
          const end = Math.min(r.width / 2, Math.max(24, r.height / 2));
          const xs: [string, number][] = [
            ["left", r.left + end],
            ["middle", r.left + r.width / 2],
            ["right", r.right - end],
          ];
          for (const [yName, y] of ys) {
            for (const [xName, x] of xs) {
              const hit = document.elementFromPoint(x, y);
              if (!hit || !(hit === el || el.contains(hit))) {
                missed.push(`${yName} ${xName}: ${hit ? hit.tagName.toLowerCase() : "nothing"}`);
              }
            }
          }

          // Nothing else a finger can press sits inside this button's press area.
          const overlaps: string[] = [];
          const controls = document.querySelectorAll(
            `${scope === "dialog" ? "dialog[open]" : ".app-shell"} :is(a[href], button, input:not([type=hidden]), select, textarea, summary)`,
          );
          for (const other of controls) {
            if (other === el || el.contains(other) || other.contains(el)) continue;
            const o = other.getBoundingClientRect();
            if (o.width === 0 || o.height === 0) continue;
            const across = Math.min(area.right, o.right) - Math.max(area.left, o.left);
            const down = Math.min(area.bottom, o.bottom) - Math.max(area.top, o.top);
            if (across > 0.5 && down > 0.5) overlaps.push(label(other));
          }

          // Last, as it moves things: its height with no minimum, its words, padding and border
          // alone. Set through the CSSOM, which the page's security policy allows (it refuses a
          // style attribute). A shorter page can pull the scroll back, so that is put back too.
          const scroller = el.closest(".app-scroll");
          const scrollTop = scroller?.scrollTop ?? 0;
          (el as HTMLElement).style.setProperty("min-height", "0px", "important");
          const natural = el.getBoundingClientRect().height;
          (el as HTMLElement).style.removeProperty("min-height");
          if (scroller) scroller.scrollTop = scrollTop;

          return {
            text: label(el),
            kind: ownClass ? ("own" as const) : large ? ("large" as const) : ("default" as const),
            ownClass,
            height: r.height,
            width: r.width,
            natural,
            token,
            press: { width: area.width, height: area.height },
            missed,
            layerPaint,
            clipped: el.scrollWidth > el.clientWidth + 1,
            overlaps,
          };
        },
        [OWN, press, scope] as [string[], PressBox, Scope],
      ),
    );
  }
  return out;
}

/**
 * Press areas that overlap: every control in scope measured by pressBox in one scroll position,
 * then each pair with a button in it compared. A tap layer that reaches into a neighbour's own
 * layer or box would take part of its presses, so no two may share any area (half a pixel of
 * rounding aside). A control inside another one (a word inside a link) is not a neighbour, and
 * neither is one in another scrolling box: the page scrolls inside .app-scroll, so a button
 * scrolled off the top can sit, in screen pixels, where the hidden skip link waits above the
 * header. Two boxes that scroll apart never meet on the screen; one laid over another where it
 * shows is caught by pressBox's own hit test.
 */
async function overlappingPressAreas(page: Page, scope: Scope): Promise<string[]> {
  const controls = page.locator(
    `${scope === "dialog" ? "dialog[open]" : ".app-shell"} :is(a[href], button, input:not([type=hidden]), select, textarea, summary)`,
  );
  const facts = await controls.evaluateAll((els) => {
    const scrollers: Element[] = [];
    // The nearest box that scrolls, as a number (0: the page itself).
    const scroller = (el: Element): number => {
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (/auto|scroll|overlay/.test(`${s.overflowX} ${s.overflowY}`)) {
          if (!scrollers.includes(a)) scrollers.push(a);
          return scrollers.indexOf(a) + 1;
        }
      }
      return 0;
    };
    return els.map((el, i) => {
      const style = getComputedStyle(el);
      return {
        i,
        scroller: scroller(el),
        shown: style.display !== "none" && style.visibility !== "hidden",
        button: el.classList.contains("btn"),
        label: (el.getAttribute("aria-label") ?? el.textContent)
          .trim()
          .replace(/\s+/g, " ")
          .slice(0, 40),
        related: els.flatMap((other, j) =>
          j !== i && (el.contains(other) || other.contains(el)) ? [j] : [],
        ),
      };
    });
  });
  // The press areas are all taken where the page rests now (pressBox puts back any scrolling).
  const areas = new Map<number, PressBox>();
  for (const f of facts) {
    if (!f.shown) continue;
    const box = await tapBox(controls.nth(f.i));
    if (box.width > 0 && box.height > 0) areas.set(f.i, box);
  }
  const clashes: string[] = [];
  for (const a of facts) {
    for (const b of facts) {
      if (b.i <= a.i || !(a.button || b.button) || a.related.includes(b.i)) continue;
      if (a.scroller !== b.scroller) continue;
      const [p, q] = [areas.get(a.i), areas.get(b.i)];
      if (!p || !q) continue;
      const across = Math.min(p.right, q.right) - Math.max(p.left, q.left);
      const down = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (across > 0.5 && down > 0.5) {
        clashes.push(`"${a.label}" and "${b.label}" share ${down.toFixed(1)} px`);
      }
    }
  }
  return clashes;
}

/** The screen's title, which shows the tap has finished opening it. */
async function titled(page: Page, heading: string | RegExp): Promise<void> {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
}

/** Opens a tab of the bottom bar: Home, Timer or Lessons. */
async function tab(
  page: Page,
  name: "Home" | "Timer" | "Lessons",
  heading: string | RegExp,
): Promise<void> {
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name, exact: true })
    .click();
  await titled(page, heading);
}

/** Taps the first link to a screen in the page, as a person would (the demo's router is in memory). */
async function open(page: Page, path: string, heading: string | RegExp): Promise<void> {
  await page.locator(`.app-main a[href="${path}"]`).first().click();
  await titled(page, heading);
}

/** Opens When to call from the header's "Worried?", on every screen (it has no tab now). */
async function worried(page: Page): Promise<void> {
  await page
    .getByRole("banner")
    .getByRole("link", { name: /^Worried\?/ })
    .click();
  await titled(page, "When to call");
}

/**
 * Opens Welcome signed out. There is no Log tab now: the way in is the open timer's "Sign in to
 * keep a log" (the walks below open the timer first).
 */
async function toWelcome(page: Page): Promise<void> {
  await tab(page, "Timer", "Start tummy time");
  await open(page, "/welcome", "Welcome");
}

/**
 * Opens Your account. Signed in, the header's round button opens "Who is this for?", and Your
 * account is a row in it (ADR 0026); the header has no Account link any more.
 */
async function account(page: Page): Promise<void> {
  await page
    .getByRole("banner")
    .getByRole("button", { name: /open your account/ })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /^Your account/ })
    .click();
  await titled(page, "Your account");
}

/** Taps the first link to a screen anywhere, the header and the bottom bar included. */
async function visit(page: Page, path: string, heading: string | RegExp): Promise<void> {
  await page.locator(`a[href="${path}"]`).first().click();
  await titled(page, heading);
}

/** What one walk found: the kinds of button it met, and a row per button for the review. */
interface Tally {
  kinds: Set<string>;
  count: number;
  rows: string[];
}

/**
 * Measures every button on the screen (or in the open dialog) and checks it: drawn slim, a press
 * area at least 44 by 44 px that really takes the press, no overlap with a neighbour, an
 * invisible layer, no words cut off, and no sideways scroll.
 */
async function check(
  page: Page,
  screen: string,
  where: { width: number; theme: string },
  tally: Tally,
  scope: Scope = "screen",
): Promise<void> {
  // Let the fonts load and the screen's slide-in end, so every box is where it comes to rest (a
  // box measured halfway through the slide is 8 px off where a press lands).
  await page.mouse.move(0, 0);
  await page.evaluate(async () => {
    await document.fonts.ready;
    const ending = document
      .getAnimations()
      .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime));
    await Promise.all(ending.map((a) => a.finished.catch(() => undefined)));
  });
  if (scope === "screen") {
    // A dialog open over the screen would cover it: the walk must say it expects one.
    await expect(page.locator("dialog[open]"), `${screen}: no dialog open`).toHaveCount(0);
  }
  const at0 = `${screen}, ${String(where.width)} px, ${where.theme}`;
  const buttons = await measureButtons(page, scope);
  if (scope === "dialog")
    expect(buttons.length, `${at0}: buttons in the dialog`).toBeGreaterThan(0);
  for (const b of buttons) {
    const at = `${at0}: "${b.text}" (${b.kind}${b.ownClass ? ` ${b.ownClass}` : ""})`;
    tally.kinds.add(b.kind);
    tally.count += 1;
    if (where.width === 390 && where.theme === "light") {
      tally.rows.push(
        `${screen} | ${b.text} | ${b.kind} | ${b.height.toFixed(1)} | ${b.press.height.toFixed(1)}`,
      );
    }
    // Every button a finger can press is at least 48 by 48 px (--target-min, the store check),
    // and a press anywhere in that area, the layer above and below the pill included, lands on
    // this button. Half a pixel allows for a box on a fractional position.
    expect(b.press.height, `${at} tap height`).toBeGreaterThanOrEqual(47.5);
    expect(b.press.width, `${at} tap width`).toBeGreaterThanOrEqual(47.5);
    expect(b.missed, `${at} presses that missed`).toEqual([]);
    expect(b.overlaps, `${at} overlaps`).toEqual([]);
    expect(b.layerPaint, `${at} the tap layer is invisible`).toBe("");
    expect(b.clipped, `${at} words cut off`).toBe(false);
    if (b.kind === "own") {
      // Its own rule makes it taller than a target: the layer adds nothing.
      expect(b.press.height, `${at} layer adds nothing`).toBeCloseTo(b.height, 0);
      if (b.ownClass === "timer-panel__button") {
        expect(b.height, `${at} the timer's Start stays big`).toBeGreaterThanOrEqual(88);
      }
      continue;
    }
    // Drawn at the token's height, or taller only when its words need it (a label that wraps
    // at large text). Nothing else makes a button taller.
    expect(b.height, `${at} drawn height`).toBeCloseTo(Math.max(b.token, b.natural), 0);
    if (b.natural <= b.token) {
      expect(b.height, `${at} at most the new height`).toBeLessThanOrEqual(b.token + 0.5);
    }
  }
  expect(await sidewaysOverflow(page), `${at0} sideways scroll`).toBeLessThanOrEqual(0);
  // Neighbours: no two press areas overlap, layers included (a touching pair of slim buttons
  // would each reach 2.5 px into the other).
  expect(await overlappingPressAreas(page, scope), `${at0} press areas that overlap`).toEqual([]);
}

/** For the review: each button at 390 px, light. screen | words | kind | drawn | tap (px). */
function printTable(walk: string, tally: Tally): void {
  if (tally.rows.length === 0) return;
  console.log(`${walk}\nscreen | button | kind | drawn px | tap px\n${tally.rows.join("\n")}`);
}

const THEMES = ["light", "dark"] as const;

for (const theme of THEMES) {
  for (const [width, height] of SIZES) {
    const where = { width, theme };
    const size = `${String(width)} px, ${theme}`;

    test.describe(size, () => {
      test.beforeEach(async ({ page }, testInfo) => {
        test.skip(!RUNS_IN.has(testInfo.project.name), RUNS_IN_REASON);
        await page.emulateMedia({ colorScheme: theme });
        await page.setViewportSize({ width, height });
        await page.goto("/");
      });

      test("signed out: buttons are slim and their tap targets stay 44 px", async ({ page }) => {
        // The timer opens after the first lesson (ADR 0024). This walk measures the timer's own
        // buttons, so the lesson is marked done here, not for every test: the guided-lesson test
        // below walks that lesson itself and needs it not done yet.
        await openTheTimer(page);
        test.setTimeout(120_000);
        const tally: Tally = { kinds: new Set(), count: 0, rows: [] };
        await tab(page, "Home", "TeleTummy");
        await check(page, "Home", where, tally);
        await open(page, "/baby-crying", "Baby crying? Try this");
        await check(page, "Baby crying", where, tally);
        await tab(page, "Lessons", "Lessons");
        await page.locator(".lesson-rows a").first().click();
        await expect(page.locator(".lesson-rows")).toHaveCount(0);
        await titled(page, /.+/);
        await check(page, "A lesson", where, tally);
        await tab(page, "Timer", "Start tummy time");
        await check(page, "Timer", where, tally);
        await toWelcome(page);
        await check(page, "Welcome", where, tally);
        await open(page, "/sign-in", "Sign in");
        await check(page, "Sign in", where, tally);
        await toWelcome(page);
        await open(page, "/sign-in/family-code", "Sign in with a family code");
        await check(page, "Sign in with a family code", where, tally);
        await worried(page);
        await check(page, "When to call", where, tally);
        printTable("Signed out", tally);
        // The walk really met both sizes, so the checks above were not run on nothing.
        expect([...tally.kinds]).toEqual(expect.arrayContaining(["default", "large"]));
      });

      test("signed in: buttons are slim and their tap targets stay 44 px", async ({ page }) => {
        // The timer opens after the first lesson (ADR 0024). This walk measures the timer's own
        // buttons, so the lesson is marked done here, not for every test: the guided-lesson test
        // below walks that lesson itself and needs it not done yet.
        await openTheTimer(page);
        test.setTimeout(180_000);
        const tally: Tally = { kinds: new Set(), count: 0, rows: [] };
        // The sample family and its made-up week (docs/demo.md), as the screen tour signs in.
        await toWelcome(page);
        await open(page, "/sign-in/family-code", "Sign in with a family code");
        await page
          .getByRole("textbox", { name: "Family code", exact: true })
          .fill("DEMQ 2345 TEST");
        await page.getByLabel("PIN", { exact: true }).fill("246810");
        await page.getByRole("button", { name: "Sign in", exact: true }).click();
        // Signing in moves to the Log by itself, which first asks who is using the phone.
        await titled(page, "Who is using this phone?");
        await check(page, "Who is using", where, tally);
        await page.getByRole("radio", { name: "I'm new here" }).check();
        await check(page, "Who is using, new", where, tally);
        await page.getByLabel("Your first name or a nickname", { exact: true }).fill("Robin");
        await page.getByRole("radio", { name: "Sitter or other caregiver", exact: true }).check();
        await page.getByRole("button", { name: "Continue" }).click();
        await titled(page, "The basics");
        await check(page, "The basics", where, tally);
        await page.getByRole("link", { name: "Next: how to log" }).click();
        await titled(page, "How to log tummy time");
        await check(page, "How to log", where, tally);
        await page.getByRole("button", { name: "Done" }).click();
        await titled(page, "Log");
        await check(page, "Log", where, tally);
        // A logged time's own screen, where Delete lives; after Delete the Log shows Undo beside
        // its notice, among the other buttons.
        await page.locator(".log-entry a").first().click();
        await titled(page, "Tummy time");
        await check(page, "A logged time", where, tally);
        await page.getByRole("button", { name: "Delete this time" }).click();
        await titled(page, "Log");
        await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
        await check(page, "Log, after a delete", where, tally);
        await visit(page, "/log/add", "Add a time");
        await check(page, "Add a time", where, tally);
        await visit(page, "/", "TeleTummy");
        await check(page, "Home, signed in", where, tally);
        await visit(page, "/start-tummy-time", "Start tummy time");
        await check(page, "Timer, signed in", where, tally);
        await account(page);
        await check(page, "Your account", where, tally);
        await visit(page, "/account/who-is-logging", "Who is logging");
        await check(page, "Who is logging", where, tally);
        await page.locator(".caregiver-card__name a").first().click();
        await titled(page, /^Times logged by /);
        await check(page, "Times logged by", where, tally);
        await account(page);
        await visit(page, "/account/who-is-using", "Who is using this phone?");
        await check(page, "Change who is using", where, tally);
        await account(page);
        await visit(page, "/account/add-sign-in", "Add your own sign-in");
        await check(page, "Add your own sign-in", where, tally);
        printTable("Signed in", tally);
        expect(tally.count, "buttons measured signed in").toBeGreaterThan(0);
      });

      test("a guided lesson and the check-in dialog: buttons are slim and stay 44 px", async ({
        page,
      }) => {
        test.setTimeout(180_000);
        const tally: Tally = { kinds: new Set(), count: 0, rows: [] };
        const h2 = (name: string | RegExp) => page.getByRole("heading", { level: 2, name });
        await tab(page, "Lessons", "Lessons");
        await page.getByRole("link", { name: /^What Is Tummy Time/ }).click();
        await titled(page, "What Is Tummy Time?");
        await check(page, "Lesson, step 1", where, tally);
        await page.getByRole("button", { name: "Let's go" }).click();
        await expect(h2(/^Awake to play/)).toBeFocused();
        await check(page, "Lesson, step 2", where, tally);
        await page.getByRole("button", { name: "Let's practice" }).click();
        for (const [n, pick] of [
          [1, "Tummy time"],
          [2, "Safe sleep"],
          [3, "Neither"],
        ] as const) {
          await expect(page.getByText(`Picture ${String(n)} of 3`)).toBeVisible();
          if (n === 1) await check(page, "Lesson, a picture", where, tally);
          await page.getByLabel(pick).check();
          await expect(page.getByText("That's right.")).toBeVisible();
          if (n === 1) await check(page, "Lesson, a picture answered", where, tally);
          await page.getByRole("button", { name: n === 3 ? "Keep going" : "Next picture" }).click();
        }
        await expect(h2("Remember")).toBeFocused();
        await check(page, "Lesson, remember", where, tally);
        await page.getByRole("button", { name: "Got it" }).click();
        await expect(h2("Tummy to tummy")).toBeFocused();
        await check(page, "Lesson, try it", where, tally);
        await page.getByRole("button", { name: "I'll do that later" }).click();
        await expect(page.getByText("Saved. We'll ask you about it next time.")).toBeVisible();
        await check(page, "Lesson, saved for later", where, tally);
        await page.getByRole("button", { name: "Finish" }).click();
        await expect(page.getByText("Done. Nice work.")).toBeVisible();
        await check(page, "Lesson, done", where, tally);

        // A new visit: the gentle check-in opens over another lesson.
        await page.reload();
        await tab(page, "Lessons", "Lessons");
        await page.getByRole("link", { name: /^Why Tummy Time Matters/ }).click();
        const dialog = page.getByRole("dialog", { name: "Let's check in" });
        await expect(dialog).toBeVisible();
        await check(page, "Check-in dialog", where, tally, "dialog");
        await dialog.getByRole("button", { name: "Yes, I tried it" }).click();
        await expect(dialog.getByRole("heading", { name: "How did it go?" })).toBeFocused();
        await check(page, "Check-in dialog, how did it go", where, tally, "dialog");
        printTable("Lesson and dialog", tally);
      });
    });
  }
}

/**
 * The measure itself (pressBox in ../e2e/layout.ts), on three made-up buttons drawn with the real
 * .btn rules, 40 px tall: one free, one inside a box that cuts off what sticks out
 * (overflow: hidden), and one with something laid over the band above it. Only the free one may
 * count its layer; the other two must count as their drawn 40 px, below 44, so a 44 px check would
 * fail them. Styles are set through the CSSOM, which the page's security policy allows.
 */
test("the tap-area measure only counts a layer that really takes the press", async ({
  page,
}, testInfo) => {
  test.skip(!RUNS_IN.has(testInfo.project.name), RUNS_IN_REASON);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await titled(page, "TeleTummy");
  await page.evaluate(() => {
    const make = (id: string, top: number, kind: "free" | "clipped" | "covered") => {
      const frame = document.createElement("div");
      const set = (el: HTMLElement, styles: Record<string, string>) => {
        for (const [k, v] of Object.entries(styles)) el.style.setProperty(k, v);
      };
      set(frame, {
        position: "fixed",
        left: "20px",
        top: `${String(top)}px`,
        width: "300px",
        height: "40px",
        "z-index": "2147483000",
        ...(kind === "clipped" ? { overflow: "hidden" } : {}),
      });
      const button = document.createElement("button");
      button.type = "button";
      button.id = id;
      button.className = "btn btn--secondary";
      button.textContent = "Test";
      frame.append(button);
      if (kind === "covered") {
        const cover = document.createElement("div");
        set(cover, {
          position: "absolute",
          left: "0",
          top: "-4px",
          width: "100%",
          height: "4px",
          "z-index": "1",
        });
        frame.append(cover);
      }
      document.body.append(frame);
    };
    make("probe-free", 200, "free");
    make("probe-clipped", 320, "clipped");
    make("probe-covered", 440, "covered");
  });
  const drawn = async (id: string) =>
    page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().height);
  for (const id of ["probe-free", "probe-clipped", "probe-covered"]) {
    // Each really is drawn under 44 px, so there is a layer to measure.
    expect(await drawn(id), `${id} drawn`).toBeLessThan(44);
  }
  expect(
    (await tapBox(page.locator("#probe-free"))).height,
    "free layer counts",
  ).toBeGreaterThanOrEqual(44);
  const clipped = await tapBox(page.locator("#probe-clipped"));
  expect(clipped.height, "a clipped layer counts as the drawn size").toBeCloseTo(
    await drawn("probe-clipped"),
    1,
  );
  expect(clipped.height).toBeLessThan(44);
  const covered = await tapBox(page.locator("#probe-covered"));
  expect(covered.height, "a covered layer counts as the drawn size").toBeCloseTo(
    await drawn("probe-covered"),
    1,
  );
  expect(covered.height).toBeLessThan(44);
});
