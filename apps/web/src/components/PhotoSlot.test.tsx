import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axeViolations } from "../test/axe";
import { PhotoSlot } from "./PhotoSlot";

afterEach(cleanup);

describe("PhotoSlot", () => {
  it("shows the drawing, hidden from screen readers, when there is no photo", () => {
    // "guide" has no sample photo (ADR 0020), so its drawing shows.
    const { container } = render(<PhotoSlot scene="guide" />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector("svg.illustration")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows the scene's sample photo, decorative, when there is no client photo", () => {
    const { container } = render(<PhotoSlot scene="mat" />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector("img.illustration--photo")?.getAttribute("alt")).toBe("");
  });

  it("falls back to the drawing, not to the scene's sample photo, if the client photo fails", () => {
    const { container } = render(
      <PhotoSlot scene="lap" photo={{ src: "/media/missing.jpg", alt: "Sample photo" }} />,
    );
    fireEvent.error(screen.getByRole("img", { name: "Sample photo" }));
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg.illustration")).not.toBeNull();
  });

  it("shows the photo with its alt text when there is one", () => {
    render(<PhotoSlot scene="mat" photo={{ src: "/media/example.jpg", alt: "Sample photo" }} />);
    expect(screen.getByRole("img", { name: "Sample photo" })).toBeDefined();
  });

  it("falls back to the drawing, keeping the photo's alt text, if the photo cannot be loaded", () => {
    const { container } = render(
      <PhotoSlot scene="mat" photo={{ src: "/media/missing.jpg", alt: "Sample photo" }} />,
    );
    fireEvent.error(screen.getByRole("img", { name: "Sample photo" }));
    expect(container.querySelector("img")).toBeNull();
    const drawing = container.querySelector("svg.illustration");
    expect(drawing).not.toBeNull();
    // The drawing now stands for the photo, so a screen reader still hears what it shows.
    expect(screen.getByRole("img", { name: "Sample photo" })).toBe(drawing);
  });

  it("keeps a decorative photo's fallback drawing hidden from screen readers", () => {
    const { container } = render(
      <PhotoSlot scene="mat" photo={{ src: "/media/missing.jpg", alt: "" }} />,
    );
    const img = container.querySelector("img");
    if (!img) throw new Error("no img");
    fireEvent.error(img);
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector("svg.illustration")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("tries again when a new photo replaces one that failed", () => {
    const { container, rerender } = render(
      <PhotoSlot scene="mat" photo={{ src: "/media/missing.jpg", alt: "Sample photo" }} />,
    );
    fireEvent.error(screen.getByRole("img", { name: "Sample photo" }));
    expect(container.querySelector("img")).toBeNull();
    rerender(<PhotoSlot scene="mat" photo={{ src: "/media/other.jpg", alt: "Other photo" }} />);
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe("/media/other.jpg");
    expect(screen.getByRole("img", { name: "Other photo" })).toBe(img);
  });

  it("shows a caption only with the photo, never under the drawing", () => {
    const caption = <p>Photo: Sample Studio</p>;
    const { rerender } = render(<PhotoSlot scene="mat" caption={caption} />);
    expect(screen.queryByText("Photo: Sample Studio")).toBeNull();
    rerender(
      <PhotoSlot
        scene="mat"
        photo={{ src: "/media/missing.jpg", alt: "Sample photo" }}
        caption={caption}
      />,
    );
    expect(screen.getByText("Photo: Sample Studio")).toBeDefined();
    fireEvent.error(screen.getByRole("img", { name: "Sample photo" }));
    expect(screen.queryByText("Photo: Sample Studio")).toBeNull();
  });

  it("has no axe violations after a photo fails to load", async () => {
    const { container } = render(
      <main>
        <PhotoSlot scene="lap" photo={{ src: "/media/missing.jpg", alt: "Sample photo" }} />
      </main>,
    );
    fireEvent.error(screen.getByRole("img", { name: "Sample photo" }));
    expect(await axeViolations(container)).toEqual([]);
  });

  it("has no axe violations, with and without a photo", async () => {
    const { container } = render(
      <main>
        <PhotoSlot scene="chest" tone={1} />
        <PhotoSlot scene="lap" photo={{ src: "/media/example.jpg", alt: "Sample photo" }} />
      </main>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});
