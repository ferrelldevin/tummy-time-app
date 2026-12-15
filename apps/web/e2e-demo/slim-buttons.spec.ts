import { expect, test, type Page } from "@playwright/test";
import { sidewaysOverflow, tapBox, type PressBox } from "../e2e/layout";

/**
 * Slim buttons (walkthrough chapter 47), measured in a real browser. A button is drawn at
 * --control-height (40 px) or, when large, --control-height-large (48 px); an invisible tap layer
 * (.btn::after) keeps the area a finger can press at least 44 px tall. These checks read what the
 * browser drew and ask the browser what a press lands on, so they fail if the pill grows back,
 * the layer stops taking presses, or a layer reaches over another control.
 *
 * The sizes and themes are set here (360 x 780, 390 x 844 and 430 x 932, light and dark), so the
 * test runs once, in the android project.
 */

const SIZES = [
  [360, 780],
  [390, 844],
  [430, 932],
] as const;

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

/** Buttons with their own height rule, owned elsewhere: the Home hero and the timer's Start. */
const OWN = ["btn--hero", "timer-panel__button"];

async function measureButtons(page: Page): Promise<Measured[]> {
  const buttons = page.locator(".app-main .btn:visible");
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
        (el, [own, area]: [string[], PressBox]) => {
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
            ".app-shell :is(a[href], button, input:not([type=hidden]), select, textarea)",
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
        [OWN, press] as [string[], PressBox],
      ),
    );
  }
  return out;
}

/** The screen's title, which shows the tap has finished opening it. */
async function titled(page: Page, heading: string | RegExp): Promise<void> {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
}

/** Opens a tab of the bottom bar. */
async function tab(page: Page, name: string, heading: string | RegExp): Promise<void> {
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name, exact: true })
    .click();
  await titled(page, heading);
}

/** Taps the first link to a screen, as a person would (the demo's router is in memory). */
async function open(page: Page, path: string, heading: string | RegExp): Promise<void> {
  await page.locator(`.app-main a[href="${path}"]`).first().click();
  await titled(page, heading);
}

/** The screens with buttons on them, each reached by tapping. Signed out, no state needed. */
const WALK: [string, (page: Page) => Promise<void>][] = [
  ["Home", (page) => tab(page, "Home", "TeleTummy")],
  [
    "Baby crying",
    async (page) => {
      await tab(page, "Home", "TeleTummy");
      await open(page, "/baby-crying", "Baby crying? Try this");
    },
  ],
  [
    "A lesson",
    async (page) => {
      await tab(page, "Lessons", "Lessons");
      await page.locator(".lesson-rows a").first().click();
      await expect(page.locator(".lesson-rows")).toHaveCount(0);
      await titled(page, /.+/);
    },
  ],
  ["Timer", (page) => tab(page, "Timer", "Start tummy time")],
  ["Welcome", (page) => tab(page, "Log", "Welcome")],
  [
    "Sign in",
    async (page) => {
      await tab(page, "Log", "Welcome");
      await open(page, "/sign-in", "Sign in");
    },
  ],
  ["When to call", (page) => tab(page, "When to call", "When to call")],
];

test("buttons are slim, their tap targets stay 44 px, at 360, 390 and 430 px, light and dark", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "android", "runs once, in the android project");
  test.setTimeout(180_000);
  const seen = new Set<string>();
  const table: string[] = [];
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      for (const [screen, go] of WALK) {
        await go(page);
        // Let the fonts load and the screen's slide-in end, so every box is where it comes to
        // rest (a box measured halfway through the slide is 8 px off where a press lands).
        await page.mouse.move(0, 0);
        await page.evaluate(async () => {
          await document.fonts.ready;
          const ending = document
            .getAnimations()
            .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime));
          await Promise.all(ending.map((a) => a.finished.catch(() => undefined)));
        });
        const where = `${screen}, ${String(width)} px, ${theme}`;
        const buttons = await measureButtons(page);
        for (const b of buttons) {
          const at = `${where}: "${b.text}" (${b.kind}${b.ownClass ? ` ${b.ownClass}` : ""})`;
          seen.add(b.kind);
          if (width === 390 && theme === "light") {
            table.push(
              `${screen} | ${b.text} | ${b.kind} | ${b.height.toFixed(1)} | ${b.press.height.toFixed(1)}`,
            );
          }
          // Every button a finger can press is at least 44 by 44 px, and a press anywhere in
          // that area, the layer above and below the pill included, lands on this button.
          expect(b.press.height, `${at} tap height`).toBeGreaterThanOrEqual(44);
          expect(b.press.width, `${at} tap width`).toBeGreaterThanOrEqual(44);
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
          // Drawn at the token's height, or taller only when its words need it (a label that
          // wraps at large text). Nothing else makes a button taller.
          expect(b.height, `${at} drawn height`).toBeCloseTo(Math.max(b.token, b.natural), 0);
          if (b.natural <= b.token) {
            expect(b.height, `${at} at most the new height`).toBeLessThanOrEqual(b.token + 0.5);
          }
        }
        expect(await sidewaysOverflow(page), `${where} sideways scroll`).toBeLessThanOrEqual(0);
      }
    }
  }
  // For the review: each button at 390 px, light. screen | words | kind | drawn | tap (px).
  console.log(`screen | button | kind | drawn px | tap px\n${table.join("\n")}`);
  // The walk really met both sizes, so the checks above were not run on nothing.
  expect([...seen]).toEqual(expect.arrayContaining(["default", "large"]));
});
