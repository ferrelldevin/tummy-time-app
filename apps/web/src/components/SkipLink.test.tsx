import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axeViolations } from "../test/axe";
import { en } from "../strings/en";
import { SkipLink } from "./SkipLink";

afterEach(cleanup);

describe("SkipLink", () => {
  it("points at the target and uses the catalog text", () => {
    render(<SkipLink targetId="main" />);
    const link = screen.getByRole("link", { name: en.skipLink });
    expect(link.getAttribute("href")).toBe("#main");
  });

  it("moves focus to the target without changing the address or adding a history entry", () => {
    const before = { hash: window.location.hash, length: window.history.length };
    render(
      <>
        <SkipLink targetId="main" />
        <main id="main" tabIndex={-1}>
          <h1>Title</h1>
        </main>
      </>,
    );
    const link = screen.getByRole("link", { name: en.skipLink });
    // false: the browser's own jump (a new "#main" history entry) was stopped.
    expect(fireEvent.click(link)).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole("main"));
    expect(window.location.hash).toBe(before.hash);
    expect(window.history.length).toBe(before.length);
  });

  it("makes a target that is not a control focusable before moving focus to it", () => {
    render(
      <>
        <SkipLink targetId="content" />
        <div id="content">Content</div>
      </>,
    );
    fireEvent.click(screen.getByRole("link", { name: en.skipLink }));
    const target = document.getElementById("content");
    expect(target?.getAttribute("tabindex")).toBe("-1");
    expect(document.activeElement).toBe(target);
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <>
        <SkipLink targetId="main" />
        <main id="main">
          <h1>Title</h1>
        </main>
      </>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});
