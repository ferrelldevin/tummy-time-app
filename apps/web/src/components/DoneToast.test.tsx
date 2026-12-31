import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { en } from "../strings/en";
import { DoneToast } from "./DoneToast";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("DoneToast", () => {
  it("shows the catalog words, hidden from screen readers (the done note is what they hear)", () => {
    const { container } = render(<DoneToast />);
    const bar = container.querySelector(".done-toast");
    expect(bar?.textContent).toBe(en.lessons.doneToast);
    expect(bar?.getAttribute("aria-hidden")).toBe("true");
  });

  it("sits just under the app header, wherever the header ends", () => {
    const header = document.createElement("header");
    header.className = "app-header";
    header.getBoundingClientRect = () => ({ bottom: 96 }) as DOMRect;
    document.body.append(header);
    const { container } = render(<DoneToast />);
    const bar = container.querySelector<HTMLElement>(".done-toast");
    expect(bar?.style.top).toBe("calc(96px + var(--space-2))");
    header.remove();
  });

  it("never goes above the scrolling area when the header has scrolled away, and follows a scroll", () => {
    const scroller = document.createElement("div");
    scroller.className = "app-scroll";
    let headerBottom = -120;
    scroller.getBoundingClientRect = () => ({ top: 47 }) as DOMRect;
    const header = document.createElement("header");
    header.className = "app-header";
    header.getBoundingClientRect = () => ({ bottom: headerBottom }) as DOMRect;
    scroller.append(header);
    document.body.append(scroller);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 1;
    });
    const { container } = render(<DoneToast />);
    const bar = () => container.querySelector<HTMLElement>(".done-toast");
    expect(bar()?.style.top).toBe("calc(47px + var(--space-2))");
    headerBottom = 110;
    act(() => {
      scroller.dispatchEvent(new Event("scroll"));
    });
    expect(bar()?.style.top).toBe("calc(110px + var(--space-2))");
    scroller.remove();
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
