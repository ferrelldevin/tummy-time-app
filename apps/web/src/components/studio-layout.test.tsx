import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { Icon } from "./Icon";
import { en } from "../strings/en";
import { stubApi } from "../test/api-stub";
import { axeViolations } from "../test/axe";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the design studio's layout picks", () => {
  it("the tab bar marks the screen you are on with the filled icon, and only that one", async () => {
    stubApi();
    renderAt("/lessons");
    await screen.findByRole("heading", { level: 1 });
    const bar = screen.getByRole("navigation", { name: en.nav.label });
    const current = within(bar).getByRole("link", { name: en.nav.lessons });
    const other = within(bar).getByRole("link", { name: en.nav.home });
    expect(current.getAttribute("aria-current")).toBe("page");
    // Compare with each icon drawn on its own, so a swap of filled and regular would fail.
    const pathOf = (el: Element) => el.querySelector("path")?.getAttribute("d");
    const drawn = (node: React.ReactElement) => pathOf(render(node).container);
    expect(pathOf(current)).toBe(drawn(<Icon name="book" filled />));
    expect(pathOf(other)).toBe(drawn(<Icon name="home" />));
    expect(drawn(<Icon name="book" filled />)).not.toBe(drawn(<Icon name="book" />));
  });

  it("'When to call' stays one tap away in the tab bar, and Home also shows it as a card", async () => {
    stubApi();
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    const links = screen.getAllByRole("link", { name: new RegExp(`^${en.whenToCall.title}`) });
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const link of links) expect(link.getAttribute("href")).toBe("/when-to-call");
  });

  it("Home passes axe with the new layout", async () => {
    stubApi();
    const { container } = renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    expect(await axeViolations(container)).toEqual([]);
  });
});
