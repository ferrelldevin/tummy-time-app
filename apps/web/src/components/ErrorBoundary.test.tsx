import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { en } from "../strings/en";
import { axeViolations } from "../test/axe";
import { ErrorBoundary } from "./ErrorBoundary";

function Broken(): never {
  throw new Error("made-up failure for the test");
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ErrorBoundary", () => {
  it("shows the screen when nothing fails", () => {
    render(
      <ErrorBoundary>
        <p>Fine</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText("Fine")).toBeDefined();
  });

  it("shows a calm message and a Reload button instead of a blank page", async () => {
    // React logs the caught error; keep the test output clean.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const reload = vi.fn();
    vi.spyOn(window, "location", "get").mockReturnValue({ reload } as unknown as Location);
    const { container } = render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("heading", { level: 1, name: en.states.errorTitle })).toBeDefined();
    expect(screen.getByText(en.states.crashBody)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: en.states.reload }));
    expect(reload).toHaveBeenCalledOnce();
    expect(await axeViolations(container)).toEqual([]);
  });
});
