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
  ])("%s draws only in token colors, so it follows the day and night themes", (_, Mark) => {
    const { container } = render(<Mark />);
    const colors = [...container.querySelectorAll("[fill],[stroke]")].flatMap((n) =>
      ["fill", "stroke"].map((a) => n.getAttribute(a)).filter((v) => v && v !== "none"),
    );
    expect(colors.length).toBeGreaterThan(1);
    for (const color of colors) expect(color).toMatch(/^var\(--color-[a-z-]+\)$/);
  });
});
