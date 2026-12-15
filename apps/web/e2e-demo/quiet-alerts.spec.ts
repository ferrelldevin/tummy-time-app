import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { draftBoxes, expectDraftTag } from "../e2e/draft-tag";
import { doubleTextSize, sidewaysOverflow } from "../e2e/layout";

/**
 * The quiet notices (walkthrough chapter 44): no coloured side stripe on any alert, notice, the
 * When to call card or a lesson's key point, in a real browser at 360, 390 and 430 px, day and
 * night. Each screen is pictured into tour-shots/ (the "screen-tour" CI artifact) as
 * quiet-alerts-<width>-<theme>-<screen>.png for a person to look at.
 */

const OUT = resolve(import.meta.dirname, "..", "tour-shots");
const WIDTHS = [360, 390, 430] as const;
/** Lessons that are plain pages (not guided screens) and open from the start. */
const PLAIN_LESSONS = ["first-tries", "head-turns", "keep-it-going", "on-your-chest", "spit-up"];

interface Edge {
  left: number;
  right: number;
  shadowBar: string | null;
  pseudoBar: boolean;
}

/** The element's left and right border widths, any hard one-sided shadow, any ::before or ::after bar. */
function edges(el: Locator): Promise<Edge> {
  return el.evaluate((node) => {
    const s = getComputedStyle(node);
    let shadowBar: string | null = null;
    // Hard, as in no-side-stripes.test.ts: a sideways offset, no vertical offset or a smaller
    // one, and a blur of 2 px or less, or less than the offset.
    const hard = (layer: string) => {
      const nums = layer
        .replace(/[a-z]+\([^)]*\)/gi, "")
        .match(/-?[0-9.]+px/g)
        ?.map((n) => parseFloat(n)) ?? [0, 0, 0];
      const [x = 0, y = 0, blur = 0] = nums;
      return x !== 0 && Math.abs(y) < Math.abs(x) && (blur <= 2 || blur < Math.abs(x));
    };
    if (s.boxShadow !== "none") {
      for (const layer of s.boxShadow.split(/,(?![^(]*\))/)) {
        if (hard(layer)) shadowBar = layer.trim();
      }
    }
    for (const m of s.filter.matchAll(/drop-shadow\(((?:[^()]|\([^()]*\))*)\)/g)) {
      if (hard(m[1] ?? "")) shadowBar = `drop-shadow(${m[1] ?? ""})`;
    }
    // A ::before or ::after drawn as a thin bar most of the box's height, measured as the browser
    // drew it, so a bar stretched by a flex or grid parent (which the stylesheet test cannot see)
    // is caught here too, whatever its position.
    const box = node.getBoundingClientRect();
    const pseudoBar = (["::before", "::after"] as const).some((which) => {
      const p = getComputedStyle(node, which);
      return (
        p.content !== "none" &&
        p.display !== "none" &&
        parseFloat(p.width) <= 12 &&
        parseFloat(p.height) >= box.height * 0.8 &&
        (p.backgroundColor !== "rgba(0, 0, 0, 0)" || p.backgroundImage !== "none")
      );
    });
    return {
      left: parseFloat(s.borderLeftWidth),
      right: parseFloat(s.borderRightWidth),
      shadowBar,
      pseudoBar,
    };
  });
}

async function noStripe(el: Locator, what: string) {
  const e = await edges(el);
  expect(e.left, `${what}: left border as wide as the right`).toBe(e.right);
  expect(e.shadowBar, `${what}: no one-sided shadow bar`).toBeNull();
  expect(e.pseudoBar, `${what}: no ::before or ::after bar`).toBe(false);
}

