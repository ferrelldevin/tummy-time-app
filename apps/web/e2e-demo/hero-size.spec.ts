import { expect, test, type Page } from "@playwright/test";

/**
 * Home's "Start tummy time" and the timer's Start button are the size of their words and sit in
 * the middle of the screen, not stretched edge to edge with the words off to one side (chapter
 * 34, section 7). Checked at three phone widths: 360 (small Android), 390 (iPhone 13 to 16) and
 * 430 (the big phones). The sizes are set here, so this runs in one project only.
 */

const WIDTHS = [360, 390, 430] as const;

/** How far apart two centres may be, in CSS px, before they count as off-centre. */
const CENTRE_SLACK = 2;
/** A button this close to its column's full width counts as full-bleed. */
const FULL_BLEED_GAP = 24;

interface Box {
  /** The control's own width and height. */
  width: number;
  height: number;
  /** The width of the box it sits in, inside that box's padding. */
  columnWidth: number;
  /** Centre lines, left to right: the column, the control, and the words and icons inside it. */
  columnCentre: number;
  centre: number;
  contentCentre: number;
}

/**
 * Where one control sits in its column, and where its words sit inside it. The column is the
 * control's parent unless another box is named (the Baby crying pill sits inside its link, which
 * is itself sized to its words, so its column is the hero's).
 */
function measure(page: Page, selector: string, columnSelector?: string): Promise<Box> {
  return page.evaluate(
    ([sel, colSel]) => {
      const el = document.querySelector<HTMLElement>(sel);
      const col = colSel ? document.querySelector<HTMLElement>(colSel) : el?.parentElement;
      if (!el || !col) throw new Error(`No ${sel} on the screen`);
      const box = el.getBoundingClientRect();
      const column = col.getBoundingClientRect();
      const style = getComputedStyle(col);
      const left = column.left + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth);
      const right =
        column.right - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth);
      // Everything inside the control (icon and words) as one box: a range over its contents.
      const range = document.createRange();
      range.selectNodeContents(el);
      const content = range.getBoundingClientRect();
      return {
        width: box.width,
        height: box.height,
        columnWidth: right - left,
        columnCentre: (left + right) / 2,
        centre: (box.left + box.right) / 2,
        contentCentre: (content.left + content.right) / 2,
      };
    },
    [selector, columnSelector] as const,
  );
}

/** Not full-bleed, centred in its column, its words centred in it, and big enough to tap. */
function expectCentredButton(box: Box, name: string, minHeight = 44) {
  expect(box.width, `${name} is narrower than its column`).toBeLessThan(
    box.columnWidth - FULL_BLEED_GAP,
  );
  expect(
    Math.abs(box.centre - box.columnCentre),
    `${name} sits in the middle of its column`,
  ).toBeLessThanOrEqual(CENTRE_SLACK);
  expect(
    Math.abs(box.contentCentre - box.centre),
    `${name}'s icon and words sit in the middle of it`,
  ).toBeLessThanOrEqual(CENTRE_SLACK);
  expect(box.height, `${name} is at least ${String(minHeight)} px tall`).toBeGreaterThanOrEqual(
    minHeight,
  );
}

for (const width of WIDTHS) {
  test(`Home's primary button and the timer's Start are centred and sized to their words at ${String(width)} px`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "android", "the widths are set by the test itself");
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const start = page.getByRole("link", { name: "Start tummy time" });
    await expect(start).toBeVisible();

    const hero = await measure(page, ".hero-actions > .btn--hero");
    expectCentredButton(hero, "Start tummy time", 56);

    // "Baby crying? Try this" is the quieter one: also centred, and shorter than Start.
    const chip = await measure(page, ".crying-link__chip", ".hero-actions");
    expectCentredButton(chip, "The Baby crying pill");
    expect(chip.height, "the Baby crying pill is shorter than Start").toBeLessThan(hero.height);
    const crying = await measure(page, ".hero-actions > .crying-link");
    expect(
      Math.abs(crying.centre - crying.columnCentre),
      "the Baby crying link sits in the middle of the column",
    ).toBeLessThanOrEqual(CENTRE_SLACK);

    // The timer screen: its Start, then (while it runs) Stop and the links under the card.
    await start.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Start tummy time");
    expectCentredButton(await measure(page, ".timer-panel__button"), "The timer's Start", 88);

    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
    expectCentredButton(await measure(page, ".timer-panel__button"), "The timer's Stop", 88);
    const links = page.locator(".timer-actions > a");
    const count = await links.count();
    expect(count, "the timer shows its links while it runs").toBeGreaterThan(0);
    for (let i = 1; i <= count; i += 1) {
      expectCentredButton(
        await measure(page, `.timer-actions > a:nth-of-type(${String(i)})`),
        `Timer link ${String(i)}`,
      );
    }
    await page.getByRole("button", { name: "Stop", exact: true }).click();
  });
}
