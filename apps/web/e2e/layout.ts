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
 * has one and only where that layer really takes the press. A button is drawn slimmer than its
 * tap target (walkthrough chapter 47): its ::after is an absolutely placed layer with no fill that
 * reaches past the top and bottom of the pill, and a press on it is a press on the button. WCAG's
 * target size is the area that takes the press, so that is what is measured.
 *
 * Three steps, so a number read from CSS alone can never pass a target that is not there:
 * 1. Reach: how far each ::before or ::after reaches past the drawn box, from its computed
 *    top, bottom, left and right (a layer is placed from the inside of the control's border).
 * 2. Clip: any box around the control (the control included) whose overflow is not visible, or
 *    that has paint containment, cuts the layer off at its padding box. The reach is cut to that.
 * 3. Proof: the browser is asked what a press lands on (document.elementFromPoint), just inside
 *    each grown edge and halfway into the grown band, at a quarter, half and three quarters of
 *    the way along it. Each must land on this control, not on another one or on nothing. A point
 *    off the screen cannot be asked about, so then the control is scrolled to the middle of the
 *    screen first and every scroll position is put back afterwards. If any probe fails, the
 *    target counts as its drawn size.
 * Without a layer this is just the control's own box.
 *
 * The function runs in the page and uses nothing from outside itself, so it can be passed to
 * locator.evaluate (tapBox below). The self-check in e2e-demo/slim-buttons.spec.ts proves step 2
 * and step 3 fail a layer that is clipped or covered.
 */
export function pressBox(el: Element): PressBox {
  const px = (v: string): number => (v.endsWith("px") ? Number.parseFloat(v) : Number.NaN);
  // What counts as "another control" when a probe lands on something inside this one.
  const controls =
    "a[href], button, input, select, textarea, summary, label, [role=button], [role=tab], [role=link]";
  const own = getComputedStyle(el);
  const drawn = el.getBoundingClientRect();
  const none = { top: 0, bottom: 0, left: 0, right: 0 };
  const result = (grow: typeof none): PressBox => {
    const left = drawn.left - grow.left;
    const top = drawn.top - grow.top;
    const right = drawn.right + grow.right;
    const bottom = drawn.bottom + grow.bottom;
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  };
  // Only a positioned control places a layer from its own box.
  if (own.position === "static") return result(none);

  // Steps 1 and 2 (step 2 only when clip is true), measured where the control is now.
  const reach = (r: DOMRect, clip: boolean): typeof none => {
    const grow = { ...none };
    for (const pseudo of ["::before", "::after"]) {
      const s = getComputedStyle(el, pseudo);
      if (s.content === "none" || s.display === "none" || s.position !== "absolute") continue;
      if (s.pointerEvents === "none" || s.visibility === "hidden") continue;
      const [t, b, l, rr] = [px(s.top), px(s.bottom), px(s.left), px(s.right)];
      if ([t, b, l, rr].some((v) => Number.isNaN(v))) continue;
      grow.top = Math.max(grow.top, -(px(own.borderTopWidth) + t));
      grow.bottom = Math.max(grow.bottom, -(px(own.borderBottomWidth) + b));
      grow.left = Math.max(grow.left, -(px(own.borderLeftWidth) + l));
      grow.right = Math.max(grow.right, -(px(own.borderRightWidth) + rr));
    }
    // The page itself scrolls; overflow on <html> and <body> is the viewport's, not a clip.
    for (let a: Element | null = el; clip && a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a);
      const paint = /\b(paint|strict|content)\b/.test(s.contain);
      const clipsX = paint || s.overflowX !== "visible";
      const clipsY = paint || s.overflowY !== "visible";
      if (!clipsX && !clipsY) continue;
      const b = a.getBoundingClientRect();
      if (clipsY) {
        grow.top = Math.min(grow.top, r.top - (b.top + px(s.borderTopWidth)));
        grow.bottom = Math.min(grow.bottom, b.bottom - px(s.borderBottomWidth) - r.bottom);
      }
      if (clipsX) {
        grow.left = Math.min(grow.left, r.left - (b.left + px(s.borderLeftWidth)));
        grow.right = Math.min(grow.right, b.right - px(s.borderRightWidth) - r.right);
      }
    }
    for (const side of ["top", "bottom", "left", "right"] as const) {
      grow[side] = Math.max(0, grow[side]);
    }
    return grow;
  };

  // Step 3: the points to ask about, in the band each grown edge adds.
  const probes = (r: DOMRect, grow: typeof none): [number, number][] => {
    const points: [number, number][] = [];
    const along = [0.25, 0.5, 0.75];
    const sides: [number, (d: number, f: number) => [number, number]][] = [
      [grow.top, (d, f) => [r.left + r.width * f, r.top - d]],
      [grow.bottom, (d, f) => [r.left + r.width * f, r.bottom + d]],
      [grow.left, (d, f) => [r.left - d, r.top + r.height * f]],
      [grow.right, (d, f) => [r.right + d, r.top + r.height * f]],
    ];
    for (const [g, at] of sides) {
      if (g <= 0.5) continue;
      // Just inside the grown edge (1 px in), and halfway into the band it adds.
      for (const d of [g - Math.min(1, g / 2), g / 2]) {
        for (const f of along) points.push(at(d, f));
      }
    }
    return points;
  };
  const onScreen = ([x, y]: [number, number]): boolean =>
    x >= 0 && y >= 0 && x < window.innerWidth && y < window.innerHeight;
  const takesPress = ([x, y]: [number, number]): boolean => {
    const hit = document.elementFromPoint(x, y);
    if (!hit || !el.contains(hit)) return false;
    // A press on a part of this control (its ::after reports as the control itself, a word
    // inside it as that word) is a press on it; a press on another control nested inside is not,
    // except a label's own input.
    const owner = hit.closest(controls);
    return owner === el || !owner || !el.contains(owner) || el instanceof HTMLLabelElement;
  };
  const proved = (): typeof none => {
    const r = el.getBoundingClientRect();
    const grow = reach(r, true);
    return probes(r, grow).every(takesPress) ? grow : none;
  };

  // No layer reaches past the box at all: nothing to prove.
  const full = reach(drawn, false);
  if (Object.values(full).every((v) => v <= 0.5)) return result(none);
  const first = reach(drawn, true);
  const points = probes(drawn, first);
  const unclipped = (["top", "bottom", "left", "right"] as const).every(
    (side) => first[side] === full[side],
  );
  if (unclipped && points.every(onScreen) && points.every(takesPress)) return result(first);

  // Cut off by a scrolling box, off the screen, or something in the way where it is now: ask
  // again in the middle of the screen (a real clip or cover is still there), then put every
  // scroll position back so the caller sees the page as it left it.
  const scrolled: [Element, number, number][] = [];
  for (let a = el.parentElement; a; a = a.parentElement) {
    scrolled.push([a, a.scrollTop, a.scrollLeft]);
  }
  const [pageX, pageY] = [window.scrollX, window.scrollY];
  el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
  try {
    return result(proved());
  } finally {
    for (const [a, top, left] of scrolled) {
      a.scrollTop = top;
      a.scrollLeft = left;
    }
    window.scrollTo(pageX, pageY);
  }
}

/** pressBox for a Playwright locator: the box a finger can press, in page pixels. */
export function tapBox(locator: Locator): Promise<PressBox> {
  return locator.evaluate(pressBox);
}
