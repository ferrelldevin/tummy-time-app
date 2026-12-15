import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BottomBar } from "./BottomBar";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("BottomBar shares its height for the done bar", () => {
  it("sets --bar-height from its border box, and removes it when it goes away", () => {
    let report: (() => void) | undefined;
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb: () => void) {
          report = cb;
        }
        observe = observe;
        disconnect = disconnect;
        unobserve = vi.fn();
      },
    );
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      height: 88,
    } as DOMRect);
    const { unmount } = render(
      <MemoryRouter>
        <BottomBar />
      </MemoryRouter>,
    );
    expect(observe).toHaveBeenCalledWith(expect.any(HTMLElement), { box: "border-box" });
    report?.();
    const root = document.documentElement;
    expect(root.style.getPropertyValue("--bar-height")).toBe("88px");
    unmount();
    expect(disconnect).toHaveBeenCalled();
    expect(root.style.getPropertyValue("--bar-height")).toBe("");
  });
});