/** A design token as the browser paints it (rgb), read through a throwaway element. */
function token(page: Page, name: string): Promise<string> {
  return page.evaluate((n) => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = `var(${n})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return value;
  }, name);
}

/**
 * Every .alert on the screen: no stripe, a word for its kind, a small icon, inside the column.
 * `atLeastOne: false` is for a screen that may show none (a lesson: its draft label is the small
 * Draft tag, walkthrough chapter 33), where any alert that does show is still checked.
 */
async function checkAlerts(page: Page, screen: string, { atLeastOne = true } = {}) {
  const alerts = page.locator("main .alert");
  const count = await alerts.count();
  if (atLeastOne) expect(count, `${screen}: has an alert to check`).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const alert = alerts.nth(i);
    await noStripe(alert, `${screen} alert ${String(i + 1)}`);
    await expect(alert.locator(".alert__label")).toHaveText(/^(Note|Done|Problem):$/);
    const icon = await alert.locator(".alert__icon").boundingBox();
    expect(icon?.width ?? 0).toBeGreaterThanOrEqual(16);
    expect(icon?.width ?? 99).toBeLessThanOrEqual(24);
    const fit = await alert.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const parent = (el.parentElement ?? el).getBoundingClientRect();
      const s = getComputedStyle(el);
      return {
        inside: box.left >= parent.left - 0.5 && box.right <= parent.right + 0.5,
        radius: s.borderTopLeftRadius,
        tinted: s.backgroundColor !== "rgba(0, 0, 0, 0)",
      };
    });
    expect(fit.inside, `${screen}: alert stays inside its column`).toBe(true);
    expect(fit.radius).toBe("16px");
    expect(fit.tinted).toBe(true);
  }
}

async function shoot(page: Page, width: number, theme: string, screen: string) {
  mkdirSync(OUT, { recursive: true });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(250);
  await page.screenshot({
    path: resolve(OUT, `quiet-alerts-${String(width)}-${theme}-${screen}.png`),
    fullPage: true,
  });
  expect(await sidewaysOverflow(page), `${screen}: no sideways scroll`).toBeLessThanOrEqual(0);
}

// The demo uses an in-memory router: a typed address opens Home, so screens are reached by taps.
const tap = (page: Page, path: string) => page.locator(`a[href="${path}"]`).first().click();
const h1 = (page: Page) => page.getByRole("heading", { level: 1 });

for (const width of WIDTHS) {
  for (const theme of ["light", "dark"] as const) {
    test(`quiet notices at ${String(width)} px, ${theme}`, async ({ page }, info) => {
      // The widths are set here, so one phone project is enough.
      test.skip(info.project.name !== "android", "widths are set in the test");
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme: theme });

      // Your plan: the draft note.
      await page.goto("/");
      await tap(page, "/getting-started");
      await page.getByLabel("2 to 4 months").check();
      await page.getByRole("button", { name: "Next" }).click();
      await page.getByLabel("Early (28 to 33 weeks)").check();
      await page.getByRole("button", { name: "Next" }).click();
      await page.getByLabel("None of these, or not sure").check();
      await page.getByRole("button", { name: "Next" }).click();
      await page.getByLabel("My baby cries or fusses").check();
      await page.getByRole("button", { name: "See my plan" }).click();
      await expect(h1(page)).toHaveText("Your plan");
      await checkAlerts(page, "your plan");
      await shoot(page, width, theme, "your-plan");

      // When to call: the draft note and the one loud card. The card keeps its urgency without
      // a stripe: the danger tint, the red "!" mark, heavy words.
      await tap(page, "/when-to-call");
      await expect(h1(page)).toHaveText("When to call");
      await checkAlerts(page, "when to call");
      const line = page.getByTestId("emergency-line");
      await expect(line).toBeVisible();
      const card = page.locator(".card", { has: line });
      await noStripe(card, "When to call card");
      const look = await line.evaluate((el) => {
        const mark = getComputedStyle(el, "::before");
        const card = el.closest(".card");
        return {
          card: card ? getComputedStyle(card).backgroundColor : "",
          markContent: mark.content,
          markBg: mark.backgroundColor,
          markWidth: parseFloat(mark.width),
          weight: Number(getComputedStyle(el).fontWeight),
          right: el.getBoundingClientRect().right,
        };
      });
      expect(look.card).toBe(await token(page, "--color-danger-bg"));
      expect(look.markContent).toContain("!");
      expect(look.markBg).toBe(await token(page, "--color-urgent"));
      expect(look.markWidth).toBeGreaterThanOrEqual(20);
      expect(look.weight).toBeGreaterThanOrEqual(800);
      expect(look.right).toBeLessThanOrEqual(width);
      await shoot(page, width, theme, "when-to-call");
      // At 200% text the sentence wraps under the mark instead of sticking out of the card.
      await doubleTextSize(page);
      expect(await sidewaysOverflow(page), "When to call at 200% text").toBeLessThanOrEqual(0);
      await shoot(page, width, theme, "when-to-call-200");
      await page.evaluate(() => {
        document.documentElement.style.removeProperty("font-size");
      });

      // A plain lesson: its key point (the first line), and its draft label, which is the small
      // Draft tag, not a note box (walkthrough chapter 33).
      await tap(page, "/lessons");
      await expect(h1(page)).toHaveText("Lessons");
      let opened = false;
      for (const id of PLAIN_LESSONS) {
        const link = page.locator(`a[href="/lessons/${id}"]`).first();
        if ((await link.count()) === 0) continue;
        await link.click();
        opened = true;
        break;
      }
      expect(opened, "a plain lesson is open from the Lessons list").toBe(true);
      const keyPoint = page.locator(".lesson-body p").first();
      await expect(keyPoint).toBeVisible();
      await noStripe(keyPoint, "lesson key point");
      const point = await keyPoint.evaluate((el) => ({
        bg: getComputedStyle(el).backgroundColor,
        radius: getComputedStyle(el).borderTopLeftRadius,
        shadow: getComputedStyle(el).boxShadow,
      }));
      // The notices' tint on the cards' soft shadow, so it stands off the oat page.
      expect(point.bg).toBe(await token(page, "--color-info-bg"));
      expect(point.shadow, "key point has the soft shadow").not.toBe("none");
      expect(point.radius).toBe("16px");
      await expectDraftTag(page.locator("main .tag--draft").first());
      await expect(draftBoxes(page)).toHaveCount(0);
      await checkAlerts(page, "lesson", { atLeastOne: false });
      await keyPoint.scrollIntoViewIfNeeded();
      await shoot(page, width, theme, "lesson");
    });
  }
}
