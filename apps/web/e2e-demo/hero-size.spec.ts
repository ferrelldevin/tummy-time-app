import { expect, test, type Page } from "@playwright/test";
import { doubleTextSize, sidewaysOverflow, tapBox, type PressBox } from "../e2e/layout";
import { openTheTimer } from "../e2e/timer-helpers";

/**
 * The timer's Start button is the size of its words and sits in the middle of the screen, not
 * stretched edge to edge with the words off to one side (chapter 34, section 7). Home's two quick
 * actions, "Start tummy time" and "Baby crying?", share one row as two tiles sized to their words (Devin's
 * later call, chapter 49), with their words in the middle of each. Checked at three phone widths:
 * 360 (small Android), 390 (iPhone 13 to 16) and 430 (the big phones). The sizes are set here, so
 * this runs in one project only.
 */

const WIDTHS = [360, 390, 430] as const;

/** How far apart two centres may be, in CSS px, before they count as off-centre. */
const CENTRE_SLACK = 2;
/** A button this close to its column's full width counts as full-bleed. */
const FULL_BLEED_GAP = 24;

interface Box {
  /** The control's own width and height, as drawn. */
  width: number;
  height: number;
  /**
   * The area a finger can press (../e2e/layout.ts, pressBox): the drawn box, plus a slim
   * button's invisible tap layer where it really takes the press (walkthrough chapter 47).
   */
  press: PressBox;
  /** The width of the box it sits in, inside that box's padding. */
  columnWidth: number;
  /** Centre lines, left to right: the column, the control, and the words and icons inside it. */
  columnCentre: number;
  centre: number;
  contentCentre: number;
}

/**
 * Waits until every fade or slide that is going to end has ended, as e2e/axe.ts does before axe.
 * A screen slides in when it opens (styles.css, .page, page-in), and a box measured part way
 * through the slide comes back a hair off (55.99999 px for a 56 px pill), so whether a size check
 * passed depended on timing. The checks are of the screen at rest, so measure it at rest.
 */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const ending = document
      .getAnimations()
      .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime));
    await Promise.all(ending.map((animation) => animation.finished.catch(() => undefined)));
  });
}

/**
 * Where one control sits in its column, and where its words sit inside it. The column is the
 * control's parent unless another box is named.
 */
