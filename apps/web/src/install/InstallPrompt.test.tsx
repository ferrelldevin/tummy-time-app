import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { planStore } from "../plan/store";
import { TIMER_OPENS_AFTER } from "../plan/timer-lock";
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
// The Google app keeps "Safari/" in its user agent but adds "GSA/" (rules.ts).
const IPHONE_GOOGLE_APP_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/350.0.712345678 Mobile/15E148 Safari/604.1";
const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const COMPUTER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";

function useAgent(userAgent: string) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
}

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

/** A lesson finished on an earlier visit: stored on this phone before the app opens. */
function doneOnAnEarlierVisit() {
  planStore.markDone("sample-lesson-earlier");
}

/** The person finishes a lesson during this visit (made-up lesson ID). */
function finishALessonNow() {
  act(() => {
    planStore.markDone("sample-lesson");
  });
}

/** The card: a named <section> (a "region") in Home's page. */
const card = () => screen.queryByRole("region", { name: t.title });
/** What the status line says when the card appears on a phone. */
const SAID = `${t.announce} ${t.title}`;
/** The Your lessons heading, just above the card on Home. */
const journeyHeading = () => screen.getByRole("heading", { level: 2, name: en.home.journeyTitle });
/** The one hidden status line that speaks for the card. */
const statusLine = () => document.querySelector<HTMLElement>("[data-install-status]");

/**
 * Lets the card's own file (loaded once the moment comes) arrive, so "no card" below means none
 * was asked for, not "not loaded yet", and a card that was asked for is on the page.
 */
