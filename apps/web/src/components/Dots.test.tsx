import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Dots } from "./Dots";

afterEach(cleanup);

const classes = (c: HTMLElement) => [...c.querySelectorAll(".dots__dot")].map((d) => d.className);

describe("Dots", () => {
  it("fills the done dots, marks the next one, and leaves the rest hollow", () => {
    const { container } = render(<Dots done={2} total={5} />);
    expect(classes(container)).toEqual([
      "dots__dot dots__dot--done",
      "dots__dot dots__dot--done",
      "dots__dot dots__dot--on",
      "dots__dot",
      "dots__dot",
    ]);
  });

  it("marks no dot as next once everything is done", () => {
    const { container } = render(<Dots done={3} total={3} />);
    expect(classes(container).every((c) => c.endsWith("--done"))).toBe(true);
  });

  it("is hidden from screen readers, because the words beside it say the same", () => {
    const { container } = render(<Dots done={1} total={4} />);
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
  });

  it("turns into a bar past 12, so a small phone is not crowded", () => {
    const { container } = render(<Dots done={3} total={13} />);
    expect(container.querySelector(".dots")).toBeNull();
    expect(container.querySelector(".progress")?.getAttribute("aria-hidden")).toBe("true");
  });
});
