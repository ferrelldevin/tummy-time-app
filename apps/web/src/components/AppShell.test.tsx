import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { en } from "../strings/en";
import { stubApi } from "../test/api-stub";
import { axeViolations } from "../test/axe";
import { moveWithRouter } from "../update/updates";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

function goOffline() {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  window.dispatchEvent(new Event("offline"));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the offline notice in the app shell", () => {
  it("appears inside a live region that was already on the page, so it is announced", async () => {
    stubApi();
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    const slot = screen.getByRole("main").querySelector(".offline-slot");
    // Online: the region is there, polite, and empty.
    expect(slot?.getAttribute("role")).toBe("status");
    expect(slot?.textContent).toBe("");

    act(goOffline);
    expect(slot?.textContent).toContain(en.states.offlineBody);
    // The notice adds no live region of its own: one region, read once.
    expect(slot?.querySelector("[role]")).toBeNull();
  });

  it("passes axe while offline", async () => {
    stubApi();
    const { container } = renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    act(goOffline);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("the router move for a held update tap (ADR 0025)", () => {
  it("AppShell hands the router's navigate to the updater, and takes it back when it goes", async () => {
    stubApi();
    const { unmount } = renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    // A held tap whose link left the screen is moved with this (update/tap.ts).
    let moved = false;
    act(() => {
      moved = moveWithRouter("/lessons");
    });
    expect(moved).toBe(true);
    expect(await screen.findByRole("heading", { level: 1, name: "Lessons" })).toBeTruthy();
    unmount();
    // Gone with AppShell: no router to move with.
    expect(moveWithRouter("/log")).toBe(false);
  });
});
