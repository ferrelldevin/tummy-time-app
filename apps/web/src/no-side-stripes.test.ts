import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { rules } from "./test/css-rules";

/**
 * No coloured side stripes. Devin asked for the "left side being colored" look on alerts to go
 * (it reads as machine-made), and for it not to come back anywhere in the app. This test reads
 * every stylesheet under src/ and every source file, and fails on:
 * - a side border, left or right, physical or logical, that has a width: border-left,
 *   border-right, border-inline-start, border-inline-end, or their -width forms;
 * - a border-width or border-inline-width whose two sides differ, or a full border with one side
 *   then set to zero (what is left is a stripe on the other side);
 * - custom properties named *shadow* are read as box-shadows, so a stripe cannot hide in a token;
 * - a box-shadow layer, or a filter: drop-shadow(), that is a hard bar on one side: a sideways
 *   offset, no vertical offset or a smaller one ("inset 4px 1px 0"), and a blur that is 2 px or
 *   less, or smaller than the offset;
 * - a background linear-gradient or repeating-linear-gradient that runs across the box ("to
 *   right", or any angle in deg, grad, rad or turn that comes to 90 or 270 degrees, with or
 *   without a colour space such as "in oklab") with a hard
 *   stop (two stops at the same place, or a later one at 0) within 12 px or 5% of the left or
 *   right edge;
 * - a ::before or ::after drawn as a thin full-height bar: a narrow width (12 px or less, 5% or
 *   less, or a var()/calc() width the test cannot size) with a background, made tall by
 *   height/block-size 80% or more, calc(100% - x), a viewport height (vh, dvh, svh, lvh), a
 *   min()/max()/clamp() that can come to full height (a length in one counts unless it is
 *   12 px / 0.75rem or less), top plus bottom, inset-block, or an inset whose top and bottom are
 *   set;
 * - an inline style or a CSS string in a .ts or .tsx file that sets a side border.
 *
 * A width or offset written with var() or calc() counts as not zero unless it is plainly zero
 * (calc(0px)), because the test cannot know what the variable holds: a guard has to assume the worst.
 * !important is taken off every value before it is read.
 * A rule may keep one only if it is on ALLOWED below with the reason it is not an accent.
 *
 * Known gap: a pseudo-element with no height of its own, stretched full height by a flex or grid
 * parent, cannot be seen from the stylesheet text (the parent's layout decides it). The demo e2e
 * check (e2e-demo/quiet-alerts.spec.ts) measures the drawn ::before and ::after boxes in a real
 * browser on every alert, notice, the When to call card and the key point, which covers it there.
 *
 * Also not caught: a height written alone in vb, vmin or vmax (100vmax with no min() around it),
 * the same as before this guard learned viewport heights; vh, dvh, svh and lvh alone are caught.
 *
 * Also not caught yet, left as review follow-ups because where to draw the line is a design call:
 * border-image (its slices and widths can paint one side only), a gradient at a near-across angle
 * such as 85deg, and the line between a diagonal hard shadow and a stripe ("3px 2px 0" counts as
 * a stripe today, because its sideways offset is the larger one).
 */

/** Selectors that may draw a side border, each with why it is not a side-stripe accent. */
const ALLOWED: Record<string, string> = {
  ".lesson-rows--journey > li + li::before":
    "The journey trail: a dotted vertical line drawn in the gap between two lesson rows, " +
    "connecting the drawings. It is a line between boxes, not an edge on one.",
};

const srcDir = import.meta.dirname;

/** A length: whether it is plainly zero, and its size in px when the test can work it out. */
interface Size {
  zero: boolean;
  px: number | null;
}

const KEYWORD_PX: Record<string, number> = { thin: 1, medium: 3, thick: 5 };

