import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { syncReady } from "../../test/sync-ready";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../App";
import { LOCAL_DB_NAME, startLogSync, wipeLocalData } from "../../log/local-data";
import { timer } from "../../log/timer";
import { planStore } from "../../plan/store";
import { TIMER_OPENS_AFTER } from "../../plan/timer-lock";
import { en } from "../../strings/en";
import { sampleCaregiver, stubApi } from "../../test/api-stub";
import { axeViolations } from "../../test/axe";

/**
 * The log screens in jsdom, with the API stubbed and a fresh in-memory IndexedDB per test.
 * The real API, a real browser and two phones are in e2e/log.spec.ts.
 */

/**
 * The timer's crying coach link: "Baby crying?" on screen, "Try this." for screen readers only
 * (jsdom joins the two without the space a browser keeps, hence the \s*).
 */
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const COACH_LINK = new RegExp(
  `^${escape(en.home.babyCrying)}\\s*${escape(en.home.babyCryingTry)}$`,
);

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

afterEach(async () => {
  cleanup();
  timer.stop(Date.now());
  planStore.clear();
  await wipeLocalData();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function databaseNames(): Promise<string[]> {
  return (await indexedDB.databases()).map((d) => d.name ?? "");
}

/** Wraps the stubbed fetch so the server takes every log write (the plain stub answers 404). */
function logWritesSucceed(): void {
  const inner = globalThis.fetch;
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith("/api/logs/") && init.method === "PUT") {
      const body = JSON.parse(typeof init.body === "string" ? init.body : "{}") as object;
      const id = url.slice("/api/logs/".length);
      return Promise.resolve(
        Response.json({ id, ...body, rev: 1, deletedAt: null, caregiverId: null }),
      );
    }
    return inner(input, init);
  });
}

/** Wraps the stubbed fetch so log writes fail as if there were no network. */
function logWritesFail(): void {
  const inner = globalThis.fetch;
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith("/api/logs/")) return Promise.reject(new TypeError("Failed to fetch"));
    return inner(input, init);
  });
}

async function addEntry(minutesAgo: number, durationSeconds: number) {
  const sync = await startLogSync();
  return sync.add({
    startedAt: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    durationSeconds,
  });
}

