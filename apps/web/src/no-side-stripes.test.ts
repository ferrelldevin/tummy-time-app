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
 * - a box-shadow layer that is a hard bar on one side: a sideways offset, no vertical offset and
 *   a blur that is 2 px or less, or smaller than the offset. Custom properties named *shadow* are
 *   read the same way, so a stripe cannot hide in a token;
 * - a ::before or ::after drawn as a thin full-height bar: a narrow width (12 px or less, 5% or
 *   less, or a var()/calc() width the test cannot size) with a background, made tall by
 *   height/block-size 100%, top plus bottom, inset-block, or an inset whose top and bottom are set;
 * - an inline style or a CSS string in a .ts or .tsx file that sets a side border.
 *
 * A width or offset written with var() or calc() counts as not zero unless it is plainly zero
 * (calc(0px)), because the test cannot know what the variable holds: a guard has to assume the worst.
 * A rule may keep one only if it is on ALLOWED below with the reason it is not an accent.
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
    if (!x || !y || x.zero || !y.zero) return false;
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
  return null;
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
      const value = decl.slice(colon + 1).trim();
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
        ["height", "block-size", "min-height", "min-block-size"].some(
          (p) => decls.get(p) === "100%",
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
    `;
    const hits = stripesInCss(bad, "self-check.css");
    const selectors = [...bad.matchAll(/^\s*(\.[a-z:]+) \{/gm)].map((m) => m[1] ?? "");
    expect(selectors).toHaveLength(26);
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