/** The size of one word of a value, or null when the word is not a length (a color, a style). */
function size(word: string, varIsLength = true): Size | null {
  const w = word.trim().toLowerCase();
  const keyword = KEYWORD_PX[w];
  if (keyword !== undefined) return { zero: false, px: keyword };
  const literal = /^(-?[0-9.]+)(px|rem|em|%|vw|vh|ch)?$/.exec(w);
  if (literal) {
    const n = Math.abs(parseFloat(literal[1] ?? "0"));
    if (n === 0) return { zero: true, px: 0 };
    const unit = literal[2] ?? "px";
    const px = unit === "px" ? n : unit === "rem" || unit === "em" ? n * 16 : null;
    return { zero: false, px };
  }
  const math = /^(calc|min|max|clamp)\(/.test(w);
  const variable = w.startsWith("var(");
  if (math || (variable && varIsLength)) {
    // Plainly zero only when the function holds nothing but a zero: calc(0), calc(0px).
    if (/^[a-z]+\(\s*-?0*\.?0+[a-z%]*\s*\)$/.test(w)) return { zero: true, px: 0 };
    return { zero: false, px: null };
  }
  return null;
}

/** True unless the word is plainly a zero length. An unknown word (inherit, a var) counts. */
const notZero = (word: string | undefined) => word !== undefined && !size(word)?.zero;

/** Splits a value at top-level commas (not inside rgb(...) or var(...)). */
function layers(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "," && depth === 0) {
      out.push(value.slice(start, i));
      start = i + 1;
    }
  }
  out.push(value.slice(start));
  return out.map((l) => l.trim());
}

/** The words of a value split at top-level spaces, so calc(var(--a) + 1px) stays one word. */
function words(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let word = "";
  for (const c of value.trim()) {
    if (c === "(") depth++;
    else if (c === ")") depth--;
    if (/\s/.test(c) && depth === 0) {
      if (word) out.push(word);
      word = "";
    } else word += c;
  }
  if (word) out.push(word);
  return out;
}

/** The width a border shorthand draws: its width word, "0" for none or hidden, else medium. */
function shorthandWidth(value: string): string {
  const ws = words(value.toLowerCase());
  if (ws.includes("none") || ws.includes("hidden")) return "0";
  // A var() in a shorthand may be the color, so only a plain or calc() width is read here; with
  // none, the browser's default (medium) is used, or the var() is the width: either way not zero.
  return ws.find((w) => size(w, false) !== null) ?? "medium";
}

const SIDE_SHORTHANDS = ["border-left", "border-right", "border-inline-start", "border-inline-end"];
const SIDE_WIDTHS = SIDE_SHORTHANDS.map((p) => `${p}-width`);

/** One box-shadow layer, read as a hard one-sided bar or not. */
function shadowBar(layer: string): boolean {
  const ws = words(layer.toLowerCase()).filter((w) => w !== "inset");
  const kind = (w: string) =>
    w.startsWith("var(") ? "var" : size(w, false) !== null ? "length" : "color";
  const hasColor = ws.some((w) => kind(w) === "color");
  // Without a plain color, a var() at either end may be the color or a length: try each reading.
  const readings: string[][] = hasColor
    ? [ws.filter((w) => kind(w) !== "color")]
    : [
        ws,
        ...(ws[0] && kind(ws[0]) === "var" ? [ws.slice(1)] : []),
        ...(ws.length && kind(ws[ws.length - 1] ?? "") === "var" ? [ws.slice(0, -1)] : []),
      ];
  return readings.some((lengths) => {
    if (lengths.length < 2) return false; // a lone var(--shadow-1): the token is read on its own
    const [x, y, blur = { zero: true, px: 0 }] = lengths.map(
      (w): Size => size(w) ?? { zero: false, px: null },
    );
    if (!x || !y || x.zero) return false;
    // Sideways: no vertical offset, or a known one smaller than the sideways one, so
    // "inset 4px 1px 0 red" (a 4 px bar with a 1 px line along the top) is still a bar. A var()
    // vertical offset is left alone: the test cannot compare it, and a soft drop shadow uses one.
    const sideways = y.zero || (x.px !== null && y.px !== null && Math.abs(y.px) < Math.abs(x.px));
    if (!sideways) return false;
    // Hard: no blur, a blur the test cannot size, 2 px or less, or less than the offset. Soft only
    // when both are known and the blur is over 2 px and at least as wide as the offset.
    const soft = blur.px !== null && blur.px > 2 && x.px !== null && blur.px >= x.px;
    return !soft;
  });
}

