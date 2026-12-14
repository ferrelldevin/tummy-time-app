import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axeViolations } from "../test/axe";
import type { Scene } from "./Illustration";
import { Illustration } from "./Illustration";

afterEach(cleanup);

const allScenes: Scene[] = [
  "welcome",
  "mat",
  "chest",
  "calm",
  "path",
  "idea",
  "lap",
  "crib",
  "mat-asleep",
  "chest-asleep",
  "guide",
];

/** The fill of the full-size background rect, the first shape in every drawing. */
function background(svg: SVGSVGElement): string {
  const rect = svg.querySelector("rect");
  expect(rect?.getAttribute("width")).toBe("320");
  return rect?.getAttribute("fill") ?? "";
}

describe("Illustration", () => {
  it("is hidden from screen readers without alt text, and named with it", () => {
    const { container } = render(<Illustration scene="mat" />);
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    cleanup();
    render(<Illustration scene="mat" alt="A baby on a mat" />);
    expect(screen.getByRole("img", { name: "A baby on a mat" })).toBeDefined();
  });

  // The window light (Backdrop) lightens the top right of every scene. A shape painted in the
  // scene's background tint to hide part of another shape then shows as a dark patch on the
  // light, so no drawing may use the background tint for anything but the background.
  it.each(allScenes)("%s paints its background tint only on the background", (scene) => {
    const { container } = render(<Illustration scene={scene} />);
    const svg = container.querySelector("svg");
    if (!svg) throw new Error("no svg");
    const bg = background(svg);
    const others = [...svg.querySelectorAll("[fill]")].slice(1);
    expect(others.filter((el) => el.getAttribute("fill") === bg)).toEqual([]);
  });

  it.each(["calm", "crib"] as const)(
    "%s draws its moon as one crescent path, with no cover circle",
    (scene) => {
      const { container } = render(<Illustration scene={scene} />);
      const moons = container.querySelectorAll("path.illustration__moon");
      expect(moons).toHaveLength(1);
      const d = moons[0]?.getAttribute("d") ?? "";
      // One outer arc round the disc (large arc) and one inner arc along the bite.
      expect(d).toMatch(/^M[\d.]+ [\d.]+A[\d.]+ [\d.]+ 0 1 1 [\d.]+ [\d.]+A[\d.]+ [\d.]+ 0 0 0 /);
      expect(d.endsWith("Z")).toBe(true);
      expect(d).not.toContain("NaN");
      expect(moons[0]?.getAttribute("fill")).toBe("var(--color-ill-light)");
    },
  );

  it("has no axe violations", async () => {
    const { container } = render(
      <main>
        <Illustration scene="calm" alt="A parent holding a calm baby" />
        <Illustration scene="crib" />
      </main>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});
