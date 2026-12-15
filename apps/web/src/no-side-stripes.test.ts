import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { rules } from "./test/css-rules";

/**
 * No coloured side stripes. Devin asked for the "left side being colored" look on alerts to go
 * (it reads as machine-made), and for it not to come back anywhere in the app. This test reads
 * every stylesheet under src/ and every source file, and fails on:
 * - a left (or inline-start) border with a width: border-left, border-left-width,
 *   border-inline-start, border-inline-start-width, or a border-width / border-inline-width
 *   whose left side is wider than its right;
 * - a box-shadow layer that is a hard bar on one side (a sideways offset, no vertical offset,
 *   no blur), inset or not;
 * - a ::before or ::after drawn as a thin full-height bar (a small width and top plus bottom, or
 *   height: 100%, with a background);
 * - an inline style or a CSS string in a .ts or .tsx file that sets a left border.
 *
 * A rule may keep one only if it is on ALLOWED below with the reason it is not an accent.
 */

/** Selectors that may draw a left border, each with why it is not a side-stripe accent. */
const ALLOWED: Record<string, string> = {
  ".lesson-rows--journey > li + li::before":
    "The journey trail: a dotted vertical line drawn in the gap between two lesson rows, " +
    "connecting the drawings. It is a line between boxes, not an edge on one.",
};

const srcDir = import.meta.dirname;

const isLength = (word: string) =>
  /^-?[0-9.]+(px|rem|em|%|vw|ch)?$/.test(word) || ["thin", "medium", "thick"].includes(word);
const isNonZero = (word: string) =>
  ["thin", "medium", "thick"].includes(word) || (isLength(word) && parseFloat(word) !== 0);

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

/** The words of a value, with any function call (rgb(...), var(...)) kept as one word. */
function words(value: string): string[] {
  return value.match(/[a-z-]+\([^()]*(\([^()]*\))*[^()]*\)|[^\s()]+/gi) ?? [];
}

/** One declaration that draws a side stripe, or null. Exported through the self-check below. */
function stripeIn(prop: string, value: string): string | null {
  const v = value.trim().toLowerCase();
  if (["border-left", "border-inline-start"].includes(prop)) {
    // The shorthand: any width word that is not zero draws an edge. With no width word at all,
    // the browser's default ("medium") is used, unless the style is none or hidden.
    const ws = words(v);
    const width = ws.find(isLength);
    const hidden = ws.includes("none") || ws.includes("hidden");
    if (hidden) return null;
    if (width === undefined || isNonZero(width)) return `${prop}: ${value}`;
    return null;
  }
  if (["border-left-width", "border-inline-start-width"].includes(prop)) {
    return isNonZero(v) ? `${prop}: ${value}` : null;
  }
  if (prop === "border-width") {
    // top right bottom left: a left side wider than the right is a stripe.
    const ws = words(v);
    const right = ws[1] ?? ws[0];
    const left = ws[3] ?? right;
    if (left && right && left !== right && isNonZero(left)) return `${prop}: ${value}`;
    return null;
  }
  if (prop === "border-inline-width") {
    const ws = words(v);
    const start = ws[0];
    const end = ws[1] ?? start;
    if (start && end && start !== end && isNonZero(start)) return `${prop}: ${value}`;
    return null;
  }
  if (prop === "box-shadow") {
    for (const layer of layers(v)) {
      const lengths = words(layer).filter(isLength);
      const [x = "0", y = "0", blur = "0"] = lengths;
      if (isNonZero(x) && !isNonZero(y) && !isNonZero(blur)) return `${prop}: ${layer}`;
    }
  }
  return null;
}

/** Every stripe in a stylesheet, as "file: selector { declaration }", allowed ones left out. */
function stripesInCss(css: string, file: string): string[] {
  const found: string[] = [];
  for (const rule of rules(css, file)) {
    if (rule.prelude in ALLOWED) continue;
    const decls = new Map<string, string>();
    for (const decl of rule.body.split(";")) {
      const colon = decl.indexOf(":");
      if (colon === -1) continue;
      const prop = decl.slice(0, colon).trim().toLowerCase();
      const value = decl.slice(colon + 1).trim();
      decls.set(prop, value.toLowerCase());
      const hit = stripeIn(prop, value);
      if (hit) found.push(`${file}: ${rule.prelude} { ${hit} }`);
    }
    // A pseudo-element drawn as a thin full-height bar.
    if (/::?(before|after)\b/.test(rule.prelude)) {
      const width = decls.get("width") ?? decls.get("inline-size");
      const tall =
        decls.get("height") === "100%" ||
        (decls.has("top") && decls.has("bottom")) ||
        decls.has("inset-block") ||
        decls.get("inset") === "0";
      const painted = [...decls.keys()].some((p) => p === "background" || p === "background-color");
      if (width && tall && painted && /^[0-9.]+(px|rem|em)$/.test(width)) {
        const px = parseFloat(width) * (width.endsWith("px") ? 1 : 16);
        if (px <= 12) found.push(`${file}: ${rule.prelude} { a ${width} wide full-height bar }`);
      }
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
    `;
    const hits = stripesInCss(bad, "self-check.css");
    for (const selector of [".a", ".b", ".c", ".d", ".e", ".f", ".g::before", ".h"]) {
      expect(
        hits.some((h) => h.includes(` ${selector} {`)),
        selector,
      ).toBe(true);
    }
    const good = `
      .a { border: 1px solid transparent; border-left: none; }
      .b { border-left: 0 solid red; box-shadow: inset 0 0 0 1px red, 0 10px 28px -14px #000; }
      .c { border-width: 2px; border-left-color: red; border-left-style: dotted; }
      .d::before { content: counter(step); position: absolute; left: 0; top: 0; width: 2rem; height: 2rem; background: red; }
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

  it("no source file sets a left border in an inline style or a CSS string", () => {
    const found: string[] = [];
    for (const file of filesEnding(".ts", ".tsx")) {
      if (file.endsWith(".test.ts") || file.endsWith(".test.tsx")) continue;
      const text = readFileSync(join(srcDir, file), "utf8");
      for (const m of text.matchAll(
        /(borderLeft|borderInlineStart)\w*\s*:|border-(left|inline-start)(-width)?\s*:\s*([^;"'`}]+)/g,
      )) {
        const value = m[4];
        if (value !== undefined && !stripeIn(`border-${m[2] ?? ""}${m[3] ?? ""}`, value)) continue;
        found.push(`${file}: ${m[0]}`);
      }
    }
    expect(found).toEqual([]);
  });
});
