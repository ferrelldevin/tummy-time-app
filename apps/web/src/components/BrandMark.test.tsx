import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BrandMark, BrandMarkEmbrace } from "./BrandMark";

afterEach(cleanup);

function icon(file: string): Element {
  const text = readFileSync(join(import.meta.dirname, "../../public/icons", file), "utf8");
  return new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
}

/** The mat (the rounded bar) and the baby (the one path) of a First lift drawing. */
function art(root: Element) {
  const mat = [...root.querySelectorAll("rect")].find((r) => r.hasAttribute("x"));
  const size = (name: string) => Number(mat?.getAttribute(name));
  return {
    baby: root.querySelector("path")?.getAttribute("d"),
    mat: {
      x: size("x"),
      y: size("y"),
      width: size("width"),
      height: size("height"),
      rx: size("rx"),
    },
  };
}

describe("BrandMark", () => {
  it.each([
    ["First lift", BrandMark],
    ["Embrace", BrandMarkEmbrace],
  ])("%s is decoration only: hidden from screen readers, never focusable, no text", (_, Mark) => {
    const { container } = render(<Mark />);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("focusable")).toBe("false");
    expect(container.textContent).toBe("");
  });

  it.each([
    ["First lift", BrandMark],
    ["Embrace", BrandMarkEmbrace],
  ])("%s draws only in token colors, never a color of its own", (_, Mark) => {
    const { container } = render(<Mark />);
    const colors = [...container.querySelectorAll("[fill],[stroke]")].flatMap((n) =>
      ["fill", "stroke"].map((a) => n.getAttribute(a)).filter((v) => v && v !== "none"),
    );
    expect(colors.length).toBeGreaterThan(1);
    for (const color of colors) expect(color).toMatch(/^var\(--color-[a-z-]+\)$/);
  });

  it("the mat and the baby in the app are the same as in the app icon and the maskable icon", () => {
    const app = art(render(<BrandMark />).container);
    expect(app.baby).toBeTruthy();
    expect(art(icon("icon.svg"))).toEqual(app);
    expect(art(icon("icon-maskable.svg"))).toEqual(app);
  });

  it("the maskable icon keeps its art inside the circle Android keeps (the middle 80%)", () => {
    const svg = icon("icon-maskable.svg");
    const move = svg.querySelector("g")?.getAttribute("transform") ?? "";
    const scale = Number(
      /^translate\(32 32\) scale\(([\d.]+)\) translate\(-32 -33\)$/.exec(move)?.[1],
    );
    // The mat's round ends reach furthest from the middle (32, 33) of the drawing.
    const { x, y, width, height, rx } = art(svg).mat;
    const end = Math.hypot(x + width - rx - 32, y + height / 2 - 33) + rx;
    expect(end * scale).toBeLessThanOrEqual(0.4 * 64);
  });

  it("the browser tab icon is its own, heavier drawing", () => {
    const small = art(icon("favicon.svg"));
    const full = art(icon("icon.svg"));
    expect(small.baby).toBeTruthy();
    expect(small.baby).not.toBe(full.baby);
    expect(small.mat.width).toBeGreaterThan(full.mat.width);
  });
});