describe("Start tummy time", () => {
  // The timer opens after the first lesson (ADR 0024; locked and unlocked are tested in
  // pages/timer-lock.test.tsx). These tests are about the timer itself, so it is open here.
  beforeEach(() => {
    planStore.markDone(TIMER_OPENS_AFTER);
  });

  // Home's big button must never lead to a sign-in wall. Signed out, the timer works and saves
  // nothing: no log, no IndexedDB, no localStorage.
  it("works signed out, says it saves nothing, offers sign-in, and has no axe violations", async () => {
    stubApi({ signedIn: false });
    const now = vi.spyOn(Date, "now");
    now.mockReturnValue(1_800_000_000_000);
    const storedBefore = localStorage.getItem("tummy-plan");
    const { container } = renderAt("/start-tummy-time");
    await screen.findByRole("heading", { level: 1, name: en.startTummyTime.title });
    expect(screen.getByText(en.startTummyTime.notSignedIn)).toBeDefined();
    expect(
      screen.getByRole("link", { name: en.startTummyTime.signInToSave }).getAttribute("href"),
    ).toBe("/welcome");
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.start }));
    expect(screen.getByText(en.startTummyTime.started).getAttribute("role")).toBe("status");
    now.mockReturnValue(1_800_000_000_000 + 5 * 60_000 + 400);
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.stopSignedOut }));
    expect(
      await screen.findByText(
        "That was 5 minutes of tummy time. Every minute counts. It was not saved.",
      ),
    ).toBeDefined();
    now.mockRestore();
    expect(await databaseNames()).not.toContain(LOCAL_DB_NAME);
    // The only thing in localStorage is the lesson progress this test set up (to open the
    // timer), exactly as it was before: the timer wrote nothing.
    expect(Object.keys(localStorage)).toEqual(["tummy-plan"]);
    expect(localStorage.getItem("tummy-plan")).toBe(storedBefore);
  });

  // Block 13: the coach is reachable from a running timer, and the timer keeps going while it is open.
  it.each([true, false])(
    "offers the crying coach while the timer runs, and keeps timing there (signed in: %s)",
    async (signedIn) => {
      stubApi({ signedIn });
      const { container } = renderAt("/start-tummy-time");
      await screen.findByRole("heading", { level: 1, name: en.startTummyTime.title });
      expect(screen.queryByRole("link", { name: COACH_LINK })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.start }));
      const coach = screen.getByRole("link", { name: COACH_LINK });
      expect(coach.getAttribute("href")).toBe("/baby-crying");
      expect(await axeViolations(container)).toEqual([]);
      fireEvent.click(coach);
      await screen.findByRole("heading", { level: 1, name: en.babyCrying.title });
      expect(timer.isRunning()).toBe(true);
      fireEvent.click(screen.getByRole("link", { name: en.babyCrying.backToTimer }));
      await screen.findByRole("heading", { level: 1, name: en.startTummyTime.title });
      expect(
        screen.getByRole("button", {
          name: signedIn ? en.startTummyTime.stop : en.startTummyTime.stopSignedOut,
        }),
      ).toBeDefined();
    },
  );

  it("still works when the sign-in check fails, because the timer needs no server", async () => {
    stubApi({
      signedIn: true,
      replies: {
        "GET /api/me": [{ status: 500, body: { error: { code: "internal", message: "Oops." } } }],
      },
    });
    const { container } = renderAt("/start-tummy-time");
    await screen.findByRole("heading", { level: 1, name: en.startTummyTime.title });
    // It does not claim the person is signed out; it says the check failed and offers a retry.
    expect(screen.getByText(en.startTummyTime.checkFailed)).toBeDefined();
    expect(screen.queryByText(en.startTummyTime.notSignedIn)).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.start }));
    // The retry passes (the stub answers signed in now): the same running timer can be saved.
    const retry = screen.getByRole("button", { name: en.states.tryAgain });
    fireEvent.click(retry);
    // One check at a time.
    expect(retry.getAttribute("aria-disabled")).toBe("true");
    await syncReady();
    expect(screen.getByRole("button", { name: en.startTummyTime.stop })).toBeDefined();
  });

  it("signed out, a very short tap is not praised as tummy time", async () => {
    stubApi({ signedIn: false });
    renderAt("/start-tummy-time");
    await screen.findByRole("heading", { level: 1, name: en.startTummyTime.title });
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.start }));
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.stopSignedOut }));
    expect(await screen.findByText(en.startTummyTime.tooShortSignedOut)).toBeDefined();
  });

  it("has one large Start control, a timer screen readers can query, and no axe violations", async () => {
    stubApi({ signedIn: true });
    const { container } = renderAt("/start-tummy-time");
    await screen.findByRole("heading", { level: 1, name: en.startTummyTime.title });
    const timerRegion = screen.getByRole("timer");
    expect(timerRegion.getAttribute("aria-live")).toBe("off");
    expect(timerRegion.textContent).toContain("0 seconds");
    expect(screen.getByRole("button", { name: en.startTummyTime.start })).toBeDefined();
    await syncReady();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("announces the start once, and the save once, with praise for the effort", async () => {
    stubApi({ signedIn: true });
    const now = vi.spyOn(Date, "now");
    now.mockReturnValue(1_800_000_000_000);
    renderAt("/start-tummy-time");
    await syncReady();
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.start }));
    const status = screen.getByText(en.startTummyTime.started);
    expect(status.getAttribute("role")).toBe("status");
    now.mockReturnValue(1_800_000_000_000 + 5 * 60_000 + 400);
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.stop }));
    expect(
      await screen.findByText("Saved 5 minutes of tummy time. Every minute counts."),
    ).toBeDefined();
    // The big clock keeps the time just timed, under "Last time", and the message sits right
    // above the button, so the result is in sight without scrolling.
    expect(screen.getByRole("timer").textContent).toContain("5 minutes");
    expect(screen.getByText(en.startTummyTime.lastLabel)).toBeDefined();
    const button = screen.getByRole("button", { name: en.startTummyTime.start });
    expect(button.closest(".timer-panel")?.textContent).toContain("Saved 5 minutes");
    // The timer's message is the one "saved": no "Saved" line repeats it on this screen.
    expect(screen.queryByText(en.log.sync.saved)).toBeNull();
    now.mockRestore();
    const sync = await startLogSync();
    expect(sync.getState().entries.map((e) => e.durationSeconds)).toEqual([300]);
  });

  it("keeps the screen on while the timer runs, and lets it sleep after Stop", async () => {
    stubApi({ signedIn: true });
    const release = vi.fn(() => Promise.resolve());
    const request = vi.fn(() => Promise.resolve({ released: false, release }));
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
    try {
      renderAt("/start-tummy-time");
      await syncReady();
      expect(request).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.start }));
      await waitFor(() => {
        expect(request).toHaveBeenCalledWith("screen");
      });
      await act(async () => {
        await Promise.resolve();
      });
      fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.stop }));
      expect(release).toHaveBeenCalledOnce();
    } finally {
      Reflect.deleteProperty(navigator, "wakeLock");
    }
  });

  // The lock belongs to the timer, not to the timer screen: the coach opened mid-session must not
  // let the phone go dark (the breathing step alone takes about half a minute).
  it("keeps the screen on while the crying coach is open, until the timer stops", async () => {
    stubApi({ signedIn: true });
    const release = vi.fn(() => Promise.resolve());
    const request = vi.fn(() => Promise.resolve({ released: false, release }));
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
    try {
      renderAt("/start-tummy-time");
      await syncReady();
      fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.start }));
      await waitFor(() => {
        expect(request).toHaveBeenCalledWith("screen");
      });
      await act(async () => {
        await Promise.resolve();
      });
      fireEvent.click(screen.getByRole("link", { name: COACH_LINK }));
      await screen.findByRole("heading", { level: 1, name: en.babyCrying.title });
      expect(release).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("link", { name: en.babyCrying.backToTimer }));
      fireEvent.click(await screen.findByRole("button", { name: en.startTummyTime.stop }));
      expect(release).toHaveBeenCalledOnce();
      expect(request).toHaveBeenCalledOnce();
    } finally {
      Reflect.deleteProperty(navigator, "wakeLock");
    }
  });

  it("does not save a tap that was too short", async () => {
    stubApi({ signedIn: true });
    renderAt("/start-tummy-time");
    await syncReady();
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.start }));
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.stop }));
    expect(await screen.findByText(en.startTummyTime.tooShort)).toBeDefined();
    expect((await startLogSync()).getState().entries).toEqual([]);
  });

  it("if the save fails after the timer stops, it says the time and offers Add a time", async () => {
    stubApi({ signedIn: true });
    renderAt("/start-tummy-time");
    await syncReady();
    const sync = await startLogSync();
    const add = vi.spyOn(sync, "add").mockRejectedValueOnce(new Error("made-up failure"));
    const now = vi.spyOn(Date, "now");
    now.mockReturnValue(1_800_000_000_000);
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.start }));
    expect(screen.queryByRole("link", { name: en.startTummyTime.addInstead })).toBeNull();
    now.mockReturnValue(1_800_000_000_000 + 5 * 60_000 + 400);
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.stop }));
    expect(
      await screen.findByText("We could not save that time (5 minutes). You can add it yourself."),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: en.startTummyTime.addInstead }).getAttribute("href"),
    ).toBe("/log/add");
    // A new start clears the offer: it belongs to the time that was not saved.
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.start }));
    expect(screen.queryByRole("link", { name: en.startTummyTime.addInstead })).toBeNull();
    now.mockRestore();
    add.mockRestore();
  });
});

