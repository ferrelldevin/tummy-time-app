import type { Page } from "@playwright/test";
import { axeViolations } from "../e2e/axe";
import { sidewaysOverflow } from "../e2e/layout";

/**
 * The checks the visual gate runs on every screen (ADR 0021, walkthrough chapter 38). Each one
 * measures the screen the way a person sees it: real boxes in a real browser, at the phone's
 * size, at the top of the screen.
 *
 * Hard checks fail the gate: sideways scroll, clipped text, controls on top of each other, a bottom
 * tab bar that is uneven, wraps or leaves the screen, a tap target under 44 by 44 px, and axe.
 * Review flags are for the review sheet only (e2e-demo/visual-sheet.ts): they mark a screen for
 * a person to look at, because "too much" is a judgment, not a count.
 *
 * Every element a finding is about gets a data-vg attribute, so the review sheet can draw a box
 * round it on the full-height picture; untag() takes them off again.
 */

export type Rule =
  | "sideways-scroll"
  | "clipped-text"
  | "overlap"
  | "tab-bar"
  | "small-target"
  | "axe"
  | "main-button-below-fold"
  | "tall-text"
  | "wrapped-label";

export interface Finding {
  rule: Rule;
  /** true: the gate fails on it. false: a flag on the review sheet only. */
  hard: boolean;
  /** One line in plain English, for the review sheet and the test report. */
  message: string;
  /** data-vg values of the elements it is about. */
  tags: string[];
}

/** Controls a finger has to hit that are under 44 px either way. */
export interface SmallTarget {
  /** The element's data-vg tag (see untag()). */
  tag: string;
  screen: string;
  text: string;
  width: number;
  height: number;
}

/**
 * Controls a finger has to hit that are under 44 px either way. A link inside running text is left
 * out (WCAG 2.2 2.5.8 lets those be smaller; our own rule is 44 px for everything else).
 */
export function smallTargets(page: Page, screen: string): Promise<SmallTarget[]> {
  return page.evaluate((name) => {
    const out: { tag: string; screen: string; text: string; width: number; height: number }[] = [];
    const controls = document.querySelectorAll<HTMLElement>(
      "a[href], button, select, textarea, input:not([type=hidden]), summary, [role=button], [role=tab]",
    );
    for (const el of controls) {
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      // A radio or checkbox drawn as a card: the card (its label) is what a finger hits.
      const target =
        el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox")
          ? (el.closest("label") ?? el)
          : el;
      const box = target.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      // The skip link sits off screen until focused.
      if (box.bottom < 0 || box.right < 0) continue;
      // A link inside a sentence: its parent block has other text around it.
      if (el.tagName === "A") {
        const block = el.closest("p, li, dd, td");
        const blockText = block ? block.textContent.trim() : "";
        const ownText = el.textContent.trim();
        if (block && blockText.length > ownText.length + 1) continue;
      }
      if (box.width < 44 || box.height < 44) {
        // A label for the review sheet's box. Numbered by how many are already tagged, so a
        // number is never used twice on one screen (untag() clears them for the next).
        target.dataset.vg ??= String(document.querySelectorAll("[data-vg]").length);
        out.push({
          tag: target.dataset.vg,
          screen: name,
          text: (el.getAttribute("aria-label") ?? el.textContent).trim().slice(0, 60),
          width: Math.round(box.width),
          height: Math.round(box.height),
        });
      }
    }
    return out;
  }, screen);
}

/**
 * The layout checks and review flags, measured in the page.
 * whole: run with the window as tall as the screen (wholeScreen() in visual.spec.ts), where
 * nothing is scrolled out of sight. Text and controls are checked there, because a control
 * scrolled out of sight is clipped by the scroll area, and its box would seem to sit on the tab
 * bar. Otherwise: the screen as the phone shows it, for the tab bar and the review flags.
 */
