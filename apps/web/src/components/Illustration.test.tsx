import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axeViolations } from "../test/axe";
import type { Scene } from "./Illustration";
import { Drawing, Illustration } from "./Illustration";
import { scenePhotos } from "./scenePhotos";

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
  "tubes",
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

describe("Drawing", () => {
  it("is hidden from screen readers without alt text, and named with it", () => {
    const { container } = render(<Drawing scene="mat" />);
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    cleanup();
    render(<Drawing scene="mat" alt="A baby on a mat" />);
    expect(screen.getByRole("img", { name: "A baby on a mat" })).toBeDefined();
  });

  // The window light (Backdrop) lightens the top right of every scene. A shape painted in the
  // scene's background tint to hide part of another shape then shows as a dark patch on the
  // light, so no drawing may use the background tint for anything but the background.
  it.each(allScenes)("%s paints its background tint only on the background", (scene) => {
    const { container } = render(<Drawing scene={scene} />);
    const svg = container.querySelector("svg");
    if (!svg) throw new Error("no svg");
    const bg = background(svg);
    const others = [...svg.querySelectorAll("[fill]")].slice(1);
    expect(others.filter((el) => el.getAttribute("fill") === bg)).toEqual([]);
  });

  // Night mode (walkthrough chapter 65): the turtle has its own tint, so it is not a heavy brown
  // box at night. The token's values are checked in design/tokens.test.ts.
  it("the turtle guide paints its box with its own tint", () => {
    const { container } = render(<Drawing scene="guide" />);
    const svg = container.querySelector("svg");
    if (!svg) throw new Error("no svg");
    expect(background(svg)).toBe("var(--color-guide-bg)");
  });

  it.each(["calm", "crib"] as const)(
    "%s draws its moon as one crescent path, with no cover circle",
    (scene) => {
      const { container } = render(<Drawing scene={scene} />);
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
        <Drawing scene="calm" alt="A parent holding a calm baby" />
        <Drawing scene="crib" />
      </main>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Illustration (sample photos, ADR 0020)", () => {
  const photoScenes = allScenes.filter((scene) => scenePhotos[scene] !== undefined);

  it("lists a photo for every everyday scene", () => {
    expect(photoScenes).toEqual([
      "welcome",
      "mat",
      "chest",
      "calm",
      "path",
      "idea",
      "lap",
      "crib",
      "tubes",
    ]);
  });

  // A lifelike picture of a baby asleep on its tummy would show the very thing the lessons warn
  // against, and the guide is a character, so these three never get a photo.
  it.each(["mat-asleep", "chest-asleep", "guide"] as const)(
    "%s always shows its drawing",
    (scene) => {
      const { container } = render(<Illustration scene={scene} />);
      expect(container.querySelector("img")).toBeNull();
      expect(container.querySelector("svg.illustration")).not.toBeNull();
    },
  );

  it.each(photoScenes)(
    "%s shows its photo in two sizes, loaded lazily and hidden from screen readers",
    (scene) => {
      const { container } = render(<Illustration scene={scene} className="extra" />);
      const img = container.querySelector("img");
      if (!img) throw new Error("no img");
      expect(img.className).toBe("illustration illustration--photo extra");
      expect(img.getAttribute("src")).toBe(`/media/scenes/${scene}-960.webp`);
      expect(img.getAttribute("srcset")).toBe(
        `/media/scenes/${scene}-480.webp 480w, /media/scenes/${scene}-960.webp 960w`,
      );
      expect(img.getAttribute("loading")).toBe("lazy");
      expect(img.getAttribute("alt")).toBe("");
      expect(container.querySelector("svg")).toBeNull();
    },
  );

  it("gives a photo the alt text it is given", () => {
    render(<Illustration scene="mat" alt="A grandfather and baby during tummy time" />);
    const img = screen.getByRole("img", { name: "A grandfather and baby during tummy time" });
    expect(img.tagName).toBe("IMG");
  });

  it("shows the drawing, with the same alt text, if the photo cannot be loaded", () => {
    const { container } = render(<Illustration scene="calm" alt="A parent soothing a baby" />);
    fireEvent.error(screen.getByRole("img", { name: "A parent soothing a baby" }));
    expect(container.querySelector("img")).toBeNull();
    const drawing = container.querySelector("svg.illustration");
    expect(drawing).not.toBeNull();
    expect(screen.getByRole("img", { name: "A parent soothing a baby" })).toBe(drawing);
  });

  it("tries the photo again when the scene changes after a failure", () => {
    const { container, rerender } = render(<Illustration scene="calm" />);
    const first = container.querySelector("img");
    if (!first) throw new Error("no img");
    fireEvent.error(first);
    expect(container.querySelector("img")).toBeNull();
    rerender(<Illustration scene="lap" />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/media/scenes/lap-960.webp");
  });

  it("has no axe violations, photo and drawing side by side", async () => {
    const { container } = render(
      <main>
        <Illustration scene="mat" alt="A grandfather and baby during tummy time" />
        <Illustration scene="lap" />
        <Illustration scene="guide" />
      </main>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});