/** One declaration that draws a side stripe, or null. */
function stripeIn(prop: string, value: string): string | null {
  const v = value.trim().toLowerCase();
  if (SIDE_SHORTHANDS.includes(prop)) {
    return notZero(shorthandWidth(v)) ? `${prop}: ${value}` : null;
  }
  if (SIDE_WIDTHS.includes(prop)) {
    return notZero(v) ? `${prop}: ${value}` : null;
  }
  if (prop === "border-width") {
    // top right bottom left: only four values can give the two sides different widths.
    const [, right, , left] = words(v);
    if (left !== undefined && right !== left && (notZero(left) || notZero(right)))
      return `${prop}: ${value}`;
    return null;
  }
  if (prop === "border-inline-width") {
    const [start, end] = words(v);
    if (end !== undefined && start !== end && (notZero(start) || notZero(end)))
      return `${prop}: ${value}`;
    return null;
  }
  if (prop === "box-shadow" || (prop.startsWith("--") && prop.includes("shadow"))) {
    for (const layer of layers(v)) if (shadowBar(layer)) return `${prop}: ${layer}`;
  }
  // filter: drop-shadow(x y blur color) follows the box's shape, so a hard sideways one is the
  // same bar as a box-shadow: read each drop-shadow() the same way.
  if (prop === "filter" || prop === "-webkit-filter") {
    for (const inner of calls(v, "drop-shadow")) if (shadowBar(inner)) return `${prop}: ${value}`;
  }
  // A linear-gradient with a hard stop near the left or right edge paints a stripe. A
  // repeating-linear-gradient is read the same way: with a long enough period (100%) it is one
  // stripe, and its first band starts at the edge either way.
  if (["background", "background-image"].includes(prop)) {
    for (const fn of ["linear-gradient", "repeating-linear-gradient"])
      for (const inner of calls(v, fn)) if (gradientStripe(inner)) return `${prop}: ${value}`;
  }
  return null;
}

/** The insides of every call to fn() in a value, nested parentheses kept whole. */
function calls(value: string, fn: string): string[] {
  const out: string[] = [];
  const re = new RegExp(`(?:^|[^a-z-])${fn}\\(`, "g");
  for (const m of value.matchAll(re)) {
    const start = m.index + m[0].length;
    let depth = 1;
    let i = start;
    for (; i < value.length && depth > 0; i++) {
      if (value[i] === "(") depth++;
      else if (value[i] === ")") depth--;
    }
    out.push(value.slice(start, i - 1));
  }
  return out;
}

/** Gradient directions, as words, that run across the box. */
const ACROSS_WORDS = new Set(["to right", "to left", "to inline-end", "to inline-start"]);

/** Degrees in one turn of each CSS angle unit. */
const PER_TURN: Record<string, number> = { deg: 360, grad: 400, rad: 2 * Math.PI, turn: 1 };

/**
 * True when a gradient's direction runs across the box, so a hard stop makes a full-height band:
 * "to right" and the like, or an angle in any unit (deg, grad, rad, turn) that comes to 90 or 270
 * degrees once whole turns are taken off, so 450deg, +90deg, 100grad, 1e2grad, -0.25turn and
 * 1.5708rad all count. A colour space written with the direction ("in oklab 90deg", "to right in
 * oklch longer hue") is taken off first. Every unit gets 0.1 degree of slack, which is there
 * because rad cannot write a quarter turn exactly.
 */
