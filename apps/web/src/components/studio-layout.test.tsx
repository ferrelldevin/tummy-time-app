import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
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
    const pathOf = (a: HTMLElement) => a.querySelector("path")?.getAttribute("d");
    // Lessons shows its filled drawing; Home, not current, shows its regular one.
    renderAt("/");
    await screen.findAllByRole("heading", { level: 1 });
    // The first render is still mounted, so the newest tab bar is the last one.
    const bars = screen.getAllByRole("navigation", { name: en.nav.label });
    const barHere = bars.at(-1);
    if (!barHere) throw new Error("No tab bar on Home");
    const homeHere = within(barHere).getByRole("link", { name: en.nav.home });
    const lessonsHere = within(barHere).getByRole("link", { name: en.nav.lessons });
    expect(pathOf(current)).not.toBe(pathOf(lessonsHere));
    expect(pathOf(other)).not.toBe(pathOf(homeHere));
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
