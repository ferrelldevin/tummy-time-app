import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { listenForInstall, resetInstall } from "../install/install-prompt";
import { en } from "../strings/en";
import { stubApi } from "../test/api-stub";
import { axeViolations } from "../test/axe";

const t = en.install;

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

/** Chrome's "you may offer to install" event, as a test-made stand-in. */
function offerInstall() {
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: vi.fn(() => Promise.resolve()),
    userChoice: Promise.resolve({ outcome: "accepted" as const }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return event;
}

beforeEach(() => {
  listenForInstall();
});
afterEach(() => {
  cleanup();
  resetInstall();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** An element's text without its decorative (aria-hidden) parts: what a screen reader says. */
function spokenText(el: Element): string {
  const copy = el.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return copy.textContent;
}

/** What each step's list item reads: the step, then its short "how to spot it". */
function stepTexts(steps: readonly { do: string; hint: string }[]): string[] {
  return steps.map((s) => (s.hint ? `${s.do} ${s.hint}` : s.do));
}

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

function useAgent(userAgent: string) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
}

describe("Add to your home screen", () => {
  it("is open to everyone, with a tab of numbered steps for iPhone, Android and a computer, and passes axe", async () => {
    stubApi({ signedIn: false });
    const { container } = renderAt("/add-to-home-screen");
    expect(await screen.findByRole("heading", { level: 1, name: t.title })).toBeDefined();
    const tablist = await screen.findByRole("tablist", { name: t.tabsLabel });
    const tabs = within(tablist).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      t.tabs.iphone,
      t.tabs.android,
      t.tabs.computer,
    ]);
    const expected = [t.iphoneSteps, t.androidSteps, t.computerSteps];
    tabs.forEach((tab, i) => {
      // Each tab names its panel, and the panel is named by its tab.
      const panel = document.getElementById(tab.getAttribute("aria-controls") ?? "");
      if (!panel) throw new Error(`no panel for ${tab.textContent}`);
      expect(panel.getAttribute("role")).toBe("tabpanel");
      expect(panel.getAttribute("aria-labelledby")).toBe(tab.id);
      // One numbered list of steps in each panel, in the catalog's words and order.
      const lists = within(panel)
        .queryAllByRole("list", { hidden: true })
        .filter((l) => l.tagName === "OL");
      expect(lists).toHaveLength(1);
      const [list] = lists;
      if (!list) throw new Error("one list expected");
      expect(within(list).getAllByRole("listitem", { hidden: true }).map(spokenText)).toEqual(
        stepTexts(expected[i] ?? []),
      );
    });
    // Exactly one panel is open, the selected tab's.
    const open = screen.getAllByRole("tabpanel");
    expect(open).toHaveLength(1);
    expect(open[0]?.getAttribute("aria-labelledby")).toBe(
      tabs.find((tab) => tab.getAttribute("aria-selected") === "true")?.id,
    );
    // No install button unless the browser offers it.
    expect(screen.queryByRole("button", { name: t.installButton })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("opens on the person's own device: iPhone, Android, or else a computer", async () => {
    for (const [agent, name] of [
      [IPHONE_UA, t.tabs.iphone],
      [ANDROID_UA, t.tabs.android],
      ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/133.0", t.tabs.computer],
    ] as const) {
      useAgent(agent);
      stubApi({ signedIn: false });
      renderAt("/add-to-home-screen");
      const tab = await screen.findByRole("tab", { selected: true });
      expect(tab.textContent).toBe(name);
      expect(screen.getAllByRole("tab", { selected: true })).toHaveLength(1);
      cleanup();
      vi.restoreAllMocks();
    }
  });

  it("the iPhone tab says to open the page in Safari first when it came from another app", async () => {
    useAgent(IPHONE_UA);
    stubApi({ signedIn: false });
    renderAt("/add-to-home-screen");
    const panel = await screen.findByRole("tabpanel");
    expect(panel.getAttribute("aria-labelledby")).toBe(
      screen.getByRole("tab", { name: t.tabs.iphone }).id,
    );
    expect(within(panel).getByText(t.iphoneInApp)).toBeDefined();
    fireEvent.click(screen.getByRole("tab", { name: t.tabs.android }));
    expect(within(screen.getByRole("tabpanel")).queryByText(t.iphoneInApp)).toBeNull();
  });

  it("the tabs work from the keyboard: one Tab stop, arrows (wrapping), Home and End", async () => {
    useAgent(IPHONE_UA);
    stubApi({ signedIn: false });
    renderAt("/add-to-home-screen");
    const first = await screen.findByRole("tab", { name: t.tabs.iphone });
    const tabs = screen.getAllByRole("tab");
    const selected = () => screen.getByRole("tab", { selected: true });
    // Only the selected tab is in the Tab order.
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(selected().textContent).toBe(t.tabs.android);
    expect(document.activeElement).toBe(selected());
    expect(screen.getByRole("tabpanel").textContent).toContain(t.androidSteps[0].do);
    fireEvent.keyDown(selected(), { key: "ArrowRight" });
    fireEvent.keyDown(selected(), { key: "ArrowRight" });
    expect(selected().textContent).toBe(t.tabs.iphone); // wraps round
    fireEvent.keyDown(selected(), { key: "ArrowLeft" });
    expect(selected().textContent).toBe(t.tabs.computer); // and back
    fireEvent.keyDown(selected(), { key: "Home" });
    expect(selected().textContent).toBe(t.tabs.iphone);
    fireEvent.keyDown(selected(), { key: "End" });
    expect(selected().textContent).toBe(t.tabs.computer);
    expect(document.activeElement).toBe(selected());
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([-1, -1, 0]);
    // A click opens a tab too.
    fireEvent.click(screen.getByRole("tab", { name: t.tabs.android }));
    expect(selected().textContent).toBe(t.tabs.android);
  });

  it("is linked from the header's Draft badge, from About and from the account screen", async () => {
    stubApi({ signedIn: true });
    renderAt("/");
    // Home has no footer any more: the link is in the Draft badge's popover in the header.
    fireEvent.click(await screen.findByRole("button", { name: en.draftBadge.label }));
    expect(screen.getByRole("link", { name: en.home.addToHomeScreen }).getAttribute("href")).toBe(
      "/add-to-home-screen",
    );
    cleanup();
    stubApi({ signedIn: true });
    renderAt("/about");
    expect(
      (await screen.findByRole("link", { name: en.home.addToHomeScreen })).getAttribute("href"),
    ).toBe("/add-to-home-screen");
    cleanup();
    stubApi({ signedIn: true });
    renderAt("/account");
    expect(
      (await screen.findByRole("link", { name: en.account.manage.addToHomeScreen })).getAttribute(
        "href",
      ),
    ).toBe("/add-to-home-screen");
  });

  it("where the browser offers to install, Home on a first visit offers nothing, and this page has an Install button", async () => {
    stubApi({ signedIn: false });
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    const event = offerInstall();
    // The browser's own install bar is held back too.
    expect(event.defaultPrevented).toBe(true);
    // Nothing on the first screen of a first visit: neither this page's button nor the card
    // (given time for the card's own file to load, so "none" is not "not loaded yet").
    await act(async () => {
      await import("../install/InstallScreens");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.queryByRole("button", { name: t.installButton })).toBeNull();
    expect(screen.queryByRole("button", { name: t.prompt.install })).toBeNull();

    fireEvent.click(await screen.findByRole("button", { name: en.draftBadge.label }));
    fireEvent.click(screen.getByRole("link", { name: en.home.addToHomeScreen }));
    const button = await screen.findByRole("button", { name: t.installButton });
    expect(screen.getByText(t.canInstall)).toBeDefined();
    await act(async () => {
      fireEvent.click(button);
      await Promise.resolve();
    });
    expect(event.prompt).toHaveBeenCalledTimes(1);
    // The offer can be used once.
    expect(screen.queryByRole("button", { name: t.installButton })).toBeNull();
  });

  it("once installed, the button goes away", async () => {
    stubApi({ signedIn: false });
    renderAt("/add-to-home-screen");
    await screen.findByRole("heading", { level: 1, name: t.title });
    offerInstall();
    expect(await screen.findByRole("button", { name: t.installButton })).toBeDefined();
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(screen.queryByRole("button", { name: t.installButton })).toBeNull();
  });
});
