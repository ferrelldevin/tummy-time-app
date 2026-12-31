import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { syncReady } from "../test/sync-ready";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { startLogSync, wipeLocalData } from "../log/local-data";
import { timer } from "../log/timer";
import { planStore } from "../plan/store";
import { TIMER_OPENS_AFTER, timerIsOpen } from "../plan/timer-lock";
import { en } from "../strings/en";
import { stubApi } from "../test/api-stub";
import { axeViolations } from "../test/axe";

/**
 * The timer opens after the first lesson, "What Is Tummy Time?" (ADR 0024). Before that, every
 * way into the timer shows a calm locked state with one link to that lesson. The crying coach and
 * "When to call" never wait for a lesson.
 */

const LESSON_HREF = `/lessons/${TIMER_OPENS_AFTER}`;

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  planStore.clear();
});
afterEach(async () => {
  cleanup();
  timer.stop(Date.now());
  await wipeLocalData();
  planStore.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("which lesson opens the timer", () => {
  it("is lesson 1a, What Is Tummy Time?, the first lesson, and the words name it by its title", () => {
    const file = readFileSync(
      join(import.meta.dirname, `../../../../content/lessons/${TIMER_OPENS_AFTER}.md`),
      "utf8",
    );
    const title = /^title: (.+)$/m.exec(file)?.[1];
    const code = /^code: (.+)$/m.exec(file)?.[1];
    expect(code).toBe("1a");
    expect(title).toBe("What Is Tummy Time?");
    expect(en.timerLock.body).toContain(title);
    expect(en.timerLock.tileHint).toContain(title);
    // The lock card and the crying coach name the way to the lesson the same way.
    expect(en.timerLock.go).toBe(en.babyCrying.firstLesson);
    expect(/^order: (.+)$/m.exec(file)?.[1]).toBe("1");
    expect(en.timerLock.tile).toContain("first lesson");
  });

  it("is open only once that lesson is done", () => {
    expect(timerIsOpen([])).toBe(false);
    expect(timerIsOpen(["some-other-lesson"])).toBe(false);
    expect(timerIsOpen([TIMER_OPENS_AFTER])).toBe(true);
  });
});

describe("before lesson 1a is done", () => {
  it("Home offers the lesson in the timer's place, and Baby crying and When to call stay", async () => {
    stubApi({ signedIn: true });
    const { container } = renderAt("/");
    const main = within(await screen.findByRole("main"));
    // jsdom joins the tile's words and its hidden "Try this." with no space; a browser keeps it.
    await main.findByRole("link", { name: /baby crying\?\s*try this/i });

    // Nothing on Home goes to the timer: not the tile. (The Timer tab in
    // the bar still does, and shows the locked state: see the Timer route below.)
    expect(screen.getByRole("main").querySelector('a[href="/start-tummy-time"]')).toBeNull();
    expect(main.queryByRole("link", { name: en.home.startTummyTime })).toBeNull();

    // The tile says the timer opens after the lesson, and goes to the lesson.
    const tile = main.getByRole("link", { name: new RegExp(`^${en.timerLock.tile}`) });
    expect(tile.getAttribute("href")).toBe(LESSON_HREF);
    expect(tile.textContent).toContain(en.timerLock.tile);

    // The crying coach and When to call are never locked.
    expect(main.getByRole("link", { name: /baby crying\?\s*try this/i }).getAttribute("href")).toBe(
      "/baby-crying",
    );
    expect(
      main.getByRole("link", { name: new RegExp(en.whenToCall.title) }).getAttribute("href"),
    ).toBe("/when-to-call");
    expect(await axeViolations(container)).toEqual([]);
  });

  it.each([
    ["signed in", true],
    ["signed out", false],
  ])(
    "the Timer route shows the locked state, %s, with one link to the lesson",
    async (_, signedIn) => {
      stubApi({ signedIn });
      const { container } = renderAt("/start-tummy-time");
      await screen.findByRole("heading", { level: 1, name: en.startTummyTime.title });
      screen.getByRole("heading", { level: 2, name: en.timerLock.heading });
      screen.getByText(en.timerLock.body);
      const go = screen.getByRole("link", { name: en.timerLock.go });
      expect(go.getAttribute("href")).toBe(LESSON_HREF);
      // No timer: no Start button and no clock.
      expect(screen.queryByRole("button", { name: en.startTummyTime.start })).toBeNull();
      expect(screen.queryByRole("timer")).toBeNull();
      // The Timer tab is still there, and still says Timer.
      const bar = screen.getByRole("navigation", { name: en.nav.label });
      expect(within(bar).getByRole("link", { name: en.nav.timer }).getAttribute("href")).toBe(
        "/start-tummy-time",
      );
      expect(await axeViolations(container)).toEqual([]);
    },
  );

  it("the crying coach still opens", async () => {
    stubApi({ signedIn: true });
    renderAt("/baby-crying");
    await screen.findByRole("heading", { level: 1, name: en.babyCrying.title });
    expect(screen.queryByText(en.timerLock.body)).toBeNull();
  });

  it("When to call still opens", async () => {
    stubApi({ signedIn: true });
    renderAt("/when-to-call");
    await screen.findByRole("heading", { level: 1, name: en.whenToCall.title });
    expect(screen.queryByText(en.timerLock.body)).toBeNull();
  });
});

describe("the locked timer walks the family all the way to the timer", () => {
  it("Timer tab, then lesson 1a, then its last screen's Start tummy time, then the open timer", async () => {
    stubApi({ signedIn: false });

    // 1. The Timer tab before the lesson: the locked screen, with its one link to lesson 1a.
    const first = renderAt("/start-tummy-time");
    await screen.findByRole("heading", { level: 2, name: en.timerLock.heading });
    fireEvent.click(screen.getByRole("link", { name: en.timerLock.go }));
    // The link opens lesson 1a itself.
    await screen.findByRole("heading", { level: 1, name: "What Is Tummy Time?" });
    first.unmount();

    // 2. The lesson's last screen. Before Finish there is no way to the timer yet.
    const { container } = renderAt(`${LESSON_HREF}?step=finish`);
    await screen.findByRole("heading", { level: 2, name: en.guided.finishTitle });
    expect(screen.queryByRole("link", { name: en.home.startTummyTime })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: en.guided.finish }));

    // 3. Once it is done, Start tummy time is the main button, ahead of the next lesson.
    const start = await screen.findByRole("link", { name: en.home.startTummyTime });
    expect(start.getAttribute("href")).toBe("/start-tummy-time");
    expect(start.className).toContain("btn--primary");
    const next = screen.getByRole("link", { name: new RegExp(`^${en.lessons.next}:`) });
    expect(next.className).toContain("btn--secondary");
    expect(start.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);

    // 4. It opens the timer, no longer locked.
    fireEvent.click(start);
    await screen.findByRole("button", { name: en.startTummyTime.start });
    expect(screen.queryByText(en.timerLock.body)).toBeNull();
  });

  it("other lessons keep the next lesson as their main button and add no timer button", async () => {
    stubApi({ signedIn: false });
    renderAt("/lessons/why-tummy-time?step=finish");
    await screen.findByRole("heading", { level: 2, name: en.guided.finishTitle });
    fireEvent.click(screen.getByRole("button", { name: en.guided.finish }));
    await screen.findByText(en.lessons.markedDone);
    expect(screen.queryByRole("link", { name: en.home.startTummyTime })).toBeNull();
  });
});