function layoutFindings(page: Page, opts: { whole: boolean; flags: boolean }): Promise<Finding[]> {
  return page.evaluate(({ whole, flags }) => {
    const found: {
      rule:
        | "clipped-text"
        | "overlap"
        | "tab-bar"
        | "main-button-below-fold"
        | "tall-text"
        | "wrapped-label";
      hard: boolean;
      message: string;
      tags: string[];
    }[] = [];
    // Numbered by how many are already tagged, so a number is never used twice on one screen.
    const tag = (el: Element): string => {
      const html = el as HTMLElement;
      html.dataset.vg ??= String(document.querySelectorAll("[data-vg]").length);
      return html.dataset.vg;
    };
    const visible = (el: Element): boolean => {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return false;
      const box = el.getBoundingClientRect();
      // 2 px or less is the visually-hidden pattern (screen reader text, a radio inside its card).
      return box.width > 2 && box.height > 2 && box.bottom > 0 && box.right > 0;
    };
    const short = (text: string) => {
      const t = text.replace(/\s+/g, " ").trim();
      return t.length > 50 ? `${t.slice(0, 47)}...` : t;
    };
    const ownText = (el: Element) =>
      [...el.childNodes].some(
        (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "",
      );
    /** How many lines the text inside an element runs to. */
    const lines = (el: Element): number => {
      const tops: number[] = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (n.textContent?.trim() === "") continue;
        // Screen reader words (.visually-hidden) sit in a 1 px box and "wrap" there, unseen.
        if (n.parentElement && !visible(n.parentElement)) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) {
          if (r.width < 1) continue;
          if (!tops.some((t) => Math.abs(t - r.top) < 4)) tops.push(r.top);
        }
      }
      return tops.length;
    };

    if (whole) {
      // Clipped text: an element with its own text whose content is wider than its box, or taller
      // than a box that hides the rest. Typed values in a field are left out: a field scrolls.
      for (const el of document.body.querySelectorAll("*")) {
        if (el.closest("svg, input, textarea, select")) continue;
        if (!ownText(el) || !visible(el)) continue;
        const style = getComputedStyle(el);
        if (style.display === "inline" || style.display === "contents") continue;
        const wide = el.scrollWidth > el.clientWidth + 1;
        const hidesY = style.overflowY !== "visible";
        const tall = hidesY && el.scrollHeight > el.clientHeight + 1;
        const cut = style.textOverflow === "ellipsis" && wide;
        if (wide || tall || cut) {
          found.push({
            rule: "clipped-text",
            hard: true,
            message: `Text is cut off or sticks out of its box: "${short(el.textContent)}".`,
            tags: [tag(el)],
          });
        }
      }

      // Controls on top of each other. A radio or checkbox drawn as a card counts as its card.
      const controls = new Set<Element>();
      for (const el of document.querySelectorAll(
        "a[href], button, select, textarea, input:not([type=hidden]), summary, [role=button], [role=tab]",
      )) {
        const target =
          el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox")
            ? (el.closest("label") ?? el)
            : el;
        if (visible(target)) controls.add(target);
      }
      const list = [...controls];
      for (const [i, a] of list.entries()) {
        for (const b of list.slice(i + 1)) {
          if (a.contains(b) || b.contains(a)) continue;
          const ra = a.getBoundingClientRect();
          const rb = b.getBoundingClientRect();
          const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
          const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
          if (w > 1 && h > 1) {
            found.push({
              rule: "overlap",
              hard: true,
              message: `"${short(a.textContent)}" and "${short(b.textContent)}" sit on top of each other.`,
              tags: [tag(a), tag(b)],
            });
          }
        }
      }

      // Words or controls painted over by something else, such as a picture, a scaled-up circle
      // or a bar. Found by asking the browser what is on top at points across each line of text
      // and inside each control: it must be the thing itself or something inside it.
      const ownsPoint = (el: Element, hit: Element | null) =>
        hit === null ||
        el === hit ||
        el.contains(hit) ||
        hit.contains(el) ||
        // A radio or checkbox drawn as a card: the hidden input sits on its own label's words.
        (hit.closest("label") !== null && hit.closest("label") === el.closest("label"));
      const covered = new Set<string>();
      const coveredBy = (el: Element, hit: Element, what: string) => {
        const key = `${tag(el)}|${tag(hit)}`;
        if (covered.has(key)) return;
        covered.add(key);
        found.push({
          rule: "overlap",
          hard: true,
          message: `${what} is covered by something else on the screen.`,
          tags: [tag(el), tag(hit)],
        });
      };
      const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = texts.nextNode(); n; n = texts.nextNode()) {
        const owner = n.parentElement;
        if (!owner || (n.textContent ?? "").trim() === "" || !visible(owner)) continue;
        if (owner.closest("svg, script, style, .skip-link")) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const line of range.getClientRects()) {
          if (line.width < 4 || line.height < 4) continue;
          for (const fx of [0.15, 0.5, 0.85]) {
            const hit = document.elementFromPoint(
              line.left + line.width * fx,
              line.top + line.height / 2,
            );
            if (hit && !ownsPoint(owner, hit)) {
              coveredBy(owner, hit, `The words "${short(n.textContent ?? "")}"`);
            }
          }
        }
      }
      for (const control of list) {
        const box = control.getBoundingClientRect();
        for (const [fx, fy] of [
          [0.5, 0.5],
          [0.25, 0.25],
          [0.75, 0.25],
          [0.25, 0.75],
          [0.75, 0.75],
        ] as const) {
          const hit = document.elementFromPoint(
            box.left + box.width * fx,
            box.top + box.height * fy,
          );
          if (hit && !ownsPoint(control, hit)) {
            coveredBy(control, hit, `"${short(control.textContent)}"`);
          }
        }
      }

      // A solid ring drawn with box-shadow spread (a halo) paints outside the element's box, where
      // the browser's hit test cannot see it. Measure how far each ring reaches and look for
      // words or controls under it. Blur is left out: a soft shadow fading under a neighbour is fine.
      const ringReach = (el: Element): number => {
        const shadow = getComputedStyle(el).boxShadow;
        if (shadow === "none") return 0;
        let reach = 0;
        // Commas inside colour functions are not shadow separators, so drop the colours first.
        for (const one of shadow.replace(/[a-z-]+\([^()]*(\([^()]*\)[^()]*)*\)/g, "").split(",")) {
          if (one.includes("inset")) continue;
          const [ox = 0, oy = 0, , spread = 0] = (one.match(/-?[\d.]+px/g) ?? []).map(parseFloat);
          if (spread >= 4) reach = Math.max(reach, spread + Math.max(Math.abs(ox), Math.abs(oy)));
        }
        const html = el as HTMLElement;
        const scale =
          html.offsetWidth > 0 ? el.getBoundingClientRect().width / html.offsetWidth : 1;
        return reach * scale;
      };
      const inked: { el: Element; box: DOMRect; what: string }[] = [];
      const lineWalk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = lineWalk.nextNode(); n; n = lineWalk.nextNode()) {
        const owner = n.parentElement;
        if (!owner || (n.textContent ?? "").trim() === "" || !visible(owner)) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const box of range.getClientRects()) {
          if (box.width >= 4 && box.height >= 4) {
            inked.push({ el: owner, box, what: `the words "${short(n.textContent ?? "")}"` });
          }
        }
      }
      for (const control of list) {
        inked.push({
          el: control,
          box: control.getBoundingClientRect(),
          what: `"${short(control.textContent)}"`,
        });
      }
      for (const el of document.querySelectorAll("body *")) {
        const reach = ringReach(el);
        if (reach === 0 || !visible(el)) continue;
        const b = el.getBoundingClientRect();
        const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius);
        const round = getComputedStyle(el).borderTopLeftRadius.endsWith("%")
          ? parseFloat(getComputedStyle(el).borderTopLeftRadius) >= 50
          : radius >= Math.min(b.width, b.height) / 2 - 1;
        const cx = b.left + b.width / 2;
        const cy = b.top + b.height / 2;
        for (const { el: other, box, what } of inked) {
          if (el.contains(other) || other.contains(el)) continue;
          let under: boolean;
          if (round) {
            // Nearest point of the box to the circle's centre, inside the ring by more than 1 px?
            const nx = Math.max(box.left, Math.min(cx, box.right));
            const ny = Math.max(box.top, Math.min(cy, box.bottom));
            under = Math.hypot(nx - cx, ny - cy) < b.width / 2 + reach - 1;
          } else {
            under =
              Math.min(box.right, b.right + reach) - Math.max(box.left, b.left - reach) > 1 &&
              Math.min(box.bottom, b.bottom + reach) - Math.max(box.top, b.top - reach) > 1;
          }
          if (under) {
            const key = `${tag(other)}|ring|${tag(el)}`;
            if (covered.has(key)) continue;
            covered.add(key);
            found.push({
              rule: "overlap",
              hard: true,
              message: `The ring drawn around ${short(el.textContent) ? `"${short(el.textContent)}"` : "a shape"} spreads over ${what}.`,
              tags: [tag(other), tag(el)],
            });
          }
        }
      }

      return found;
    }

    // The bottom tab bar: one row, balanced, inside the pill, the screen and the safe area, and
    // every label on one line and whole. Balanced is the five-tab design (walkthrough chapter 36):
    // every tab looks the same (same padding and border), each starts at its word's width, and
    // the room left over is shared out evenly, so each tab is wider than its word by the same
    // amount. (Before that design the tabs were equal columns, and this check asked for the same
    // width, which the long "When to call" now rightly breaks.)
    const nav = document.querySelector('nav[aria-label="Main"]');
    const pill = nav?.querySelector("ul");
    if (nav && pill) {
      const bar = (message: string, els: Element[]) => {
        found.push({ rule: "tab-bar", hard: true, message, tags: els.map(tag) });
      };
      const items = [...pill.querySelectorAll(":scope > li > a")];
      const boxes = items.map((a) => a.getBoundingClientRect());
      const pillBox = pill.getBoundingClientRect();
      const [first] = boxes;
      if (first && boxes.some((b) => Math.abs(b.top - first.top) > 1)) {
        bar("The tabs do not fit in one row.", items);
      }
      // The same padding and border on every tab, the current one included.
      const look = (a: Element) => {
        const css = getComputedStyle(a);
        return [css.paddingLeft, css.paddingRight, css.borderLeftWidth, css.borderRightWidth].join(
          " ",
        );
      };
      const [firstItem] = items;
      if (firstItem && items.some((a) => look(a) !== look(firstItem))) {
        const looks = items.map((a) => `${short(a.textContent)}: ${look(a)}`).join("; ");
        bar(`The tabs do not have the same padding and border (${looks}).`, items);
      }
      // Each tab's own width before the leftover room is shared out (its word, or the 45 px
      // target minimum where the word is shorter, as for "Log"): read by letting every tab and
      // its list item take that width for a moment (no grow, no shrink), then putting them back.
      // The same way the five-tab bar's own check reads it (e2e-demo/nav.spec.ts, spareWidth).
      const lis = [...pill.querySelectorAll<HTMLElement>(":scope > li")];
      const held = [...lis, ...items.filter((a): a is HTMLElement => a instanceof HTMLElement)];
      for (const el of held) el.style.setProperty("flex", "0 0 auto");
      const natural = items.map((a) => a.getBoundingClientRect().width);
      for (const el of held) el.style.removeProperty("flex");
      const pillCss = getComputedStyle(pill);
      const inside =
        pill.clientWidth -
        Number.parseFloat(pillCss.paddingLeft) -
        Number.parseFloat(pillCss.paddingRight);
      const spare =
        inside -
        Number.parseFloat(pillCss.columnGap || "0") * Math.max(items.length - 1, 0) -
        natural.reduce((sum, w) => sum + w, 0);
      // With room to spare, every tab gets the same share. Without it a word must wrap, which
      // the label checks below report.
      if (spare >= 0) {
        const extra = boxes.map((b, i) => b.width - (natural[i] ?? b.width));
        const [firstExtra] = extra;
        if (firstExtra !== undefined && extra.some((e) => Math.abs(e - firstExtra) > 1.5)) {
          const widths = boxes
            .map(
              (b, i) => `${String(Math.round(b.width))} for ${String(Math.round(natural[i] ?? 0))}`,
            )
            .join(", ");
          bar(
            `The room left in the tab bar is not shared out evenly (px wide for the word: ${widths}).`,
            items,
          );
        }
      }
      const gaps = boxes.slice(1).map((b, i) => b.left - (boxes[i]?.right ?? b.left));
      const [firstGap] = gaps;
      if (firstGap !== undefined && gaps.some((g) => Math.abs(g - firstGap) > 1.5)) {
        bar("The gaps between the tabs are uneven.", items);
      }
      for (const a of items) {
        const b = a.getBoundingClientRect();
        if (
          b.left < pillBox.left - 0.5 ||
          b.right > pillBox.right + 0.5 ||
          b.top < pillBox.top - 0.5 ||
          b.bottom > pillBox.bottom + 0.5
        ) {
          bar(`The "${short(a.textContent)}" tab sticks out of the bar.`, [a]);
        }
      }
      // The safe area at the bottom (the home indicator), read the way the page's CSS reads it.
      const probe = document.createElement("div");
      probe.style.setProperty("position", "fixed");
      probe.style.setProperty("visibility", "hidden");
      probe.style.setProperty("height", "env(safe-area-inset-bottom, 0px)");
      document.body.append(probe);
      const safeBottom = probe.getBoundingClientRect().height;
      probe.remove();
      const width = document.documentElement.clientWidth;
      if (pillBox.left < -0.5 || pillBox.right > width + 0.5) {
        bar("The tab bar is wider than the screen.", [pill]);
      }
      if (pillBox.bottom > window.innerHeight - safeBottom + 0.5) {
        bar("The tab bar runs off the bottom of the screen or under the home indicator.", [pill]);
      }
      for (const label of pill.querySelectorAll(".bar-item__label")) {
        const name = short(label.textContent);
        const count = lines(label);
        // The five-tab design lets "When to call" alone take two lines on a phone under 360 px
        // wide (the 320 px iPhone SE), as "When / to call" (walkthrough chapter 36; the same
        // rule as e2e-demo/nav.spec.ts). There it is a flag for a person to look at, not a
        // failure. Anywhere else, or on three lines, it fails.
        const allowed = count === 2 && name === "When to call" && width < 360;
        if (allowed) {
          found.push({
            rule: "wrapped-label",
            hard: false,
            message: `The tab label "${name}" takes two lines, as the design allows under 360 px wide.`,
            tags: [tag(label)],
          });
        } else if (count > 1) {
          bar(`The tab label "${name}" wraps onto ${count > 2 ? "more than two" : "two"} lines.`, [
            label,
          ]);
        }
        if (label.scrollWidth > label.clientWidth + 1) {
          bar(`The tab label "${short(label.textContent)}" is cut off.`, [label]);
        }
      }
    }

    if (!flags) return found;
    const scroller = document.querySelector(".app-scroll");
    const main = document.querySelector("main");
    if (!scroller || !main) return found;
    const fold = scroller.getBoundingClientRect().bottom;
    const screenHeight = scroller.clientHeight;

    // The main button has to be in sight without scrolling.
    const primary = [...main.querySelectorAll(".btn--primary")].find(visible);
    if (primary && primary.getBoundingClientRect().bottom > fold + 1) {
      found.push({
        rule: "main-button-below-fold",
        hard: false,
        message: `You have to scroll to reach the main button, "${short(primary.textContent)}".`,
        tags: [tag(primary)],
      });
    }

    // A run of text (paragraphs and plain lists side by side, with no heading, picture or button
    // between them) taller than about half the screen reads as a wall of words on a phone.
    const isText = (el: Element) =>
      ["P", "UL", "OL", "DL", "BLOCKQUOTE"].includes(el.tagName) &&
      visible(el) &&
      !el.querySelector("a.btn, button, input, select, textarea, img, svg") &&
      !el.parentElement?.closest("p, ul, ol, dl, blockquote, button, label, a");
    const seen = new Set<Element>();
    for (const el of main.querySelectorAll("p, ul, ol, dl, blockquote")) {
      if (seen.has(el) || !isText(el)) continue;
      const run = [el];
      for (let sib = el.nextElementSibling; sib && isText(sib); sib = sib.nextElementSibling) {
        run.push(sib);
      }
      run.forEach((r) => seen.add(r));
      const top = Math.min(...run.map((r) => r.getBoundingClientRect().top));
      const bottom = Math.max(...run.map((r) => r.getBoundingClientRect().bottom));
      if (bottom - top > screenHeight * 0.5) {
        found.push({
          rule: "tall-text",
          hard: false,
          message: `A block of text fills more than half the screen (${String(Math.round(bottom - top))} of ${String(screenHeight)} px). Cut it or split it.`,
          tags: run.map(tag),
        });
      }
    }

    // A button label on two lines looks broken on a phone. Tab labels are a hard check above.
    for (const btn of main.querySelectorAll(".btn, [role=tab]")) {
      if (visible(btn) && lines(btn) > 1) {
        found.push({
          rule: "wrapped-label",
          hard: false,
          message: `The button label "${short(btn.textContent)}" wraps onto two lines.`,
          tags: [tag(btn)],
        });
      }
    }
    return found;
  }, opts);
}

