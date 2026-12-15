import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { planStore } from "../plan/store";
import { en } from "../strings/en";
import { stubApi } from "../test/api-stub";
import { axeViolations } from "../test/axe";
import { listenForInstall, resetInstall } from "./install-prompt";
import { promptMemory } from "./rules";

const t = en.install.prompt;

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const IPHONE_IN_APP_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 SomeApp/1.0";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

/** Chrome's "you may offer to install" event, as a test-made stand-in. */
function offerInstall(outcome: "accepted" | "dismissed" = "accepted") {
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: vi.fn(() => Promise.resolve()),
    userChoice: Promise.resolve({ outcome }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return event;
}

/** The person has finished one lesson on this phone (made-up lesson ID). */
function finishedALesson() {
  planStore.markDone("sample-lesson");
}

const card = () => screen.queryByRole("group", { name: t.title });

/**
 * Lets the card's own file (loaded on first show) arrive, so "no card" below means none was asked
 * for, not "not loaded yet", and a card that was asked for is on the page.
 */
async function settle() {
  await act(async () => {
    await import("./InstallCard");
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(() => {
  listenForInstall();
});
afterEach(() => {
  cleanup();
  resetInstall();
  promptMemory.reset();
  planStore.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Add TeleTummy to your home screen: the card on Home", () => {
  it("is not on the first screen of a first visit, even when the browser offers", async () => {
    stubApi({ signedIn: false });
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    offerInstall();
    await settle();
    expect(card()).toBeNull();
    expect(screen.queryByRole("button", { name: t.install })).toBeNull();
  });

  it("shows once the person has used the app, with Install and Not now, passes axe, and only on Home", async () => {
    finishedALesson();
    stubApi({ signedIn: false });
    const { container } = renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    await settle();
    expect(card()).toBeNull(); // nothing until the browser offers
    offerInstall();
    await settle();
    const shown = card();
    if (!shown) throw new Error("card expected");
    expect(within(shown).getByRole("heading", { level: 2, name: t.title })).toBeDefined();
    expect(within(shown).getByText(t.body)).toBeDefined();
    expect(within(shown).getByRole("button", { name: t.install })).toBeDefined();
    expect(within(shown).getByRole("button", { name: t.notNow })).toBeDefined();
    // Announced politely once, not a modal: it takes no focus when it appears.
    expect(shown.closest('[role="status"]')).not.toBeNull();
    expect(shown.contains(document.activeElement)).toBe(false);
    // Leaves room at the end of the page so it covers nothing there.
    expect(document.documentElement.dataset.installCard).toBe("");
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.click(screen.getByRole("link", { name: en.nav.lessons }));
    await screen.findByRole("heading", { level: 1, name: en.lessons.title });
    expect(card()).toBeNull();
    expect(document.documentElement.dataset.installCard).toBeUndefined();
  });

  it("Install opens the browser's own question once; once added, the card is gone and focus stays in the page", async () => {
    finishedALesson();
    stubApi({ signedIn: false });
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    const event = offerInstall("accepted");
    await settle();
    const install = screen.getByRole("button", { name: t.install });
    install.focus();
    await act(async () => {
      fireEvent.click(install);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(card()).toBeNull();
    expect(document.activeElement).toBe(document.getElementById("main"));
  });

  it("if the person says no in the browser's question, the card points to the steps", async () => {
    finishedALesson();
    stubApi({ signedIn: false });
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    offerInstall("dismissed");
    await settle();
    const install = screen.getByRole("button", { name: t.install });
    install.focus();
    await act(async () => {
      fireEvent.click(install);
      await Promise.resolve();
      await Promise.resolve();
    });
    const later = screen.getByRole("heading", { level: 2, name: t.laterTitle });
    // Focus follows the change, so a keyboard or screen reader user is not left nowhere.
    expect(document.activeElement).toBe(later);
    const howTo = screen.getByRole("link", { name: t.howTo });
    expect(howTo.getAttribute("href")).toBe("/add-to-home-screen");
    fireEvent.click(howTo);
    expect(await screen.findByRole("heading", { level: 1, name: en.install.title })).toBeDefined();
    expect(screen.queryByRole("heading", { level: 2, name: t.laterTitle })).toBeNull();
  });

  it("Not now points to the steps; Close (or Escape) ends it for the rest of the visit", async () => {
    finishedALesson();
    stubApi({ signedIn: false });
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    offerInstall();
    await settle();
    const notNow = screen.getByRole("button", { name: t.notNow });
    notNow.focus();
    fireEvent.click(notNow);
    const later = screen.getByRole("heading", { level: 2, name: t.laterTitle });
    expect(document.activeElement).toBe(later);
    expect(screen.getByRole("link", { name: t.howTo }).getAttribute("href")).toBe(
      "/add-to-home-screen",
    );
    fireEvent.keyDown(later, { key: "Escape" });
    expect(screen.queryByRole("heading", { level: 2, name: t.laterTitle })).toBeNull();
    expect(document.activeElement).toBe(document.getElementById("main"));

    // Away and back, with a new offer from the browser: still nothing this visit.
    fireEvent.click(screen.getByRole("link", { name: en.nav.lessons }));
    await screen.findByRole("heading", { level: 1, name: en.lessons.title });
    fireEvent.click(screen.getByRole("link", { name: en.nav.home }));
    await screen.findByRole("heading", { level: 1, name: en.home.title });
    offerInstall();
    await settle();
    expect(card()).toBeNull();
  });

  it("Close on the Not now card ends it too", async () => {
    finishedALesson();
    stubApi({ signedIn: false });
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    offerInstall();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: t.notNow }));
    fireEvent.click(screen.getByRole("button", { name: t.close }));
    expect(screen.queryByRole("heading", { level: 2, name: t.laterTitle })).toBeNull();
    expect(promptMemory.dismissed()).toBe(true);
  });

  it("Escape on the first card closes it without asking again", async () => {
    finishedALesson();
    stubApi({ signedIn: false });
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    offerInstall();
    await settle();
    const install = screen.getByRole("button", { name: t.install });
    install.focus();
    fireEvent.keyDown(install, { key: "Escape" });
    expect(card()).toBeNull();
    expect(screen.queryByRole("heading", { level: 2, name: t.laterTitle })).toBeNull();
    expect(document.activeElement).toBe(document.getElementById("main"));
  });

  it("never shows when the app is already on the home screen", async () => {
    finishedALesson();
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query === "(display-mode: standalone)",
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    stubApi({ signedIn: false });
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    offerInstall();
    await settle();
    expect(card()).toBeNull();
  });

  it("goes away when the browser says the app was installed", async () => {
    finishedALesson();
    stubApi({ signedIn: false });
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    offerInstall();
    await settle();
    expect(card()).not.toBeNull();
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(card()).toBeNull();
  });

  it("opening the timer counts as using the app", async () => {
    stubApi({ signedIn: false });
    renderAt("/start-tummy-time");
    await screen.findByRole("heading", { level: 1, name: en.startTummyTime.title });
    fireEvent.click(screen.getByRole("link", { name: en.nav.home }));
    await screen.findByRole("heading", { level: 1, name: en.home.title });
    offerInstall();
    await settle();
    expect(card()).not.toBeNull();
  });

  it("on an iPhone, where a page cannot install itself, it shows the three taps and links to all the steps", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_UA);
    finishedALesson();
    stubApi({ signedIn: false });
    const { container } = renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    await settle();
    const shown = card();
    if (!shown) throw new Error("card expected");
    expect(within(shown).getByText(t.iphoneBody)).toBeDefined();
    expect(
      within(shown)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(t.iphoneSteps.map((s, i) => (i === 2 ? `${en.install.iphoneSteps[2].key}${s}` : s)));
    expect(within(shown).queryByRole("button", { name: t.install })).toBeNull();
    expect(within(shown).getByRole("link", { name: t.allSteps }).getAttribute("href")).toBe(
      "/add-to-home-screen",
    );
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(within(shown).getByRole("button", { name: t.notNow }));
    expect(card()).toBeNull();
  });

  it("not inside another app's built-in browser on an iPhone (no Share menu there)", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_IN_APP_UA);
    finishedALesson();
    stubApi({ signedIn: false });
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    await settle();
    expect(card()).toBeNull();
  });

  it("where the browser never offers (the demo in Chrome), there is no card and the steps page still works", async () => {
    finishedALesson();
    stubApi({ signedIn: false });
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    await settle();
    expect(card()).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: en.home.addToHomeScreen }));
    expect(await screen.findByRole("heading", { level: 1, name: en.install.title })).toBeDefined();
    expect(screen.getByRole("tablist", { name: en.install.tabsLabel })).toBeDefined();
  });
});