describe("How to log, in the short start for a new helper", () => {
  it("before lesson 1a, its first step is that lesson, ahead of Start tummy time", async () => {
    stubApi({ signedIn: true });
    const { container } = renderAt("/new-caregiver/how-to-log");
    await screen.findByRole("heading", { level: 1, name: en.caregivers.howToLog.title });
    const steps = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(steps[0]).toBe(en.caregivers.howToLog.firstLesson);
    expect(steps[1]).toBe(en.caregivers.howToLog.steps[0]);
    // The same lesson title as the locked timer names.
    expect(en.caregivers.howToLog.firstLesson).toContain("What Is Tummy Time?");
    expect(en.timerLock.body).toContain("What Is Tummy Time?");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("after lesson 1a, the steps start with Start tummy time, as before", async () => {
    planStore.markDone(TIMER_OPENS_AFTER);
    stubApi({ signedIn: true });
    renderAt("/new-caregiver/how-to-log");
    await screen.findByRole("heading", { level: 1, name: en.caregivers.howToLog.title });
    expect(screen.queryByText(en.caregivers.howToLog.firstLesson)).toBeNull();
    const steps = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(steps[0]).toBe(en.caregivers.howToLog.steps[0]);
  });
});

describe("after lesson 1a is done", () => {
  it("Home shows Start tummy time again, going to the timer", async () => {
    planStore.markDone(TIMER_OPENS_AFTER);
    stubApi({ signedIn: true });
    renderAt("/");
    const main = within(await screen.findByRole("main"));
    const starts = await main.findAllByRole("link", { name: en.home.startTummyTime });
    // The tile alone: Today's round play button is gone (Devin, Dec 30), so one link, one place.
    expect(starts).toHaveLength(1);
    for (const a of starts) expect(a.getAttribute("href")).toBe("/start-tummy-time");
    expect(main.queryByRole("link", { name: new RegExp(`^${en.timerLock.tile}`) })).toBeNull();
  });

  it.each([
    ["signed in", true],
    ["signed out", false],
  ])("the Timer route shows the timer, %s", async (_, signedIn) => {
    planStore.markDone(TIMER_OPENS_AFTER);
    stubApi({ signedIn });
    renderAt("/start-tummy-time");
    await screen.findByRole("button", { name: en.startTummyTime.start });
    expect(screen.queryByText(en.timerLock.body)).toBeNull();
  });

  it("opens the moment the lesson is marked done, with no reload", async () => {
    stubApi({ signedIn: true });
    renderAt("/start-tummy-time");
    await screen.findByText(en.timerLock.body);
    act(() => {
      planStore.markDone(TIMER_OPENS_AFTER);
    });
    await screen.findByRole("button", { name: en.startTummyTime.start });
  });
});

it("a timer that is already running is never hidden", async () => {
  stubApi({ signedIn: true });
  timer.start(Date.now());
  renderAt("/start-tummy-time");
  await screen.findByRole("timer");
  expect(screen.queryByText(en.timerLock.body)).toBeNull();
});

/** Walks the crying coach to its happy end ("Nice work"), with fake timers for the breaths. */
async function reachTheCoachsEnd() {
  vi.useFakeTimers();
  fireEvent.click(screen.getByRole("button", { name: en.babyCrying.breatheStart }));
  for (let i = 0; i < 7; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
  }
  fireEvent.click(screen.getByRole("button", { name: en.babyCrying.breatheDone }));
  fireEvent.click(screen.getByRole("button", { name: en.babyCrying.ideas[0] }));
  fireEvent.click(screen.getByRole("button", { name: en.babyCrying.better }));
  vi.useRealTimers();
}

describe("the crying coach's last link", () => {
  it("before lesson 1a, offers that lesson, not a closed timer", async () => {
    stubApi({ signedIn: true });
    renderAt("/baby-crying");
    await reachTheCoachsEnd();
    expect(screen.queryByRole("link", { name: en.babyCrying.startTimer })).toBeNull();
    expect(screen.getByRole("link", { name: en.babyCrying.firstLesson }).getAttribute("href")).toBe(
      LESSON_HREF,
    );
  });

  it("after lesson 1a, offers the timer", async () => {
    planStore.markDone(TIMER_OPENS_AFTER);
    stubApi({ signedIn: true });
    renderAt("/baby-crying");
    await reachTheCoachsEnd();
    expect(screen.getByRole("link", { name: en.babyCrying.startTimer }).getAttribute("href")).toBe(
      "/start-tummy-time",
    );
    expect(screen.queryByRole("link", { name: en.babyCrying.firstLesson })).toBeNull();
  });
});

/**
 * Lesson progress cleared while a timer runs ("Start over on this phone", or a sign-out in another
 * tab): the timer screen stays until the person leaves it, so the result of Stop is seen and focus
 * stays on the button.
 */
describe("progress cleared while the timer runs", () => {
  it("signed out: Stop still shows the time, and focus stays on the button", async () => {
    planStore.markDone(TIMER_OPENS_AFTER);
    stubApi({ signedIn: false });
    const now = vi.spyOn(Date, "now");
    now.mockReturnValue(1_800_000_000_000);
    renderAt("/start-tummy-time");
    const start = await screen.findByRole("button", { name: en.startTummyTime.start });
    start.focus();
    fireEvent.click(start);
    act(() => {
      planStore.clear();
    });
    now.mockReturnValue(1_800_000_000_000 + 5 * 60_000 + 400);
    const stop = screen.getByRole("button", { name: en.startTummyTime.stopSignedOut });
    expect(stop).toBe(start);
    fireEvent.click(stop);
    now.mockRestore();
    expect(
      await screen.findByText(
        "That was 5 minutes of tummy time. Every minute counts. It was not saved.",
      ),
    ).toBeDefined();
    expect(screen.queryByText(en.timerLock.body)).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: en.startTummyTime.start }),
    );
  });

  it("signed in: a save that fails still says the time, and offers Add a time", async () => {
    planStore.markDone(TIMER_OPENS_AFTER);
    stubApi({ signedIn: true });
    renderAt("/start-tummy-time");
    await syncReady();
    const sync = await startLogSync();
    const add = vi.spyOn(sync, "add").mockRejectedValueOnce(new Error("made-up failure"));
    const now = vi.spyOn(Date, "now");
    now.mockReturnValue(1_800_000_000_000);
    const start = screen.getByRole("button", { name: en.startTummyTime.start });
    start.focus();
    fireEvent.click(start);
    act(() => {
      planStore.clear();
    });
    now.mockReturnValue(1_800_000_000_000 + 5 * 60_000 + 400);
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.stop }));
    expect(
      await screen.findByText("We could not save that time (5 minutes). You can add it yourself."),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: en.startTummyTime.addInstead }).getAttribute("href"),
    ).toBe("/log/add");
    expect(screen.queryByText(en.timerLock.body)).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: en.startTummyTime.start }),
    );
    now.mockRestore();
    add.mockRestore();
  });

  it("leaving the screen and coming back shows the lock again", async () => {
    planStore.markDone(TIMER_OPENS_AFTER);
    stubApi({ signedIn: false });
    renderAt("/start-tummy-time");
    await screen.findByRole("button", { name: en.startTummyTime.start });
    act(() => {
      planStore.clear();
    });
    // Still open in this visit to the screen.
    screen.getByRole("button", { name: en.startTummyTime.start });
    const bar = screen.getByRole("navigation", { name: en.nav.label });
    fireEvent.click(within(bar).getByRole("link", { name: en.nav.home }));
    await screen.findByRole("heading", { level: 1, name: en.home.title });
    fireEvent.click(within(bar).getByRole("link", { name: en.nav.timer }));
    await screen.findByText(en.timerLock.body);
  });
});