/** axe (every WCAG 2.0 to 2.2 A and AA rule plus best practices, contrast on) as findings. */
async function axeFindings(page: Page): Promise<Finding[]> {
  const violations = await axeViolations(page);
  const out: Finding[] = [];
  for (const v of violations) {
    const selectors = v.nodes.map((n) => n.target.at(-1)).filter((s) => typeof s === "string");
    const tags = await page.evaluate((list) => {
      const t: string[] = [];
      for (const sel of list) {
        const el = document.querySelector<HTMLElement>(sel);
        if (!el) continue;
        el.dataset.vg ??= String(document.querySelectorAll("[data-vg]").length);
        t.push(el.dataset.vg);
      }
      return t;
    }, selectors);
    out.push({
      rule: "axe",
      hard: true,
      message: `Accessibility check "${v.id}": ${v.help} (${String(v.nodes.length)} on this screen).`,
      tags,
    });
  }
  return out;
}

/**
 * Every check that reads the screen as the phone shows it, scrolled to the top as a person first
 * sees it: the tab bar, sideways scroll, tap targets and axe. withFlags adds the review-sheet
 * flags.
 */
export async function checkScreen(
  page: Page,
  screen: string,
  withFlags: boolean,
): Promise<Finding[]> {
  await page.locator(".app-scroll").evaluate((el) => {
    el.scrollTo(0, 0);
  });
  const findings = await layoutFindings(page, { whole: false, flags: withFlags });
  const sideways = await sidewaysOverflow(page);
  if (sideways > 0) {
    findings.push({
      rule: "sideways-scroll",
      hard: true,
      message: `The screen scrolls or sticks out sideways by ${String(sideways)} px.`,
      tags: [],
    });
  }
  for (const s of await smallTargets(page, screen)) {
    findings.push({
      rule: "small-target",
      hard: true,
      message: `"${s.text}" is ${String(s.width)} by ${String(s.height)} px, under 44 by 44 px.`,
      tags: [s.tag],
    });
  }
  findings.push(...(await axeFindings(page)));
  return findings;
}

/** The checks that need the whole screen in sight: clipped text and overlapping controls. */
export function checkWholeScreen(page: Page): Promise<Finding[]> {
  return layoutFindings(page, { whole: true, flags: false });
}

/** Where each tagged element is on the page now, in CSS px from the top left. */
export function taggedBoxes(
  page: Page,
): Promise<Record<string, { x: number; y: number; width: number; height: number }>> {
  return page.evaluate(() => {
    const out: Record<string, { x: number; y: number; width: number; height: number }> = {};
    for (const el of document.querySelectorAll<HTMLElement>("[data-vg]")) {
      const b = el.getBoundingClientRect();
      const key = el.dataset.vg;
      if (key !== undefined) out[key] = { x: b.left, y: b.top, width: b.width, height: b.height };
    }
    return out;
  });
}

/** Takes every data-vg tag off again. */
export async function untag(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const el of document.querySelectorAll<HTMLElement>("[data-vg]")) delete el.dataset.vg;
  });
}
