import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { rules } from "./test/css-rules";

/**
 * Safari on iPhone with VoiceOver stops calling a <ul> or <ol> a list when CSS hides its bullets
 * or numbers, unless the list sits inside a <nav> or carries role="list". VoiceOver then never
 * says "list, 4 items" or "2 of 4". WebKit does this on purpose (it treats a list with no markers
 * as layout) and keeps it: https://bugs.webkit.org/show_bug.cgi?id=122320 (comment 16),
 * https://www.scottohara.me/blog/2019/01/12/lists-and-safari.html.
 *
 * This test reads every stylesheet in src/ and every screen file, the way styles.test.ts reads the
 * CSS as text, because jsdom draws no page and has no VoiceOver. It fails when a list that one of
 * our rules strips of markers is written without role="list".
 *
 * What it can see: <ul>/<ol> written as tags, with className as a string or with the class names
 * as strings inside a {...} expression; rules on the list or on its <li>, with or without
 * !important. What it cannot see: a list drawn through a variable tag (components/Markdown.tsx,
 * which uses no class); a list whose class is set on a parent in another file; selectors like
 * :is(ul, ol); or markers removed some other way (an <li> with display: flex,
 * ::marker { content: none }). Those still need the phone pass in
 * docs/testing/manual-phone-and-screen-reader-pass.md.
 */
const srcDir = import.meta.dirname;
const files = readdirSync(srcDir, { recursive: true, encoding: "utf8" }).map((f) =>
  join(srcDir, f),
);
const cssFiles = files.filter((f) => f.endsWith(".css"));
const screenFiles = files.filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"));

/** Splits at commas or combinators that are not inside brackets, e.g. inside :has(...). */
function splitTop(text: string, at: RegExp): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (depth === 0 && at.test(c)) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
}

/** True when the declarations take the list markers away. */
function hidesMarkers(body: string): boolean {
  for (const decl of body.split(";")) {
    const [prop = "", raw = ""] = decl.split(":").map((s) => s.trim().toLowerCase());
    const value = raw.replace(/\s*!important$/, "").trim();
    if (prop === "list-style-type" && value === "none") return true;
    // The shorthand: "none" with nothing else but a position keyword sets type and image to none.
    if (prop === "list-style") {
      const words = value.split(/\s+/);
      if (words.includes("none") && words.every((w) => ["none", "inside", "outside"].includes(w)))
        return true;
    }
  }
  return false;
}

/**
 * A selector's target: the class the list itself carries, a bare ul/ol inside a class, or nothing
 * WebKit cares about. A rule on "li" hides the markers of the list around it, so ".x li" counts as
 * the list ".x" (and "ul li" as a bare ul). A bare list inside a <nav> keeps its semantics in
 * WebKit, so "nav ul" targets nothing.
 */
type Target = { kind: "class"; name: string } | { kind: "inside"; ancestor: string; tag: string };

function targetOf(selector: string): Target | null {
  let compounds = splitTop(selector, /[\s>+~]/);
  if (/^li\b/.test(compounds.at(-1) ?? "")) compounds = compounds.slice(0, -1);
  const last = compounds.at(-1) ?? "";
  if (!last) return null;
  const own = /\.([\w-]+)/.exec(last);
  if (own?.[1]) return { kind: "class", name: own[1] };
  const tag = /^(ul|ol)\b/.exec(last)?.[1];
  if (!tag) return null;
  const above = compounds.slice(0, -1);
  if (above.some((c) => /^nav\b/.test(c))) return null;
  const ancestor = above
    .reverse()
    .map((c) => /\.([\w-]+)/.exec(c)?.[1])
    .find(Boolean);
  return { kind: "inside", ancestor: ancestor ?? "*", tag };
}

const markerless: { file: string; selector: string; target: Target }[] = [];
for (const file of cssFiles) {
  for (const rule of rules(readFileSync(file, "utf8"), relative(srcDir, file))) {
    if (!hidesMarkers(rule.body)) continue;
    for (const selector of splitTop(rule.prelude, /,/)) {
      const target = targetOf(selector);
      if (target) markerless.push({ file: relative(srcDir, file), selector, target });
    }
  }
}
const markerlessClasses = new Set(
  markerless.flatMap((m) => (m.target.kind === "class" ? [m.target.name] : [])),
);

interface Element {
  where: string;
  tag: string;
  classes: string[];
  role: string | undefined;
  node: ts.JsxElement | ts.JsxSelfClosingElement;
}

