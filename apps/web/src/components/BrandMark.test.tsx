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

  it("draws only in token colors, so it follows the day and night themes", () => {
    const { container } = render(<BrandMark />);
    const colors = [...container.querySelectorAll("[fill]")].map((n) => n.getAttribute("fill"));
    for (const color of colors) expect(color).toMatch(/^var\(--color-[a-z-]+\)$/);
  });
});
