import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axeViolations } from "../test/axe";
import { PhotoSlot } from "./PhotoSlot";

afterEach(cleanup);

describe("PhotoSlot", () => {
  it("shows the drawing, hidden from screen readers, when there is no photo", () => {
    const { container } = render(<PhotoSlot scene="mat" />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector("svg.illustration")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows the photo with its alt text when there is one", () => {
    render(<PhotoSlot scene="mat" photo={{ src: "/media/example.jpg", alt: "Sample photo" }} />);
    expect(screen.getByRole("img", { name: "Sample photo" })).toBeDefined();
  });

  it("falls back to the drawing if the photo cannot be loaded", () => {
    const { container } = render(
      <PhotoSlot scene="mat" photo={{ src: "/media/missing.jpg", alt: "Sample photo" }} />,
    );
    fireEvent.error(screen.getByRole("img", { name: "Sample photo" }));
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector("svg.illustration")).not.toBeNull();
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