/** Every JSX element in the screen files, with its class names and role. */
function elements(): Element[] {
  const found: Element[] = [];
  for (const file of screenFiles) {
    const source = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const visit = (node: ts.Node) => {
      if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
        const opening = ts.isJsxElement(node) ? node.openingElement : node;
        const attr = (name: string) =>
          opening.attributes.properties.find(
            (p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText(source) === name,
          );
        const strings = (a: ts.JsxAttribute | undefined): string[] => {
          const init = a?.initializer;
          if (!init) return [];
          if (ts.isStringLiteral(init)) return [init.text];
          const out: string[] = [];
          const collect = (n: ts.Node) => {
            if (
              ts.isStringLiteralLike(n) ||
              ts.isTemplateHead(n) ||
              ts.isTemplateMiddle(n) ||
              ts.isTemplateTail(n)
            )
              out.push(n.text);
            n.forEachChild(collect);
          };
          collect(init);
          return out;
        };
        const { line } = source.getLineAndCharacterOfPosition(opening.getStart(source));
        found.push({
          where: `${relative(srcDir, file)}:${String(line + 1)}`,
          tag: opening.tagName.getText(source),
          classes: strings(attr("className"))
            .flatMap((s) => s.split(/\s+/))
            .filter(Boolean),
          role: strings(attr("role"))[0],
          node,
        });
      }
      node.forEachChild(visit);
    };
    visit(source);
  }
  return found;
}

const all = elements();
const lists = all.filter((e) => e.tag === "ul" || e.tag === "ol");

describe("lists keep their list semantics in Safari with VoiceOver", () => {
  it("finds the rules that hide list markers and the lists on screen (the reader is not fooled)", () => {
    expect(cssFiles.some((f) => f.endsWith("styles.css"))).toBe(true);
    expect(markerless.length).toBeGreaterThanOrEqual(8);
    for (const name of ["log-list", "steps", "lesson-rows", "week-chart__bars"]) {
      expect(markerlessClasses).toContain(name);
    }
    expect(lists.length).toBeGreaterThan(10);
  });

  it('gives role="list" to every <ul>/<ol> whose class hides its markers', () => {
    const missing = lists
      .filter((l) => l.classes.some((c) => markerlessClasses.has(c)) && l.role !== "list")
      .map((l) => `${l.where} <${l.tag} className="${l.classes.join(" ")}">`);
    expect(missing).toEqual([]);
  });

  it('gives role="list" to a bare ul/ol that a rule strips inside a parent, unless that parent is a <nav>', () => {
    const missing: string[] = [];
    for (const m of markerless) {
      if (m.target.kind !== "inside") continue;
      const { ancestor, tag } = m.target;
      if (ancestor === "*") {
        // A bare "ul { list-style: none }" strips every list, so every list needs the role.
        for (const l of lists) {
          if (l.tag === tag && l.role !== "list") missing.push(`${l.where} (${m.selector})`);
        }
        continue;
      }
      for (const parent of all.filter((e) => e.classes.includes(ancestor))) {
        // WebKit keeps list semantics for a list inside a navigation landmark.
        if (parent.tag === "nav") continue;
        const file = parent.where.split(":")[0];
        const inner = lists.filter(
          (l) =>
            l.where.split(":")[0] === file &&
            l.node !== parent.node &&
            l.node.pos >= parent.node.pos &&
            l.node.end <= parent.node.end,
        );
        for (const l of inner) {
          if (l.tag === tag && l.role !== "list") missing.push(`${l.where} (${m.selector})`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("the readers this test relies on", () => {
  it("sees markers hidden with !important, and leaves other list-style values alone", () => {
    expect(hidesMarkers("list-style: none !important")).toBe(true);
    expect(hidesMarkers("list-style-type:none!important")).toBe(true);
    expect(hidesMarkers("list-style: none inside")).toBe(true);
    expect(hidesMarkers("list-style: square")).toBe(false);
    expect(hidesMarkers("list-style: none url(dot.svg)")).toBe(false);
  });

  it("reads a rule on li as a rule on the list around it", () => {
    expect(targetOf(".steps li")).toEqual({ kind: "class", name: "steps" });
    expect(targetOf(".card ul > li")).toEqual({ kind: "inside", ancestor: "card", tag: "ul" });
  });

  it("treats a bare list inside nav as exempt, not as every list on the page", () => {
    expect(targetOf("nav ul")).toBeNull();
    expect(targetOf(".bar nav ol li")).toBeNull();
    expect(targetOf("ul")).toEqual({ kind: "inside", ancestor: "*", tag: "ul" });
  });

  it("stops on an unmatched quote instead of looping forever", () => {
    expect(() => rules('.a { content: "x; }', "bad.css")).toThrow("Unmatched quote in bad.css");
    expect(rules('.a { content: "}"; list-style: none }')).toHaveLength(1);
  });
});