function across(written: string): boolean {
  const direction = written
    .replace(/\bin\s+[a-z0-9-]+(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?/, "")
    .trim();
  if (ACROSS_WORDS.has(direction)) return true;
  const angle = /^([+-]?(?:[0-9]*\.)?[0-9]+(?:e[+-]?[0-9]+)?)(deg|grad|rad|turn)$/.exec(direction);
  if (!angle) return false;
  const turns = parseFloat(angle[1] ?? "0") / (PER_TURN[angle[2] ?? "deg"] ?? 360);
  const deg = (((turns * 360) % 360) + 360) % 360;
  return Math.abs(deg - 90) < 0.1 || Math.abs(deg - 270) < 0.1;
}

/** A stop position near the left or right edge: 12 px or less in from either side, or a var()/calc(). */
function nearEdge(pos: string): boolean {
  if (/^calc\(\s*100%\s*-/.test(pos)) {
    const inner = /-\s*([^)]+)\)$/.exec(pos)?.[1]?.trim() ?? "";
    const s = size(inner);
    return s?.px == null || s.px <= 12;
  }
  const s = size(pos);
  if (!s) return false;
  if (pos.endsWith("%")) return parseFloat(pos) <= 5 || parseFloat(pos) >= 95;
  return s.zero || s.px === null || s.px <= 12;
}

/** True when a linear-gradient's arguments draw a hard-edged band at one side. */
function gradientStripe(args: string): boolean {
  const parts = layers(args);
  const first = parts[0]?.trim() ?? "";
  if (!across(first)) return false;
  // Each stop is a color with zero, one or two positions; two positions are two stops.
  const positions: string[] = [];
  for (const stop of parts.slice(1)) {
    const ws = words(stop);
    const lengths = ws.filter((w) => size(w) !== null && !w.startsWith("var("));
    positions.push(...(lengths.length ? lengths : [""]));
  }
  // A hard stop: two stops in a row at the same place (or the second before the first, which CSS
  // draws as a hard edge too), near either side.
  for (let i = 1; i < positions.length; i++) {
    const a = positions[i - 1] ?? "";
    const b = positions[i] ?? "";
    if (!a || !b) continue;
    // Comparable when both are percentages, or both sizes in px are known.
    const pct = a.endsWith("%") && b.endsWith("%");
    const na = pct ? parseFloat(a) : (size(a)?.px ?? null);
    const nb = pct ? parseFloat(b) : (size(b)?.px ?? null);
    // A later stop at 0 is clamped to the one before it: the usual way to write a hard stop.
    const clamped = size(b)?.zero === true;
    const same = a === b || clamped || (na !== null && nb !== null && nb <= na);
    if (same && (nearEdge(a) || nearEdge(b))) return true;
  }
  return false;
}

/** The two side widths a rule sets, in order, so "border: 2px; border-right: 0" is seen. */
function sidesOf(decls: [string, string][]): {
  left?: string | undefined;
  right?: string | undefined;
} {
  const sides: { left?: string | undefined; right?: string | undefined } = {};
  for (const [prop, v] of decls) {
    if (prop === "border" || prop === "border-inline") {
      sides.left = sides.right = shorthandWidth(v);
    } else if (prop === "border-width") {
      const ws = words(v);
      sides.right = ws[1] ?? ws[0];
      sides.left = ws[3] ?? sides.right;
    } else if (prop === "border-inline-width") {
      const ws = words(v);
      sides.left = ws[0];
      sides.right = ws[1] ?? ws[0];
    } else if (prop === "border-left" || prop === "border-inline-start") {
      sides.left = shorthandWidth(v);
    } else if (prop === "border-right" || prop === "border-inline-end") {
      sides.right = shorthandWidth(v);
    } else if (prop === "border-left-width" || prop === "border-inline-start-width") {
      sides.left = v;
    } else if (prop === "border-right-width" || prop === "border-inline-end-width") {
      sides.right = v;
    }
  }
  return sides;
}

/** True when both ends are set and neither is auto, so the box runs from top to bottom. */
const bothSet = (a: string | undefined, b: string | undefined) =>
  a !== undefined && b !== undefined && a !== "auto" && b !== "auto";