async function measure(page: Page, selector: string, columnSelector?: string): Promise<Box> {
  await settle(page);
  const press = await tapBox(page.locator(selector).first());
  const drawn = await page.evaluate(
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
      // Everything drawn inside the control (icon and words) as one box. Words kept for screen
      // readers only (.visually-hidden, the Baby crying tile's hint) are not drawn, so they are
      // left out.
      const parts = [...el.childNodes].filter(
        (n) => !(n instanceof HTMLElement && n.classList.contains("visually-hidden")),
      );
      const rects = parts.map((n) => {
        const range = document.createRange();
        range.selectNode(n);
        return range.getBoundingClientRect();
      });
      const drawnParts = rects.filter((r) => r.width > 0.5 && r.height > 0.5);
      const content = {
        left: Math.min(...drawnParts.map((r) => r.left)),
        right: Math.max(...drawnParts.map((r) => r.right)),
      };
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
  return { ...drawn, press };
}

/**
 * Not full-bleed, centred in its column, its words centred in it, and big enough to tap: its
 * press area at least 44 by 44 px. A default button is drawn 40 px tall and its tap layer makes
 * up the rest (chapter 47), so the 44 px check is on the press area, as every other 44 px check
 * is. drawnMin is a floor on the drawn pill itself, for the two buttons drawn big on purpose.
 */
function expectCentredButton(box: Box, name: string, drawnMin?: number) {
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
  expect(box.press.height, `${name}'s tap target is at least 44 px tall`).toBeGreaterThanOrEqual(
    44,
  );
  expect(box.press.width, `${name}'s tap target is at least 44 px wide`).toBeGreaterThanOrEqual(44);
  if (drawnMin !== undefined) {
    expect(
      box.height,
      `${name} is drawn at least ${String(drawnMin)} px tall`,
    ).toBeGreaterThanOrEqual(drawnMin);
  }
}

for (const width of WIDTHS) {
  test(`Home's two tiles share one row, and the timer's Start is centred and sized to its words, at ${String(width)} px`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "android", "the widths are set by the test itself");
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    // The timer is open once the first lesson is done (ADR 0024); this test is about the tiles
    // and the timer, so it starts there.
    await openTheTimer(page);
    // The lead tile, found inside the lead so no other "Start tummy time" can match.
    const start = page.locator(".home-lead").getByRole("link", { name: "Start tummy time" });
    await expect(start).toBeVisible();
    await settle(page);

    // One row: the two tiles have the same top and height, Start on the left, and together they
    // fill the row.
    const row = await page.evaluate(() => {
      const lead = document.querySelector<HTMLElement>(".home-lead");
      const tiles = [...document.querySelectorAll<HTMLElement>(".home-lead > .home-tile")];
      if (!lead || tiles.length !== 2) throw new Error("Home's lead does not hold two tiles");
      const [a, b] = tiles.map((t) => t.getBoundingClientRect());
      const l = lead.getBoundingClientRect();
      return { a: a?.toJSON() as DOMRect, b: b?.toJSON() as DOMRect, lead: l.toJSON() as DOMRect };
    });
    expect(Math.abs(row.a.top - row.b.top), "the two tiles share one row").toBeLessThanOrEqual(1);
    expect(
      Math.abs(row.a.height - row.b.height),
      "the two tiles are the same height",
    ).toBeLessThanOrEqual(1);
    expect(row.a.right, "Start is on the left, Baby crying on the right").toBeLessThanOrEqual(
      row.b.left,
    );
    expect(
      Math.abs(row.a.left - row.lead.left),
      "the row starts at the column's edge",
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs(row.b.right - row.lead.right),
      "the row ends at the column's edge",
    ).toBeLessThanOrEqual(1);
    // The columns are sized to their words (Dec 30 drawing), so Start, the longer label, is the
    // wider one and "Start tummy time" sits on one line at every width checked here.
    expect(row.a.width, "Start is at least as wide as Baby crying").toBeGreaterThanOrEqual(
      row.b.width - 1,
    );
    const startLines = await page
      .locator(".home-lead > .home-tile:first-child .home-tile__label")
      .evaluate((l) =>
        Math.round(l.getBoundingClientRect().height / parseFloat(getComputedStyle(l).lineHeight)),
      );
    expect(startLines, '"Start tummy time" is one line').toBe(1);

    // Each tile: its icon and words in its middle, and big enough to tap. Slim since Devin's
    // Dec 30 pick (walkthrough chapter 72): drawn at least 48 px tall, over the 44 px minimum.
    for (const [selector, name] of [
      [".home-lead > .home-tile:first-child", "Start tummy time"],
      [".home-lead > .home-tile--crying", "The Baby crying tile"],
    ] as const) {
      const tile = await measure(page, selector);
      expect(
        Math.abs(tile.contentCentre - tile.centre),
        `${name}'s icon and words sit in the middle of it`,
      ).toBeLessThanOrEqual(CENTRE_SLACK);
      expect(
        tile.press.height,
        `${name}'s tap target is at least 44 px tall`,
      ).toBeGreaterThanOrEqual(44);
      expect(
        tile.press.width,
        `${name}'s tap target is at least 44 px wide`,
      ).toBeGreaterThanOrEqual(44);
      expect(tile.height, `${name} is drawn at least 48 px tall`).toBeGreaterThanOrEqual(48);
    }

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

interface Lines {
  /** The pill's centre line and edges, and its column's edges. */
  centre: number;
  left: number;
  right: number;
  columnLeft: number;
  columnRight: number;
  columnCentre: number;
  /** One centre per line of words (icons count with the line they sit on), top to bottom. */
  lineCentres: number[];
}

/**
 * Each line of a pill's words, measured as the browser drew it: one box per line piece of each
 * text node (a Range over the text node, getClientRects) and one box per icon (its own
 * getBoundingClientRect). A Range over the whole pill would not do: it reports the label's own
 * block box and leaves out the icons inside it, so a line's icon would not count. Boxes whose
 * middles sit within the same line are one line; its centre is halfway between its first left and
 * last right.
 */
async function lines(page: Page, selector: string, columnSelector: string): Promise<Lines> {
  await settle(page);
  return page.evaluate(
    ([sel, colSel]) => {
      const el = document.querySelector<HTMLElement>(sel);
      const col = document.querySelector<HTMLElement>(colSel);
      if (!el || !col) throw new Error(`No ${sel} on the screen`);
      const box = el.getBoundingClientRect();
      const column = col.getBoundingClientRect();
      const style = getComputedStyle(col);
      const columnLeft = column.left + parseFloat(style.paddingLeft);
      const columnRight = column.right - parseFloat(style.paddingRight);
      const boxes: DOMRect[] = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        // Words kept for screen readers only are not drawn, so they are not a line.
        if (node.parentElement?.closest(".visually-hidden")) continue;
        if (node instanceof Text) {
          const range = document.createRange();
          range.selectNodeContents(node);
          boxes.push(...range.getClientRects());
        } else if (node instanceof SVGSVGElement) {
          boxes.push(node.getBoundingClientRect());
        }
      }
      const rects = boxes
        .filter((r) => r.width > 0.5 && r.height > 0.5)
        .sort((a, b) => a.top - b.top);
      const rows: { top: number; bottom: number; left: number; right: number }[] = [];
      for (const r of rects) {
        const middle = (r.top + r.bottom) / 2;
        const row = rows.find((l) => middle >= l.top && middle <= l.bottom);
        if (row) {
          row.left = Math.min(row.left, r.left);
          row.right = Math.max(row.right, r.right);
        } else {
          rows.push({ top: r.top, bottom: r.bottom, left: r.left, right: r.right });
        }
      }
      return {
        centre: (box.left + box.right) / 2,
        left: box.left,
        right: box.right,
        columnLeft,
        columnRight,
        columnCentre: (columnLeft + columnRight) / 2,
        lineCentres: rows.map((l) => (l.left + l.right) / 2),
      };
    },
    [selector, columnSelector] as const,
  );
}

/** Every line in the middle of the pill, and the pill in the middle of its column, inside it. */
function expectCentredLines(m: Lines, name: string) {
  m.lineCentres.forEach((c, i) => {
    expect(
      Math.abs(c - m.centre),
      `${name}: line ${String(i + 1)} of ${String(m.lineCentres.length)} sits in the middle`,
    ).toBeLessThanOrEqual(CENTRE_SLACK);
  });
  expect(
    Math.abs(m.centre - m.columnCentre),
    `${name} sits in the middle of its column`,
  ).toBeLessThanOrEqual(CENTRE_SLACK);
  expect(m.left, `${name} stays inside its column (left)`).toBeGreaterThanOrEqual(
    m.columnLeft - 0.5,
  );
  expect(m.right, `${name} stays inside its column (right)`).toBeLessThanOrEqual(
    m.columnRight + 0.5,
  );
}

for (const width of WIDTHS) {
  test(`at 200% text, Home's two tiles stack and their words stay centred line by line, at ${String(width)} px`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "android", "the widths are set by the test itself");
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    // With the timer open (ADR 0024), so the first tile is "Start tummy time".
    await openTheTimer(page);
    await expect(
      page.locator(".home-lead").getByRole("link", { name: "Start tummy time" }),
    ).toBeVisible();
    await doubleTextSize(page);

    const start = await lines(page, ".home-lead > .home-tile:first-child", ".home-lead");
    expectCentredLines(start, "Start tummy time");
    const chip = await lines(page, ".home-lead > .home-tile--crying", ".home-lead");
    expectCentredLines(chip, "The Baby crying tile");
    // Two tiles do not fit side by side at this size, so they stack: one under the other.
    const tops = await page
      .locator(".home-lead > .home-tile")
      .evaluateAll((tiles) => tiles.map((t) => t.getBoundingClientRect().toJSON() as DOMRect));
    expect(
      tops[1]?.top ?? 0,
      "at 200% text the Baby crying tile sits under Start",
    ).toBeGreaterThanOrEqual(tops[0]?.bottom ?? Infinity);
    // The icon sits at the start of the first line (inline, since the Dec 30 slim tiles). At the
    // smallest width the words must wrap, so the check above measured wrapped lines one by one,
    // not just a single line.
    if (width === 360) {
      expect(
        Math.max(start.lineCentres.length, chip.lineCentres.length),
        "at 360 px and 200% text a tile's words wrap onto more than one line",
      ).toBeGreaterThan(1);
    }
    expect(await sidewaysOverflow(page), `${String(width)} px at 200% text`).toBeLessThanOrEqual(0);
  });
}