describe("the log", () => {
  it("shows an empty state, with no axe violations", async () => {
    stubApi({ signedIn: true });
    const { container } = renderAt("/log");
    expect(await screen.findByText(en.log.emptyTitle)).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("puts Start tummy time first, filled, and the other ways in quieter below it", async () => {
    stubApi({ signedIn: true, me: { caregiver: { ...sampleCaregiver, basicsDone: false } } });
    renderAt("/log");
    await screen.findByText(en.log.emptyTitle);
    const main = screen.getByRole("main");
    const start = within(main).getByRole("link", { name: en.log.start });
    const add = within(main).getByRole("link", { name: en.log.add });
    const basics = await within(main).findByRole("link", { name: en.caregivers.finishBasics });
    const actions: HTMLElement[] = [...main.querySelectorAll("a")];
    expect(actions.indexOf(start)).toBeLessThan(actions.indexOf(add));
    expect(start.className).toContain("btn--primary");
    expect(add.className).not.toContain("btn--primary");
    expect(add.className).not.toContain("btn--block");
    expect(actions.indexOf(start)).toBeLessThan(actions.indexOf(basics));
    expect(basics.className).not.toContain("btn--block");
  });

  it("groups entries by day, newest first, lengths in words", async () => {
    // Entries 10 and 30 minutes old must fall on today. Run at midday, so a run
    // just after midnight (CI uses UTC) cannot split them across two days.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 15, 12, 0));
    stubApi({ signedIn: true });
    logWritesFail();
    await addEntry(2 * 24 * 60, 600);
    await addEntry(30, 90);
    await addEntry(10, 300);
    const { container } = renderAt("/log");
    const today = await screen.findByRole("heading", { level: 2, name: en.log.today });
    const days = screen
      .getAllByRole("heading", { level: 2 })
      .map((h) => h.textContent)
      .filter((text) => text !== en.week.title);
    expect(days[0]).toBe(en.log.today);
    expect(days).toHaveLength(2);
    const todayList = within(today.closest("section") ?? document.body).getAllByRole("listitem");
    expect(
      todayList.map((li) => li.querySelector(".log-entry__text span:last-child")?.textContent),
    ).toEqual(["5 minutes", "1 minute 30 seconds"]);
    // Each day says how many sessions it had and how long they came to.
    expect(
      within(today.closest("section") ?? document.body).getByText(
        "2 sessions, 6 minutes 30 seconds in all",
      ),
    ).toBeDefined();
    // Waiting to be sent: the plain words say it is safe here.
    expect(await screen.findByText(en.log.sync.unreachable)).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("Home shows today's sessions and minutes, and the week counts sessions", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 15, 12, 0));
    stubApi({ signedIn: true });
    logWritesFail();
    await addEntry(2 * 24 * 60, 600);
    await addEntry(30, 90);
    await addEntry(10, 300);
    const { container } = renderAt("/");
    expect(
      await screen.findByText("2 sessions of tummy time today, 6 minutes 30 seconds in all"),
    ).toBeDefined();
    expect(screen.getByText("3 sessions, 16 minutes 30 seconds in all")).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("Home shows no week chart until the first time, then shows it", async () => {
    stubApi({ signedIn: true });
    logWritesFail();
    renderAt("/");
    expect(await screen.findByText(en.home.todayNone)).toBeDefined();
    // Seven empty bars took half the screen; they wait for a first time.
    expect(screen.queryByRole("heading", { level: 2, name: en.week.title })).toBeNull();
    expect(screen.queryByRole("link", { name: en.home.weekLink })).toBeNull();
    await act(async () => {
      await addEntry(10, 300);
    });
    expect(await screen.findByRole("heading", { level: 2, name: en.week.title })).toBeDefined();
    expect(screen.getByRole("link", { name: en.home.weekLink })).toBeDefined();
  });

  it('the week chart says "<1" over a day with less than a minute, not "0"', async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 15, 12, 0));
    stubApi({ signedIn: true });
    logWritesFail();
    await addEntry(30, 40);
    await addEntry(24 * 60, 150);
    renderAt("/");
    await screen.findByRole("heading", { level: 2, name: en.week.title });
    const values = [...document.querySelectorAll(".week-chart__value")].map((v) => v.textContent);
    // Yesterday 2 minutes 30 seconds rounds to 3; today 40 seconds is under one.
    expect(values.slice(-2)).toEqual(["3", en.week.underOne]);
    // Screen readers hear the real length, not the sign.
    const lastBar = [...document.querySelectorAll(".week-chart__day")].at(-1);
    expect(lastBar?.querySelector(".visually-hidden")?.textContent).toContain("40 seconds");
  });

  it("the week chart shows sessions per day and steps back and forth a week at a time", async () => {
    // Sunday 15 March 2026, midday: two times today, one 9 days ago (the week before).
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 15, 12, 0));
    stubApi({ signedIn: true });
    logWritesFail();
    await addEntry(9 * 24 * 60, 600);
    await addEntry(30, 90);
    await addEntry(10, 300);
    const { container } = renderAt("/log");
    const chart = within(
      (await screen.findByRole("heading", { level: 2, name: en.week.title })).closest("section") ??
        document.body,
    );
    expect(chart.getByText("March 9 to March 15")).toBeDefined();
    expect(chart.getByText("2 sessions, 6 minutes 30 seconds in all")).toBeDefined();
    // The count is on screen under today's bar, not only in the screen reader text.
    const today = chart.getAllByRole("listitem").at(-1);
    if (!today) throw new Error("no today");
    expect(today.className).toContain("week-chart__day--today");
    expect(within(today).getByText("2×")).toBeDefined();
    expect(within(today).getByText("Sunday: 6 minutes 30 seconds, 2 sessions")).toBeDefined();
    expect(chart.getByText(en.week.key).getAttribute("aria-hidden")).toBe("true");

    const previous = chart.getByRole("button", { name: en.week.previous });
    const next = chart.getByRole("button", { name: en.week.next });
    // This week is the newest: Next stays focusable but does nothing.
    expect(next.getAttribute("aria-disabled")).toBe("true");
    expect(previous.getAttribute("aria-disabled")).toBe("false");
    fireEvent.click(next);
    expect(chart.getByText("March 9 to March 15")).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.click(previous);
    expect(
      await chart.findByRole("heading", { level: 2, name: en.week.titleEarlier }),
    ).toBeDefined();
    expect(chart.getByText("March 2 to March 8")).toBeDefined();
    expect(chart.getByText("1 session, 10 minutes in all")).toBeDefined();
    // Screen readers hear which week it is now.
    const status = chart.getByText("March 2 to March 8. 1 session, 10 minutes in all");
    expect(status.getAttribute("role")).toBe("status");
    // Nothing is logged before it, and no day in it is marked as today.
    expect(previous.getAttribute("aria-disabled")).toBe("true");
    expect(next.getAttribute("aria-disabled")).toBe("false");
    expect(container.querySelector(".week-chart__day--today")).toBeNull();
    // The same buttons stay, so keyboard focus is never dropped.
    expect(chart.getByRole("button", { name: en.week.previous })).toBe(previous);
    // The list below is still the whole log.
    expect(screen.getByRole("heading", { level: 2, name: en.log.today })).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.click(next);
    expect(await chart.findByRole("heading", { level: 2, name: en.week.title })).toBeDefined();
    expect(
      chart.getByText("March 9 to March 15. 2 sessions, 6 minutes 30 seconds in all"),
    ).toBeDefined();
  });

  it("Delete is on the time's own screen; the log then offers an Undo that stays, and Undo puts it back", async () => {
    stubApi({ signedIn: true });
    logWritesFail();
    const entry = await addEntry(10, 300);
    renderAt("/log");
    // The list holds no Delete: each time opens its own screen (Dec 31 sheet review).
    const link = await screen.findByRole("link", { name: /5 minutes$/ });
    expect(screen.queryByRole("button", { name: /^Delete/ })).toBeNull();
    fireEvent.click(link);
    fireEvent.click(await screen.findByRole("button", { name: en.caregivers.entry.delete }));
    const undo = await screen.findByRole("button", { name: en.log.undo });
    expect(screen.getByRole("heading", { level: 1, name: en.log.title })).toBeDefined();
    await waitFor(() => {
      expect(document.activeElement).toBe(undo);
    });
    expect(screen.getByText(/^Deleted .*5 minutes\.$/).getAttribute("role")).toBe("status");
    expect(screen.queryByRole("link", { name: /5 minutes$/ })).toBeNull();
    // No time limit: it is still there much later.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(screen.getByRole("button", { name: en.log.undo })).toBeDefined();
    fireEvent.click(undo);
    const back = await screen.findByRole("link", { name: /5 minutes$/ });
    await waitFor(() => {
      expect(document.activeElement).toBe(back);
    });
    expect(screen.queryByRole("button", { name: en.log.undo })).toBeNull();
    expect((await startLogSync()).getState().entries.map((e) => e.id)).toEqual([entry.id]);
  });

  it("marks an entry the server refused for good as not saved", async () => {
    // The stub answers 404 to every log write, so the change is dropped and marked.
    stubApi({ signedIn: true });
    await addEntry(10, 300);
    renderAt("/log");
    expect(await screen.findByText(en.log.notSaved)).toBeDefined();
  });
});