/** The top and bottom of an inset (top right bottom left) or inset-block (start end) value. */
function insetEnds(
  value: string | undefined,
  bottomIndex: number,
): [string | undefined, string | undefined] {
  if (value === undefined) return [undefined, undefined];
  const ws = words(value);
  return [ws[0], ws[bottomIndex] ?? ws[0]];
}

/** A pseudo-element's width that reads as a narrow bar. A var()/calc() width counts as narrow. */
function narrow(width: string | undefined): boolean {
  if (width === undefined) return false;
  const s = size(width);
  if (!s || s.zero) return false;
  if (width.endsWith("%")) return parseFloat(width) <= 5;
  if (/[0-9.](vw|vh|ch)$/.test(width)) return parseFloat(width) <= 1;
  return s.px === null || s.px <= 12;
}

/** A height in a viewport unit (vh, dvh, svh, lvh): it can be as tall as the box, so it counts. */
const VIEWPORT_HEIGHT = /^[0-9.]+[dsl]?vh$/;

/** The most a length in min(), max() or clamp() can be and still be "clearly small": 0.75rem. */
const SMALL_PX = 12;

/**
 * A height that runs (nearly) the box's full height: 80% or more, calc(100% - something), or any
 * viewport height (100vh, 100dvh). min(), max() and clamp() are read for what they can come to:
 * min() is full only when every choice could be, max() when any one could be, and clamp(low,
 * value, high) is max(low, min(value, high)). A choice that is a length could be the box's full
 * height unless it is clearly small, 12 px (0.75rem) or less, so min(100%, 0.5rem) is not full
 * but min(100%, 2rem), min(100%, 50rem) and min(100%, 100vh) are. A var() or a calc() the test
 * cannot size could hold anything, so it counts as full: a guard has to assume the worst. So
 * does a length in a unit the test does not read (vmax, vmin, lh, cqh, pt, cm and the like), so
 * min(100%, 10vmax) is full; a bare word such as auto is not.
 * (!important is taken off every value before it gets here.)
 */