async function settle() {
  await act(async () => {
    await import("./InstallScreens");
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** Opens Home, then finishes a lesson during this visit. */
async function homeAfterALesson() {
  const rendered = renderAt("/");
  await screen.findByRole("heading", { level: 1 });
  finishALessonNow();
  await settle();
  return rendered;
}

beforeEach(() => {
  // Chrome on an Android phone unless a test says otherwise (jsdom's own reads as a computer).
  useAgent(ANDROID_UA);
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
  it("waits for the first lesson: before any lesson is done there is no card, not even loaded", async () => {
    stubApi({ signedIn: false });
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    offerInstall();
    await settle();
    expect(card()).toBeNull();
    expect(screen.queryByRole("button", { name: t.install })).toBeNull();
    // Not even loaded: the card's code waits for the first lesson.
    expect(statusLine()).toBeNull();
  });

  it("with a lesson done on an earlier visit, it is in the page at once, under Your lessons", async () => {
    doneOnAnEarlierVisit();
    stubApi({ signedIn: false });
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    offerInstall();
    await settle();
    const shown = card();
    if (!shown) throw new Error("card expected");
    // A card in Home's page, after the Your lessons section: it covers nothing (Devin, Dec 31).
    const spot = shown.parentElement;
    expect(spot?.classList.contains("home-install")).toBe(true);
    const lessons = document.querySelector('[data-studio="journey"]');
    if (!lessons) throw new Error("no Your lessons section");
    expect(lessons.compareDocumentPosition(shown) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows once the first lesson is finished during this visit, with Install and Not now, passes axe, and only on Home", async () => {
    stubApi({ signedIn: false });
    const { container } = renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    finishALessonNow();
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
    // It takes no focus when it appears.
    expect(shown.contains(document.activeElement)).toBe(false);
    // In Home's page, inside <main>, as a named section: never floating over a button.
    expect(shown.tagName).toBe("SECTION");
    expect(shown.closest("main")).not.toBeNull();
    // Said once, by one hidden status line outside the card. The card itself is not a live
    // region, so a change inside it is not read out again.
    expect(shown.closest('[role="status"], [role="alert"], [aria-live]')).toBeNull();
    const status = statusLine();
    expect(status?.getAttribute("role")).toBe("status");
    expect(status?.contains(shown)).toBe(false);
    expect(status?.textContent).toBe(SAID);
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.click(screen.getByRole("link", { name: en.nav.lessons }));
    await screen.findByRole("heading", { level: 1, name: en.lessons.title });
    expect(card()).toBeNull();

    // Back on Home it is there again, in the page like any other card: only Not now, Close or
    // Escape end it for the visit (leaving Home no longer does, since it covers nothing). It is
    // not said again.
    fireEvent.click(screen.getByRole("link", { name: en.nav.home }));
    await screen.findByRole("heading", { level: 1, name: en.home.title });
    await settle();
    expect(card()).not.toBeNull();
    expect(status?.textContent).toBe(SAID);
  });

  it("Install opens the browser's own question once; once added, the card is gone and focus stays in the page", async () => {
    stubApi({ signedIn: false });
    await homeAfterALesson();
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
    // Focus goes to the Your lessons heading just above, not to the top of Home.
    expect(document.activeElement).toBe(journeyHeading());
  });

  it("if the person says no in the browser's question, the card points to the steps", async () => {
    stubApi({ signedIn: false });
    await homeAfterALesson();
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

  it("Not now points to the steps and is said once (by focus), not twice; Close (or Escape) ends it for the rest of the visit", async () => {
    stubApi({ signedIn: false });
    await homeAfterALesson();
    offerInstall();
    await settle();
    const notNow = screen.getByRole("button", { name: t.notNow });
    notNow.focus();
    fireEvent.click(notNow);
    const later = screen.getByRole("heading", { level: 2, name: t.laterTitle });
    expect(document.activeElement).toBe(later);
    // Focus on the heading says "No problem"; the status line does not say it again.
    expect(statusLine()?.textContent).toBe(SAID);
    expect(later.closest('[role="status"], [role="alert"], [aria-live]')).toBeNull();
    expect(screen.getByRole("link", { name: t.howTo }).getAttribute("href")).toBe(
      "/add-to-home-screen",
    );
    fireEvent.keyDown(later, { key: "Escape" });
    expect(screen.queryByRole("heading", { level: 2, name: t.laterTitle })).toBeNull();
    // Focus goes to the Your lessons heading just above, not to the top of Home.
    expect(document.activeElement).toBe(journeyHeading());

    // Away and back, with a new offer and another lesson: still nothing this visit.
    fireEvent.click(screen.getByRole("link", { name: en.nav.lessons }));
    await screen.findByRole("heading", { level: 1, name: en.lessons.title });
    fireEvent.click(screen.getByRole("link", { name: en.nav.home }));
    await screen.findByRole("heading", { level: 1, name: en.home.title });
    act(() => {
      planStore.markDone("sample-lesson-2");
    });
    offerInstall();
    await settle();
    expect(card()).toBeNull();
  });

  it("Not now with focus elsewhere: the status line says No problem, once", async () => {
    stubApi({ signedIn: false });
    await homeAfterALesson();
    offerInstall();
    await settle();
    // A tap that does not move focus (Safari on a Mac does not focus a clicked button).
    fireEvent.click(screen.getByRole("button", { name: t.notNow }));
    expect(screen.getByRole("heading", { level: 2, name: t.laterTitle })).toBeDefined();
    expect(statusLine()?.textContent).toBe(t.laterTitle);
  });

  it("Close on the Not now card ends it too", async () => {
    stubApi({ signedIn: false });
    await homeAfterALesson();
    offerInstall();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: t.notNow }));
    fireEvent.click(screen.getByRole("button", { name: t.close }));
    expect(screen.queryByRole("heading", { level: 2, name: t.laterTitle })).toBeNull();
    expect(promptMemory.dismissed()).toBe(true);
  });

  it("Escape on the first card closes it without asking again", async () => {
    stubApi({ signedIn: false });
    await homeAfterALesson();
    offerInstall();
    await settle();
    const install = screen.getByRole("button", { name: t.install });
    install.focus();
    fireEvent.keyDown(install, { key: "Escape" });
    expect(card()).toBeNull();
    expect(screen.queryByRole("heading", { level: 2, name: t.laterTitle })).toBeNull();
    // Focus goes to the Your lessons heading just above, not to the top of Home.
    expect(document.activeElement).toBe(journeyHeading());
  });

  it("never shows when the app is already on the home screen", async () => {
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
    await homeAfterALesson();
    offerInstall();
    await settle();
    expect(card()).toBeNull();
  });

  it("goes away when the browser says the app was installed", async () => {
    stubApi({ signedIn: false });
    await homeAfterALesson();
    offerInstall();
    await settle();
    expect(card()).not.toBeNull();
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(card()).toBeNull();
  });

  it("opened on another screen, it waits for Home: nothing there, then the card on Home", async () => {
    // The first lesson, done on an earlier visit, so the timer is open (ADR 0024) and the card's
    // code is loaded. Timing a tummy time is no longer the trigger; only the first lesson is.
    planStore.markDone(TIMER_OPENS_AFTER);
    stubApi({ signedIn: false });
    renderAt("/start-tummy-time");
    await screen.findByRole("heading", { level: 1, name: en.startTummyTime.title });
    offerInstall();
    await settle();
    expect(card()).toBeNull();
    // Nothing is said away from Home: there is no card to speak for.
    expect(statusLine()?.textContent ?? "").toBe("");
    fireEvent.click(screen.getByRole("link", { name: en.nav.home }));
    await screen.findByRole("heading", { level: 1, name: en.home.title });
    await settle();
    expect(card()).not.toBeNull();
    // It came with Home, as part of the page, so nothing is said about it.
    expect(statusLine()?.textContent ?? "").toBe("");
  });

  it("on a computer it says install on your computer, not home screen", async () => {
    useAgent(COMPUTER_UA);
    stubApi({ signedIn: false });
    const { container } = await homeAfterALesson();
    offerInstall();
    await settle();
    const shown = screen.getByRole("region", { name: t.computerTitle });
    expect(within(shown).getByText(t.computerBody)).toBeDefined();
    expect(within(shown).getByRole("button", { name: t.install })).toBeDefined();
    expect(shown.textContent).not.toMatch(/home screen/i);
    expect(statusLine()?.textContent).toBe(`${t.announce} ${t.computerTitle}`);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("on an iPhone, where a page cannot install itself, it shows the three taps and links to all the steps", async () => {
    useAgent(IPHONE_UA);
    stubApi({ signedIn: false });
    const { container } = await homeAfterALesson();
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
    // On an iPhone it needs no offer, so it is drawn with the rest of Home and not said.
    expect(statusLine()?.textContent ?? "").toBe("");
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(within(shown).getByRole("button", { name: t.notNow }));
    expect(card()).toBeNull();
  });

  it("inside another app's built-in browser on an iPhone, it shows how to open the page in Safari first", async () => {
    useAgent(IPHONE_IN_APP_UA);
    stubApi({ signedIn: false });
    const { container } = await homeAfterALesson();
    const shown = card();
    if (!shown) throw new Error("card expected");
    expect(within(shown).getByText(t.inAppBody)).toBeDefined();
    expect(
      within(shown)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual([...t.inAppSteps]);
    // Not the Share steps: that menu has no Add to Home Screen inside another app.
    expect(within(shown).queryByText(t.iphoneBody)).toBeNull();
    expect(within(shown).getByRole("link", { name: t.allSteps }).getAttribute("href")).toBe(
      "/add-to-home-screen",
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it("in the Google app on an iPhone, it also shows how to open the page in Safari first", async () => {
    useAgent(IPHONE_GOOGLE_APP_UA);
    stubApi({ signedIn: false });
    await homeAfterALesson();
    const shown = card();
    if (!shown) throw new Error("card expected");
    expect(within(shown).getByText(t.inAppBody)).toBeDefined();
    expect(within(shown).queryByText(t.iphoneBody)).toBeNull();
  });

  it("where the browser never offers (the demo in Chrome), there is no card and the steps page still works", async () => {
    stubApi({ signedIn: false });
    await homeAfterALesson();
    expect(card()).toBeNull();
    // Home has no footer any more: the steps page is linked from the Draft badge at Home's foot.
    fireEvent.click(await screen.findByRole("button", { name: en.draftBadge.label }));
    fireEvent.click(screen.getByRole("link", { name: en.home.addToHomeScreen }));
    expect(await screen.findByRole("heading", { level: 1, name: en.install.title })).toBeDefined();
    expect(screen.getByRole("tablist", { name: en.install.tabsLabel })).toBeDefined();
  });
});