describe("the log inside the Timer", () => {
  beforeEach(() => {
    planStore.markDone(TIMER_OPENS_AFTER);
  });

  it("with no times: says so under Your log, offers Add a time, and claims no save", async () => {
    stubApi({ signedIn: true });
    const { container } = renderAt("/start-tummy-time");
    await syncReady();
    const section = within(
      (await screen.findByRole("heading", { level: 2, name: en.startTummyTime.yourLog })).closest(
        "section",
      ) ?? document.body,
    );
    expect(section.getByText(en.startTummyTime.logEmpty)).toBeDefined();
    expect(section.getByRole("link", { name: en.log.add }).getAttribute("href")).toBe("/log/add");
    expect(section.queryByRole("link", { name: en.startTummyTime.seeEveryDay })).toBeNull();
    // Nothing was saved on this screen, so no bare "Saved".
    expect(screen.queryByText(en.log.sync.saved)).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("with times: the latest day, its sessions and minutes, its newest three, and See every day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 15, 12, 0));
    stubApi({ signedIn: true });
    await addEntry(2 * 24 * 60, 600);
    for (const [ago, length] of [
      [80, 120],
      [60, 180],
      [30, 90],
      [10, 300],
    ] as const) {
      await addEntry(ago, length);
    }
    const { container } = renderAt("/start-tummy-time");
    const heading = await screen.findByRole("heading", {
      level: 2,
      name: en.startTummyTime.yourLog,
    });
    const section = within(heading.closest("section") ?? document.body);
    expect(section.getByRole("heading", { level: 3, name: en.log.today })).toBeDefined();
    expect(section.getByText("4 sessions, 11 minutes 30 seconds in all")).toBeDefined();
    const items = section.getAllByRole("listitem");
    expect(
      items.map((li) => li.querySelector(".log-entry__text span:last-child")?.textContent),
    ).toEqual(["5 minutes", "1 minute 30 seconds", "3 minutes"]);
    // Older days, delete and the week chart are on the whole log, one tap away.
    expect(section.queryByRole("button")).toBeNull();
    // These writes were refused (the plain stub answers 404), so each shows a warning. Here it
    // points to the whole log, since this short log has no Delete to do what the long one says.
    await waitFor(() => {
      expect(section.getAllByText(en.log.notSavedShort)).toHaveLength(3);
    });
    expect(section.queryByText(en.log.notSaved)).toBeNull();
    expect(
      section.getByRole("link", { name: en.startTummyTime.seeEveryDay }).getAttribute("href"),
    ).toBe("/log");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("the sync line", () => {
  it('on the Timer, sits beside "Your log" and speaks only while a time waits here', async () => {
    planStore.markDone(TIMER_OPENS_AFTER);
    stubApi({ signedIn: true });
    logWritesFail();
    renderAt("/start-tummy-time");
    await syncReady();
    const head = (
      await screen.findByRole("heading", { level: 2, name: en.startTummyTime.yourLog })
    ).closest(".recent-log__head");
    if (!head) throw new Error("no head on Your log");
    await act(async () => {
      await addEntry(5, 120);
    });
    expect(await within(head as HTMLElement).findByText(en.log.sync.unreachable)).toBeDefined();
    // Not above the timer any more: the only sync line on the screen is this one.
    expect(document.querySelectorAll(".sync-status")).toHaveLength(1);
  });

  it('on the Log, says "Saved" only for a time that waited and then went through', async () => {
    stubApi({ signedIn: true });
    logWritesSucceed();
    const down = { now: false };
    const inner = globalThis.fetch;
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (down.now && url.startsWith("/api/logs/")) {
        return Promise.reject(new TypeError("Failed to fetch"));
      }
      return inner(input, init);
    });
    renderAt("/log");
    await syncReady();
    expect(screen.queryByText(en.log.sync.saved)).toBeNull();
    // Straight through: no "Saved" line (Add a time's own message says it).
    await act(async () => {
      await addEntry(5, 120);
    });
    expect(await screen.findByText("2 minutes")).toBeDefined();
    expect(screen.queryByText(en.log.sync.saved)).toBeNull();
    // Waits while writes fail, then goes: "Saved" tells the parent it got there.
    down.now = true;
    await act(async () => {
      await addEntry(3, 60);
    });
    expect(await screen.findByText(en.log.sync.unreachable)).toBeDefined();
    down.now = false;
    await act(async () => {
      window.dispatchEvent(new Event("online"));
      await Promise.resolve();
    });
    expect(await screen.findByText(en.log.sync.saved)).toBeDefined();
  });

  it('a change the server refuses for good never reads as "Saved"', async () => {
    // The plain stub answers 404 to a log write: refused for good, so the time is marked.
    stubApi({ signedIn: true });
    renderAt("/log");
    await syncReady();
    await act(async () => {
      await addEntry(5, 120);
    });
    expect(await screen.findByText(en.log.notSaved)).toBeDefined();
    expect(screen.queryByText(en.log.sync.saved)).toBeNull();
  });
});

describe("Add a time", () => {
  it("names the phone keyboard's Enter key on each field: Next, Next, then Done", async () => {
    stubApi({ signedIn: true });
    renderAt("/log/add");
    const minutes = await screen.findByLabelText(new RegExp(`^${en.addTime.minutesLabel}`), {
      selector: "input",
    });
    const day = screen.getByLabelText(new RegExp(`^${en.addTime.dayLabel}`), { selector: "input" });
    const time = screen.getByLabelText(new RegExp(`^${en.addTime.timeLabel}`), {
      selector: "input",
    });
    expect([day, time, minutes].map((f) => f.getAttribute("enterkeyhint"))).toEqual([
      "next",
      "next",
      "done",
    ]);
    time.focus();
    fireEvent.keyDown(time, { key: "Enter" });
    expect(document.activeElement).toBe(minutes);
  });

  it("shows errors in words, tied to the fields, and moves focus to the first one", async () => {
    stubApi({ signedIn: true });
    const { container } = renderAt("/log/add");
    await screen.findByRole("heading", { level: 1, name: en.addTime.title });
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: en.addTime.submit }));
    const time = screen.getByLabelText(en.addTime.timeLabel);
    await waitFor(() => {
      expect(document.activeElement).toBe(time);
    });
    expect(time.getAttribute("aria-invalid")).toBe("true");
    const described = (time.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ");
    expect(described).toContain(en.addTime.errors.timeMissing);
    expect(screen.getByRole("alert").textContent).toContain(en.addTime.errors.minutesMissing);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("saves a time and shows it in the log, with praise", async () => {
    stubApi({ signedIn: true });
    logWritesFail();
    renderAt("/log/add");
    await screen.findByRole("heading", { level: 1, name: en.addTime.title });
    const earlier = new Date(Date.now() - 60 * 60_000);
    fireEvent.change(screen.getByLabelText(en.addTime.dayLabel), {
      target: {
        value: `${String(earlier.getFullYear())}-${String(earlier.getMonth() + 1).padStart(2, "0")}-${String(earlier.getDate()).padStart(2, "0")}`,
      },
    });
    fireEvent.change(screen.getByLabelText(en.addTime.timeLabel), {
      target: {
        value: `${String(earlier.getHours()).padStart(2, "0")}:${String(earlier.getMinutes()).padStart(2, "0")}`,
      },
    });
    fireEvent.change(screen.getByLabelText(en.addTime.minutesLabel), { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: en.addTime.submit }));
    expect(await screen.findByRole("heading", { level: 1, name: en.log.title })).toBeDefined();
    expect(await screen.findByText(en.log.savedFlash)).toBeDefined();
    expect(await screen.findByText("7 minutes")).toBeDefined();
  });

  it("two submits back to back (a fast double Enter) save one time, not two", async () => {
    stubApi({ signedIn: true });
    logWritesFail();
    renderAt("/log/add");
    await screen.findByRole("heading", { level: 1, name: en.addTime.title });
    const earlier = new Date(Date.now() - 60 * 60_000);
    fireEvent.change(screen.getByLabelText(en.addTime.dayLabel), {
      target: {
        value: `${String(earlier.getFullYear())}-${String(earlier.getMonth() + 1).padStart(2, "0")}-${String(earlier.getDate()).padStart(2, "0")}`,
      },
    });
    fireEvent.change(screen.getByLabelText(en.addTime.timeLabel), {
      target: {
        value: `${String(earlier.getHours()).padStart(2, "0")}:${String(earlier.getMinutes()).padStart(2, "0")}`,
      },
    });
    fireEvent.change(screen.getByLabelText(en.addTime.minutesLabel), { target: { value: "7" } });
    // Submit events on the form itself, not clicks on the busy button: this is the path an
    // Enter key takes, which the button's own guard does not cover.
    const form = screen.getByRole("button", { name: en.addTime.submit }).closest("form");
    if (!form) throw new Error("no form");
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(await screen.findByRole("heading", { level: 1, name: en.log.title })).toBeDefined();
    expect((await startLogSync()).getState().entries.map((e) => e.durationSeconds)).toEqual([420]);
  });
});

describe("this phone's copy is deleted when it is no longer signed in (threat model #13)", () => {
  async function withData(): Promise<void> {
    await addEntry(10, 300);
    expect(await databaseNames()).toContain(LOCAL_DB_NAME);
  }

  it.each([
    ["Sign out on this phone", "/api/auth/sign-out", en.account.signedOut.thisPhone],
    ["Sign out on all phones", "/api/auth/sign-out-everywhere", en.account.signedOut.everywhere],
  ])("after %s", async (button, path, message) => {
    stubApi({
      signedIn: true,
      replies: { [`POST ${path}`]: [{ status: 200, body: { signedOut: true } }] },
    });
    await withData();
    renderAt("/account");
    fireEvent.click(await screen.findByRole("button", { name: button }));
    expect(await screen.findByText(message)).toBeDefined();
    await waitFor(async () => {
      expect(await databaseNames()).not.toContain(LOCAL_DB_NAME);
    });
  });

  it("after the account is deleted", async () => {
    stubApi({
      signedIn: true,
      replies: { "DELETE /api/me": [{ status: 200, body: { deleted: true } }] },
    });
    await withData();
    renderAt("/account");
    fireEvent.change(await screen.findByLabelText(en.account.manage.deletePinLabel), {
      target: { value: "482916" },
    });
    fireEvent.click(screen.getByRole("button", { name: en.account.manage.deleteSubmit }));
    expect(await screen.findByText(en.account.signedOut.deleted)).toBeDefined();
    await waitFor(async () => {
      expect(await databaseNames()).not.toContain(LOCAL_DB_NAME);
    });
  });

  it("when the server answers 401 to sync, unsent changes and all", async () => {
    const api = stubApi({ signedIn: true });
    renderAt("/log");
    await screen.findByText(en.log.emptyTitle);
    // The session ends on the server (for example, signed out everywhere from another phone).
    api.setSignedIn(false);
    logWritesFailWith401();
    await addEntry(10, 300);
    expect(await screen.findByText(en.account.signedOut.plain)).toBeDefined();
    await waitFor(async () => {
      expect(await databaseNames()).not.toContain(LOCAL_DB_NAME);
    });
  });

  it("not when a sync 401 came from a cookie just replaced: /api/me says signed in, so nothing goes", async () => {
    // Adding an owner ends the old token and sets a new cookie. A log write already on its way
    // with the old cookie gets 401, but the phone is still signed in.
    const api = stubApi({ signedIn: true });
    renderAt("/log");
    await screen.findByText(en.log.emptyTitle);
    const puts = logWritesFailWith401Once();
    const first = await startLogSync();
    await addEntry(10, 300);
    // The 401 was checked with /api/me, and the same unsent change was sent again and saved.
    await waitFor(() => {
      expect(puts).toHaveLength(2);
    });
    expect(puts[1]).toEqual(puts[0]);
    expect(api.calls.filter((c) => c.url === "/api/me").length).toBeGreaterThanOrEqual(2);
    const again = await startLogSync();
    expect(again).not.toBe(first);
    await waitFor(() => {
      expect(again.getState().pending).toBe(0);
    });
    expect(again.getState().entries).toHaveLength(1);
    // The log screen follows the new sync engine: the entry shows as sent, not as still waiting
    // on this phone (which is what the stopped engine last said). Nobody was signed out.
    expect(await screen.findByText("5 minutes")).toBeDefined();
    await waitFor(() => {
      expect(screen.queryByText(en.log.sync.local)).toBeNull();
    });
    expect(screen.getByText(en.log.sync.saved)).toBeDefined();
    expect(screen.queryByText(en.account.signedOut.plain)).toBeNull();
    expect(await databaseNames()).toContain(LOCAL_DB_NAME);
  });

  it("not while /api/me cannot answer after a sync 401: the unsent change waits", async () => {
    const api = stubApi({ signedIn: true });
    renderAt("/log");
    await screen.findByText(en.log.emptyTitle);
    logWritesFailWith401();
    meFailsWithNoNetwork();
    await addEntry(10, 300);
    await waitFor(() => {
      expect(api.calls.filter((c) => c.url === "/api/me").length).toBeGreaterThanOrEqual(1);
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText(en.account.signedOut.plain)).toBeNull();
    expect(await databaseNames()).toContain(LOCAL_DB_NAME);
  });

  it("asks /api/me again on a timer while it cannot tell: a 401 then deletes, with no online or focus event", async () => {
    // A phone left open and online: no "online" or "back in front" event will come.
    const api = stubApi({ signedIn: true });
    renderAt("/log");
    await screen.findByText(en.log.emptyTitle);
    logWritesFailWith401();
    let me: MeMode = "no-network";
    meAnswersBy(() => me);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await addEntry(10, 300);
    await settleUntil(() => meCalls(api) === 2); // on opening, then after the 401
    expect(screen.queryByText(en.account.signedOut.plain)).toBeNull();
    expect(await databaseNames()).toContain(LOCAL_DB_NAME);

    // Still no answer at the first timed ask: still nothing deleted.
    await advance(9_000);
    expect(meCalls(api)).toBe(3);
    expect(await databaseNames()).toContain(LOCAL_DB_NAME);

    // The session really ended, and the server can be reached again. Only the timer asks.
    api.setSignedIn(false);
    me = "server";
    await advance(17_000);
    expect(meCalls(api)).toBe(4);
    expect(screen.getByText(en.account.signedOut.plain)).toBeDefined();
    await settleUntil(async () => !(await databaseNames()).includes(LOCAL_DB_NAME));
    expect(await databaseNames()).not.toContain(LOCAL_DB_NAME);

    // Signed out: the timer has stopped.
    await advance(10 * 60_000);
    expect(meCalls(api)).toBe(4);
  });

  it("counts an /api/me that never answers as 'could not tell', and asks again on the timer", async () => {
    const api = stubApi({ signedIn: true });
    renderAt("/log");
    await screen.findByText(en.log.emptyTitle);
    logWritesFailWith401();
    let me: MeMode = "no-answer";
    meAnswersBy(() => me);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await addEntry(10, 300);
    await settleUntil(() => meCalls(api) === 2);
    // Without a limit on the wait, this one ask would hold back every later one for good.
    api.setSignedIn(false);
    me = "server";
    await advance(20_000); // the ask is cut off: could not tell, nothing deleted
    expect(meCalls(api)).toBe(2);
    expect(await databaseNames()).toContain(LOCAL_DB_NAME);
    await advance(9_000); // the timed ask gets the 401
    expect(meCalls(api)).toBe(3);
    expect(screen.getByText(en.account.signedOut.plain)).toBeDefined();
  });

  it("stops the timed asks when the app closes", async () => {
    const api = stubApi({ signedIn: true });
    const { unmount } = renderAt("/log");
    await screen.findByText(en.log.emptyTitle);
    logWritesFailWith401();
    meAnswersBy(() => "no-network");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await addEntry(10, 300);
    await settleUntil(() => meCalls(api) === 2);
    unmount();
    await advance(10 * 60_000);
    expect(meCalls(api)).toBe(2);
  });

  it("repeated 401s from sync while /api/me keeps saying signed in wait longer each time, never a tight loop", async () => {
    // The server disagreeing with itself: every log request says 401, /api/me says 200.
    const api = stubApi({ signedIn: true });
    renderAt("/log");
    await screen.findByText(en.log.emptyTitle);
    const before = meCalls(api);
    allLogRequestsFailWith401();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await addEntry(10, 300);
    await settleUntil(() => meCalls(api) > before);
    // One minute of fake time, a second at a time. The first unconfirmed 401 starts sync again
    // at once (a cookie that was only replaced); the next waits about 8 s (6 s at the
    // shortest), then about 16 s, then about 32 s. So at most 5 asks in the minute, where
    // without the waits there would be hundreds.
    for (let second = 0; second < 60; second += 1) await advance(1000);
    const asks = meCalls(api) - before;
    expect(asks).toBeGreaterThanOrEqual(3); // it keeps trying, slowly
    expect(asks).toBeLessThanOrEqual(5);
    // Each new sync engine sent one request, got its 401 and stopped (the first pull came
    // before any of this).
    const logRequests = api.calls.filter((c) => c.url.startsWith("/api/logs")).length;
    expect(logRequests - 1).toBeLessThanOrEqual(asks);
    // Nobody was signed out and nothing was deleted: /api/me said signed in every time.
    expect(screen.queryByText(en.account.signedOut.plain)).toBeNull();
    expect(await databaseNames()).toContain(LOCAL_DB_NAME);
  });

  it("when the app opens and the server says this phone is signed out", async () => {
    stubApi({ signedIn: true });
    await withData();
    cleanup();
    stubApi({ signedIn: false });
    renderAt("/");
    await waitFor(async () => {
      expect(await databaseNames()).not.toContain(LOCAL_DB_NAME);
    });
  });

  // The screen-on lock follows the timer (KeepScreenOnWhileTiming), so signing out, which stops
  // the timer, lets the screen sleep again even though the timer screen was never open.
  it("signing out with a timer running stops it and lets the screen sleep", async () => {
    stubApi({
      signedIn: true,
      replies: { "POST /api/auth/sign-out": [{ status: 200, body: { signedOut: true } }] },
    });
    const release = vi.fn(() => Promise.resolve());
    const request = vi.fn(() => Promise.resolve({ released: false, release }));
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
    try {
      timer.start(Date.now());
      renderAt("/account");
      await waitFor(() => {
        expect(request).toHaveBeenCalledWith("screen");
      });
      await act(async () => {
        await Promise.resolve();
      });
      fireEvent.click(await screen.findByRole("button", { name: en.account.manage.signOut }));
      expect(await screen.findByText(en.account.signedOut.thisPhone)).toBeDefined();
      expect(timer.isRunning()).toBe(false);
      expect(release).toHaveBeenCalledOnce();
    } finally {
      Reflect.deleteProperty(navigator, "wakeLock");
    }
  });

  it("before signing out with unsent times, it says so and lets the person stay", async () => {
    stubApi({
      signedIn: true,
      replies: { "POST /api/auth/sign-out": [{ status: 200, body: { signedOut: true } }] },
    });
    logWritesFail();
    await addEntry(10, 300);
    renderAt("/account");
    fireEvent.click(await screen.findByRole("button", { name: en.account.manage.signOut }));
    const warning = await screen.findByRole("alert");
    expect(warning.textContent).toContain(en.account.manage.unsentOne);
    expect(warning.textContent).toContain(en.account.manage.unsentLossOne);
    // Stay: still signed in, nothing deleted.
    fireEvent.click(screen.getByRole("button", { name: en.account.manage.stay }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(await databaseNames()).toContain(LOCAL_DB_NAME);
    // Sign out anyway: signed out and the copy is gone.
    fireEvent.click(screen.getByRole("button", { name: en.account.manage.signOut }));
    fireEvent.click(await screen.findByRole("button", { name: en.account.manage.signOutAnyway }));
    expect(await screen.findByText(en.account.signedOut.thisPhone)).toBeDefined();
    await waitFor(async () => {
      expect(await databaseNames()).not.toContain(LOCAL_DB_NAME);
    });
  });
});

/** Log writes answer 401, as the real API does once the session has ended. */
function logWritesFailWith401(): void {
  const inner = globalThis.fetch;
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith("/api/logs/")) {
      return Promise.resolve(
        Response.json(
          { error: { code: "unauthorized", message: "Please sign in." } },
          { status: 401 },
        ),
      );
    }
    return inner(input, init);
  });
}

/**
 * The first log write answers 401 (its cookie was just replaced); later ones succeed, as the real
 * API does with the new cookie. Answers the bodies of the writes, in order.
 */
function logWritesFailWith401Once(): unknown[] {
  const inner = globalThis.fetch;
  const bodies: unknown[] = [];
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith("/api/logs/") && init.method === "PUT") {
      const body = JSON.parse(typeof init.body === "string" ? init.body : "{}") as {
        startedAt: string;
        durationSeconds: number;
      };
      bodies.push(body);
      if (bodies.length === 1) {
        return Promise.resolve(
          Response.json(
            { error: { code: "unauthorized", message: "Please sign in." } },
            { status: 401 },
          ),
        );
      }
      const id = url.slice("/api/logs/".length);
      // The server sets who logged it (ADR 0015); this phone has picked no one.
      return Promise.resolve(
        Response.json({ id, ...body, rev: 1, deletedAt: null, caregiverId: null }),
      );
    }
    return inner(input, init);
  });
  return bodies;
}