function fullHeight(value: string | undefined): boolean {
  if (value === undefined) return false;
  const v = value.trim();
  if (/^calc\(\s*100%/.test(v)) return true;
  if (VIEWPORT_HEIGHT.test(v)) return true;
  const fn = /^(min|max|clamp)\((.*)\)$/.exec(v);
  if (fn) {
    const args = layers(fn[2] ?? "");
    const couldBeFull = (arg: string | undefined): boolean => {
      if (arg === undefined) return false;
      if (fullHeight(arg) || arg.startsWith("var(")) return true;
      if (arg.endsWith("%")) return false; // a share of the box under 80%
      // A bare word (auto, inherit, fit-content) is not a length that can stretch a bar.
      if (/^[a-z-]+$/.test(arg)) return false;
      // A unit the test cannot read (vmax, vmin, lh, cqh, pt, cm, in, ex, vb) could be anything.
      const s = size(arg);
      if (s === null) return true;
      return !s.zero && (s.px === null || s.px > SMALL_PX);
    };
    if (fn[1] === "min") return args.every(couldBeFull);
    if (fn[1] === "max") return args.some(couldBeFull);
    const [low, mid, high] = args;
    return couldBeFull(low) || (couldBeFull(mid) && couldBeFull(high));
  }
  return v.endsWith("%") && parseFloat(v) >= 80;
}

/** Every stripe in a stylesheet, as "file: selector { declaration }", allowed ones left out. */
function stripesInCss(css: string, file: string): string[] {
  const found: string[] = [];
  for (const rule of rules(css, file)) {
    if (rule.prelude in ALLOWED) continue;
    const list: [string, string][] = [];
    const decls = new Map<string, string>();
    let hitHere = false;
    for (const decl of rule.body.split(";")) {
      const colon = decl.indexOf(":");
      if (colon === -1) continue;
      const prop = decl.slice(0, colon).trim().toLowerCase();
      // !important does not change what is drawn, and left on it hides the value from the reads.
      const value = decl
        .slice(colon + 1)
        .replace(/\s*!\s*important\s*$/i, "")
        .trim();
      list.push([prop, value.toLowerCase()]);
      decls.set(prop, value.toLowerCase());
      const hit = stripeIn(prop, value);
      if (hit) {
        found.push(`${file}: ${rule.prelude} { ${hit} }`);
        hitHere = true;
      }
    }
    // A full border with one side then set to zero leaves a stripe on the other side.
    const { left, right } = sidesOf(list);
    if (!hitHere && left !== undefined && right !== undefined && notZero(left) !== notZero(right))
      found.push(`${file}: ${rule.prelude} { left edge ${left}, right edge ${right} }`);
    // A pseudo-element drawn as a thin full-height bar.
    if (/::?(before|after)\b/.test(rule.prelude)) {
      const width = decls.get("width") ?? decls.get("inline-size");
      const tall =
        ["height", "block-size", "min-height", "min-block-size"].some((p) =>
          fullHeight(decls.get(p)),
        ) ||
        bothSet(decls.get("top"), decls.get("bottom")) ||
        bothSet(decls.get("inset-block-start"), decls.get("inset-block-end")) ||
        bothSet(...insetEnds(decls.get("inset-block"), 1)) ||
        bothSet(...insetEnds(decls.get("inset"), 2));
      const painted = ["background", "background-color", "background-image"].some((p) => {
        const bg = decls.get(p);
        return bg !== undefined && !["none", "transparent"].includes(bg);
      });
      if (tall && painted && narrow(width))
        found.push(`${file}: ${rule.prelude} { a ${width ?? ""} wide full-height bar }`);
    }
  }
  return found;
}

/** Files under src/ with one of the extensions, as paths relative to src/. */
function filesEnding(...ext: string[]): string[] {
  return readdirSync(srcDir, { recursive: true, encoding: "utf8" }).filter((f) =>
    ext.some((e) => f.endsWith(e)),
  );
}

describe("no coloured side stripes", () => {
  it("the checker catches each kind of stripe (so a pass below means something)", () => {
    const bad = `
      .a { border-left: 0.3125rem solid red; }
      .b { border: 1px solid red; border-left-width: 4px; }
      .c { border-inline-start: 6px solid red; }
      .d { border-width: 0 0 0 4px; }
      .e { box-shadow: inset 4px 0 0 red; }
      .f { box-shadow: 0 1px 2px #000, -0.25rem 0 0 0 red; }
      .g::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: red; }
      .h { border-left: solid red; }
      .i { border: 1px solid red; border-left-width: var(--border-width); }
      .j { border-inline-start-width: var(--border-width); }
      .k { border-left: var(--border-width) solid red; }
      .l { box-shadow: inset var(--space-1) 0 0 red; }
      .m { box-shadow: inset calc(var(--space-1) * 2) 0 0 var(--color-danger); }
      .n { box-shadow: inset 4px 0 1px red; }
      .o { box-shadow: var(--color-danger) -4px 0 0; }
      .p { --shadow-stripe: inset 0.25rem 0 0 red; }
      .q::after { content: ""; position: absolute; inset: 0 auto 0 0; width: 4px; background: red; }
      .r::before { content: ""; position: absolute; left: 0; block-size: 100%; width: 0.25rem; background-color: red; }
      .s::before { content: ""; position: absolute; left: 0; height: 100%; width: var(--space-1); background: red; }
      .t { border-right: 4px solid red; }
      .u { border-inline-end: 4px solid red; }
      .v { border-right-width: calc(var(--border-width) * 2); }
      .w { border-width: 0 4px 0 0; }
      .x { border-inline-width: 0 4px; }
      .y { border: 2px solid red; border-right: 0; }
      .z { border: var(--border-width) solid red; border-inline-start-width: 0; }
      .aa { box-shadow: inset 4px 1px 0 red; }
      .ab { filter: drop-shadow(-4px 0 0 red); }
      .ac { filter: saturate(0.5) drop-shadow(0.25rem 0 0 var(--color-danger)); }
      .ad { background: linear-gradient(to right, red 4px, transparent 4px); }
      .ae { background-image: linear-gradient(90deg, transparent calc(100% - 4px), red calc(100% - 4px)); }
      .af { background: linear-gradient(to left, red 0 0.25rem, transparent 0.25rem) no-repeat; }
      .ag { background: linear-gradient(90deg, red 3%, transparent 3%); }
      .aj { background: linear-gradient(270deg, red 97%, transparent 0); }
      .ah::before { content: ""; position: absolute; left: 0; top: 0.5rem; height: calc(100% - 1rem); width: 4px; background: red; }
      .ai::after { content: ""; position: absolute; right: 0; height: 90%; width: 0.25rem; background: red; }
      .ak { background: repeating-linear-gradient(to right, red 0 4px, transparent 4px 100%); }
      .al { background-image: linear-gradient(450deg, red 4px, transparent 4px); }
      .am { background: linear-gradient(100grad, red 4px, transparent 4px); }
      .an { background: linear-gradient(-0.25turn, red 4px, transparent 4px); }
      .ao { background: linear-gradient(1.5708rad, red 4px, transparent 4px); }
      .ap::before { content: ""; position: absolute; left: 0; height: max(100%, 2rem); width: 4px; background: red; }
      .aq::before { content: ""; position: absolute; left: 0; height: min(100%, 90%); width: 4px; background: red; }
      .ar::before { content: ""; position: absolute; left: 0; height: min(100%, var(--bar)); width: 4px; background: red; }
      .as::before { content: ""; position: absolute; left: 0; height: clamp(2rem, 100%, 100%); width: 4px; background: red; }
      .at::before { content: ""; position: absolute; left: 0; height: min(100%, 100vh); width: 4px; background: red; }
      .au::before { content: ""; position: absolute; left: 0; height: min(100%, 50rem); width: 4px; background: red; }
      .av::before { content: ""; position: absolute; left: 0; height: max(100%, 2rem) !important; width: 4px; background: red; }
      .aw::before { content: ""; position: absolute; left: 0; height: min(100%, 2rem); width: 4px; background: red; }
      .ax::before { content: ""; position: absolute; left: 0; height: clamp(1rem, 100%, 2rem); width: 4px; background: red; }
      .ay { background: linear-gradient(+90deg, red 4px, transparent 4px); }
      .az { background: linear-gradient(1e2grad, red 4px, transparent 4px); }
      .ba { background: linear-gradient(in oklab 90deg, red 4px, transparent 4px); }
      .bb { background: linear-gradient(to right in oklch longer hue, red 4px, transparent 4px); }
      .bc::before { content: ""; position: absolute; left: 0; height: max(50%, 100vh); width: 4px; background: red; }
      .bd::before { content: ""; position: absolute; left: 0; height: clamp(1rem, 100%, 100vh); width: 4px; background: red; }
      .be::before { content: ""; position: absolute; left: 0; height: 100% !important; width: 4px !important; background: red; }
      .bf::before { content: ""; position: absolute; left: 0; height: 100dvh; width: 4px; background: red; }
      .bg::before { content: ""; position: absolute; left: 0; height: min(100%, 10vmax); width: 4px; background: red; }
      .bh::before { content: ""; position: absolute; left: 0; height: min(100%, 3cm, 20lh); width: 4px; background: red; }
    `;
    const hits = stripesInCss(bad, "self-check.css");
    const selectors = [...bad.matchAll(/^\s*(\.[a-z:]+) \{/gm)].map((m) => m[1] ?? "");
    expect(selectors).toHaveLength(60);
    for (const selector of selectors) {
      expect(
        hits.some((h) => h.includes(` ${selector} {`)),
        selector,
      ).toBe(true);
    }
    const good = `
      .a { border: 1px solid transparent; border-left: none; border-right: none; }
      .b { border-left: 0 solid red; box-shadow: inset 0 0 0 1px red, 0 10px 28px -14px #000; }
      .c { border-width: 2px; border-left-color: red; border-left-style: dotted; }
      .d::before { content: counter(step); position: absolute; left: 0; top: 0; width: 2rem; height: 2rem; background: red; }
      .e { box-shadow: 0 1px 2px var(--shadow-color), 0 10px 28px -14px var(--shadow-color); }
      .f { box-shadow: var(--shadow-1); border: var(--border-width) solid var(--color-border); }
      .g { border-left-width: calc(0px); border-width: var(--focus-width); }
      .h { box-shadow: 4px 0 12px red; }
      .i::after { content: ""; position: absolute; inset: 0; box-shadow: inset 0 0 0 1px red; }
      .j { border-inline: 2px solid red; border-width: 0 2px; }
      .k { --shadow-1: 0 1px 2px rgb(0 0 0 / 5%), 0 10px 28px -14px rgb(0 0 0 / 22%); }
      .l::before { content: ""; position: absolute; inset: 0; width: 100%; height: 100%; background: red; }
      .m { border-bottom: var(--border-width) solid var(--color-border); }
      .n { box-shadow: 2px 2px 0 red, inset 1px 4px 0 red; }
      .o { filter: saturate(0.4) drop-shadow(0 2px 6px rgb(0 0 0 / 20%)); }
      .p { filter: drop-shadow(4px 0 12px red); }
      .q { background: linear-gradient(to right, red, blue); }
      .r { background: linear-gradient(to bottom, red 4px, transparent 4px); }
      .s { background: linear-gradient(90deg, red 50%, transparent 50%); }
      .t::before { content: ""; position: absolute; left: 0; height: calc(100% - 1rem); width: 2rem; background: red; }
      .u::before { content: ""; position: absolute; left: 0; height: 50%; width: 4px; background: red; }
      .v::before { content: ""; position: absolute; left: 0; height: min(100%, 0.5rem); width: 4px; background: red; }
      .w::before { content: ""; position: absolute; left: 0; height: clamp(2px, 100%, 0.75rem); width: 4px; background: red; }
      .z { border-left: 0 !important; }
      .x { background: linear-gradient(45deg, red 4px, transparent 4px); }
      .y { background: linear-gradient(180deg, red 4px, transparent 4px); }
    `;
    expect(stripesInCss(good, "self-check.css")).toEqual([]);
  });

  it("no stylesheet under src/ has one, outside the allow-list", () => {
    const sheets = filesEnding(".css");
    expect(sheets.length).toBeGreaterThanOrEqual(3);
    const found = sheets.flatMap((sheet) =>
      stripesInCss(readFileSync(join(srcDir, sheet), "utf8"), sheet),
    );
    expect(found).toEqual([]);
  });

  it("every allowed selector still exists, so the allow-list does not go stale", () => {
    const css = readFileSync(join(srcDir, "styles.css"), "utf8");
    const preludes = new Set(rules(css).map((r) => r.prelude));
    for (const selector of Object.keys(ALLOWED))
      expect(preludes.has(selector), selector).toBe(true);
  });

  it("no source file sets a side border in an inline style or a CSS string", () => {
    const found: string[] = [];
    for (const file of filesEnding(".ts", ".tsx")) {
      if (file.endsWith(".test.ts") || file.endsWith(".test.tsx")) continue;
      const text = readFileSync(join(srcDir, file), "utf8");
      for (const m of text.matchAll(
        /(borderLeft|borderRight|borderInlineStart|borderInlineEnd)\w*\s*:|border-(left|right|inline-start|inline-end)(-width)?\s*:\s*([^;"'`}]+)/g,
      )) {
        const value = m[4];
        if (value !== undefined && !stripeIn(`border-${m[2] ?? ""}${m[3] ?? ""}`, value)) continue;
        found.push(`${file}: ${m[0]}`);
      }
    }
    expect(found).toEqual([]);
  });
});
