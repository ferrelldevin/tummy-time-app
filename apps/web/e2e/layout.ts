import type { Locator, Page } from "@playwright/test";

/**
 * How many pixels the page can scroll sideways. 0 means it cannot.
 *
 * The page scrolls inside .app-scroll (the bottom bar sits under that area, not on top of it),
 * so content that is too wide would scroll there and the document itself would not show it.
 * Both are measured, along with any box that sticks out past the screen edge, and the largest
 * is returned.
 */
export function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const areas = [document.documentElement, ...document.querySelectorAll(".app-scroll")];
    const scroll = Math.max(...areas.map((el) => el.scrollWidth - el.clientWidth));
    // A box can also stick out past the screen edge inside a card that clips it, which scrolls
    // nothing but cuts off what is there. Measure every box that takes up space.
    const width = document.documentElement.clientWidth;
    let stickOut = 0;
    for (const el of document.body.querySelectorAll("*")) {
      // Shapes inside a drawing are clipped by the drawing's own box; measure the <svg> itself.
      if (el.parentElement?.closest("svg")) continue;
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      stickOut = Math.max(stickOut, Math.round(box.right - width), Math.round(-box.left));
    }
    return Math.max(scroll, stickOut);
  });
}

/**
 * Doubles the text size, as a person can in their browser settings, and checks that it took.
 *
 * It sets the size on the root element from script. A <style> tag added by the test would be
 * refused by the page's Content Security Policy (no inline styles), the size would not change,
 * and the test would pass without testing anything; so this also fails if the size did not
 * double.
 */
export async function doubleTextSize(page: Page): Promise<void> {
  const sizes = await page.evaluate(() => {
    const root = document.documentElement;
    const before = Number.parseFloat(getComputedStyle(root).fontSize);
    root.style.setProperty("font-size", "200%", "important");
    return { before, after: Number.parseFloat(getComputedStyle(root).fontSize) };
  });
  if (!(sizes.before > 0) || Math.abs(sizes.after - sizes.before * 2) > 0.5) {
    throw new Error(
      `Text size did not double: ${String(sizes.before)} to ${String(sizes.after)} px`,
    );
  }
}

export interface PressBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/**
 * The area a finger can press on a control: its own box, grown by an invisible tap layer if it
 * has one. A button is drawn slimmer than its tap target (walkthrough chapter 47): its ::after is
 * an absolutely placed layer with no fill that reaches past the top and bottom of the pill, and a
 * press on it is a press on the button. WCAG's target size is the area that takes the press, so
 * that is what is measured. Without a layer this is just the control's own box.
 *
 * The function runs in the page and uses nothing from outside itself, so it can be passed to
 * locator.evaluate. e2e-demo/slim-buttons.spec.ts checks, with elementFromPoint, that the edges
 * found here really press the button.
 */
export function pressBox(el: Element): PressBox {
  const r = el.getBoundingClientRect();
  let { left, top, right, bottom } = r;
  const own = getComputedStyle(el);
  // A layer is placed from the inside of the control's border, and only a positioned control
  // places it from its own box.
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
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

/** pressBox for a Playwright locator: the box a finger can press, in page pixels. */
export function tapBox(locator: Locator): Promise<PressBox> {
  return locator.evaluate(pressBox);
}
