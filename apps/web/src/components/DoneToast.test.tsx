import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { en } from "../strings/en";
import { DoneToast } from "./DoneToast";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("DoneToast", () => {
  it("shows the catalog words, hidden from screen readers (the done note is what they hear)", () => {
    const { container } = render(<DoneToast />);
    const bar = container.querySelector(".done-toast");
    expect(bar?.textContent).toBe(en.lessons.doneToast);
    expect(bar?.getAttribute("aria-hidden")).toBe("true");
  });

  it("goes away by itself", () => {
    vi.useFakeTimers();
    const { container } = render(<DoneToast />);
    act(() => {
      vi.advanceTimersByTime(3600);
    });
    expect(container.querySelector(".done-toast")).toBeNull();
  });
});
