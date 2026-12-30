import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BrandMark, BrandMarkEmbrace } from "./BrandMark";

afterEach(cleanup);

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

  it("First lift in the app is the same drawing as the app icon and the maskable icon", () => {
    const { container } = render(<BrandMark />);
    const baby = container.querySelector("path")?.getAttribute("d");
    expect(baby).toBeTruthy();
    for (const file of ["icon.svg", "icon-maskable.svg"]) {
      const svg = readFileSync(join(import.meta.dirname, "../../public/icons", file), "utf8");
      expect(svg, file).toContain(`d="${String(baby)}"`);
    }
  });
});
