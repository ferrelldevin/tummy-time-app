import { act, cleanup, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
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
afterEach(() => {
  cleanup();
  timer.stop(Date.now());
  planStore.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("which lesson opens the timer", () => {
  it("is lesson 1a, What Is Tummy Time?, and the words name it by its real title", () => {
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
    expect(en.timerLock.tile).toContain(code);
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
    await main.findByRole("link", { name: /baby crying\? try this/i });

    // Nothing on Home goes to the timer: not the tile, not Today's play button. (The Timer tab in
    // the bar still does, and shows the locked state: see the Timer route below.)
    expect(screen.getByRole("main").querySelector('a[href="/start-tummy-time"]')).toBeNull();
    expect(main.queryByRole("link", { name: en.home.startTummyTime })).toBeNull();

    // The tile says the timer opens after the lesson, and goes to the lesson.
    const tile = main.getByRole("link", { name: new RegExp(`^${en.timerLock.tile}`) });
    expect(tile.getAttribute("href")).toBe(LESSON_HREF);
    expect(tile.textContent).toContain(en.timerLock.tile);

    // The crying coach and When to call are never locked.
    expect(main.getByRole("link", { name: /baby crying\? try this/i }).getAttribute("href")).toBe(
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

describe("after lesson 1a is done", () => {
  it("Home shows Start tummy time again, going to the timer", async () => {
    planStore.markDone(TIMER_OPENS_AFTER);
    stubApi({ signedIn: true });
    renderAt("/");
    const main = within(await screen.findByRole("main"));
    const starts = await main.findAllByRole("link", { name: en.home.startTummyTime });
    // The tile and Today's play button.
    expect(starts).toHaveLength(2);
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