/** Every GET /api/me from now on fails as if there were no network. */
function meFailsWithNoNetwork(): void {
  const inner = globalThis.fetch;
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url === "/api/me") {
      // Recorded by the stub underneath, then failed.
      void inner(input, init);
      return Promise.reject(new TypeError("Failed to fetch"));
    }
    return inner(input, init);
  });
}

type MeMode = "no-network" | "no-answer" | "server";

/**
 * GET /api/me answers as `mode()` says at the time of each ask: no network, no answer at all
 * (until the request is cut off), or the stub's own answer. Every ask is recorded.
 */
function meAnswersBy(mode: () => MeMode): void {
  const inner = globalThis.fetch;
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const how = url === "/api/me" ? mode() : "server";
    if (how === "no-network") {
      void inner(input, init);
      return Promise.reject(new TypeError("Failed to fetch"));
    }
    if (how === "no-answer") {
      void inner(input, init);
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted.", "AbortError"));
        });
      });
    }
    return inner(input, init);
  });
}

/** Every log request, writes and pulls, answers 401. */
function allLogRequestsFailWith401(): void {
  const inner = globalThis.fetch;
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith("/api/logs")) {
      void inner(input, init); // recorded
      return Promise.resolve(
        Response.json(
          { error: { code: "unauthorized", message: "Please sign in." } },
          { status: 401 },
        ),
      );
    }
    return inner(input, init);
  });
}

function meCalls(api: { calls: { url: string }[] }): number {
  return api.calls.filter((c) => c.url === "/api/me").length;
}

/**
 * Lets the in-memory IndexedDB, fetches and React finish what they started. They run on
 * setImmediate, which the fake timers in these tests leave alone.
 */
async function settle(rounds = 40): Promise<void> {
  await act(async () => {
    for (let i = 0; i < rounds; i += 1) {
      await new Promise((resolve) => setImmediate(resolve));
    }
  });
}

async function settleUntil(check: () => boolean | Promise<boolean>): Promise<void> {
  for (let i = 0; i < 50; i += 1) {
    if (await check()) return;
    await settle(10);
  }
  throw new Error("settleUntil: the condition never became true");
}

/** Moves fake time on, then lets whatever that started finish. */
async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
  await settle();
}
