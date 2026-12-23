import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { timer } from "../log/timer";
import { planStore } from "../plan/store";
import { TIMER_OPENS_AFTER } from "../plan/timer-lock";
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

beforeEach(() => {
  localStorage.clear();
  planStore.clear();
  stubApi({ signedIn: false });
});

afterEach(() => {
  cleanup();
  timer.stop(Date.now());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function answerAll() {
  renderAt("/getting-started");
  await screen.findByRole("heading", { level: 1, name: en.start.title });
  fireEvent.click(screen.getByLabelText(en.start.age.choices["2-4m"]));
  fireEvent.click(screen.getByRole("button", { name: en.start.next }));
  fireEvent.click(screen.getByLabelText(en.start.born.choices["28-33"]));
  fireEvent.click(screen.getByRole("button", { name: en.start.next }));
  fireEvent.click(screen.getByLabelText(en.start.topics.choices.equipment));
  fireEvent.click(screen.getByRole("button", { name: en.start.next }));
  fireEvent.click(screen.getByLabelText(en.start.going.choices.crying));
  fireEvent.click(screen.getByRole("button", { name: en.start.finish }));
}

describe("Getting started", () => {
  it("asks for an answer before going on, and says so", async () => {
    renderAt("/getting-started");
    await screen.findByRole("heading", { level: 1, name: en.start.title });
    fireEvent.click(screen.getByRole("button", { name: en.start.next }));
    expect(screen.getByRole("alert").textContent).toBe(en.start.pickOne);
    expect(screen.getByText(en.start.age.question)).toBeDefined();
  });

  it("moves focus to the first choice after Next with no answer, every time", async () => {
    renderAt("/getting-started");
    await screen.findByRole("heading", { level: 1, name: en.start.title });
    const first = screen.getByLabelText(en.start.age.choices["0-1m"]);
    const next = screen.getByRole("button", { name: en.start.next });
    fireEvent.click(next);
    expect(document.activeElement).toBe(first);
    // Every choice names the error itself (phone screen readers can skip a fieldset's
    // description), so a second miss, when the alert does not repeat, still says it.
    for (const choice of first.closest("fieldset")?.querySelectorAll("input") ?? []) {
      expect(choice.getAttribute("aria-describedby")).toBe("choice-missing");
    }
    next.focus();
    fireEvent.click(next);
    expect(document.activeElement).toBe(first);
    // Focus moves to a choice, it does not pick one.
    expect((first as HTMLInputElement).checked).toBe(false);
  });

  it("saves only ranges and topics, then shows the plan with the matching lessons", async () => {
    await answerAll();
    expect(await screen.findByRole("heading", { level: 1, name: en.plan.title })).toBeDefined();
    expect(planStore.get().profile).toEqual({
      age: "2-4m",
      born: "28-33",
      topics: ["equipment"],
      going: "crying",
    });
    // The path starts with the safety lesson; the crying lesson is in the plan but locked until
    // the lessons before it are done (ADR 0013); the medical needs lesson is in; corrected age is
    // shown.
    const titles = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(titles[0]).toContain("What Is Tummy Time?");
    expect(titles.find((t) => t.includes("When Your Baby Cries or Resists Tummy Time"))).toContain(
      "Opens after",
    );
    expect(screen.getByRole("link", { name: en.plan.startFirst }).getAttribute("href")).toBe(
      "/lessons/what-counts-as-tummy-time",
    );
    expect(titles.some((t) => t.includes("Medical or Motor Considerations"))).toBe(true);
    expect(screen.getByText("About 0 to 2 months")).toBeDefined();
  });

  it("has no axe violations on a question or on the plan", async () => {
    const first = renderAt("/getting-started");
    await screen.findByRole("heading", { level: 1, name: en.start.title });
    expect(await axeViolations(first.container)).toEqual([]);
    cleanup();
    await answerAll();
    await screen.findByRole("heading", { level: 1, name: en.plan.title });
    expect(await axeViolations(document.body)).toEqual([]);
  });
});

describe("a lesson", () => {
  it("shows the video slot, a care-team gap, a quick check with feedback, and Mark as done", async () => {
    renderAt("/lessons/first-tries");
    await screen.findByRole("heading", { level: 1, name: "Short and Often" });
    expect(screen.getByRole("heading", { name: en.lessons.videoSoon })).toBeDefined();
    expect(screen.getAllByText(`${en.lessons.careTeamNote}:`).length).toBe(1);
    fireEvent.click(screen.getByLabelText("One long try, even if your baby cries"));
    expect(screen.getByText(en.lessons.checkNotQuite)).toBeDefined();
    fireEvent.click(screen.getByLabelText("Short tries, stopping before your baby gets upset"));
    expect(screen.getByText(en.lessons.checkRight)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: en.lessons.markDone }));
    expect(screen.getByText(en.lessons.markedDone)).toBeDefined();
    expect(planStore.get().done).toEqual(["first-tries"]);
  });

  it("has no axe violations", async () => {
    const { container } = renderAt("/lessons/why-tummy-time");
    await screen.findByRole("heading", { level: 1, name: "Why Tummy Time Matters" });
    expect(await axeViolations(container)).toEqual([]);
  });
});

/** Walks the coach to its "Better" end: three breaths, one idea, "Better". Needs fake timers. */
async function reachBetter() {
  fireEvent.click(screen.getByRole("button", { name: en.babyCrying.breatheStart }));
  for (let i = 0; i < 7; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
  }
  fireEvent.click(screen.getByRole("button", { name: en.babyCrying.breatheDone }));
  fireEvent.click(screen.getByRole("button", { name: en.babyCrying.ideas[0] }));
  fireEvent.click(screen.getByRole("button", { name: en.babyCrying.better }));
}

describe("Baby crying? coach", () => {
  it("goes breathe, one idea, then says it is OK to stop", async () => {
    vi.useFakeTimers();
    renderAt("/baby-crying");
    expect(
      screen.getByRole("heading", { level: 2, name: en.babyCrying.breatheTitle }),
    ).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: en.babyCrying.breatheStart }));
    for (let i = 0; i < 7; i += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4000);
      });
    }
    fireEvent.click(screen.getByRole("button", { name: en.babyCrying.breatheDone }));
    fireEvent.click(screen.getByRole("button", { name: en.babyCrying.ideas[1] }));
    fireEvent.click(screen.getByRole("button", { name: en.babyCrying.stillCrying }));
    expect(screen.getByRole("heading", { level: 2, name: en.babyCrying.stopTitle })).toBeDefined();
    expect(screen.getByRole("link", { name: en.babyCrying.callLink })).toBeDefined();
  });

  it("with no timer running, ends on 'Start the timer' and offers no way back to one", async () => {
    // With the timer open, after the first lesson (ADR 0024). Before it, the coach's end offers
    // that lesson instead: pages/timer-lock.test.tsx.
    planStore.markDone(TIMER_OPENS_AFTER);
    vi.useFakeTimers();
    renderAt("/baby-crying");
    expect(screen.queryByRole("link", { name: en.babyCrying.backToTimer })).toBeNull();
    await reachBetter();
    expect(screen.getByRole("link", { name: en.babyCrying.startTimer }).getAttribute("href")).toBe(
      "/start-tummy-time",
    );
  });

  it("with a timer running, offers the way back to it, and the end says so too", async () => {
    timer.start(Date.now());
    const { container } = renderAt("/baby-crying");
    expect(screen.getByRole("link", { name: en.babyCrying.backToTimer }).getAttribute("href")).toBe(
      "/start-tummy-time",
    );
    // axe waits on real timers, so it runs before the breaths are sped up.
    expect(await axeViolations(container)).toEqual([]);
    vi.useFakeTimers();
    await reachBetter();
    expect(screen.queryByRole("link", { name: en.babyCrying.startTimer })).toBeNull();
    // One way back on the end step: its own link takes the place of the standing one.
    expect(screen.getAllByRole("link", { name: en.babyCrying.backToTimer })).toHaveLength(1);
  });

  it("with a timer running, 'It is OK to stop' still offers the way back to stop it", async () => {
    timer.start(Date.now());
    vi.useFakeTimers();
    renderAt("/baby-crying");
    fireEvent.click(screen.getByRole("button", { name: en.babyCrying.breatheStart }));
    for (let i = 0; i < 7; i += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4000);
      });
    }
    fireEvent.click(screen.getByRole("button", { name: en.babyCrying.breatheDone }));
    fireEvent.click(screen.getByRole("button", { name: en.babyCrying.ideas[0] }));
    fireEvent.click(screen.getByRole("button", { name: en.babyCrying.stillCrying }));
    expect(screen.getByRole("heading", { level: 2, name: en.babyCrying.stopTitle })).toBeDefined();
    expect(screen.getByRole("link", { name: en.babyCrying.backToTimer }).getAttribute("href")).toBe(
      "/start-tummy-time",
    );
  });

  it("has no axe violations", async () => {
    const { container } = renderAt("/baby-crying");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("About", () => {
  it("clears answers and progress on this phone", async () => {
    planStore.saveProfile({ age: "0-1m", born: "on-time", topics: [], going: "some" });
    renderAt("/about");
    fireEvent.click(screen.getByRole("button", { name: en.about.startOver }));
    expect(planStore.get().profile).toBeNull();
    expect(await screen.findByText(en.about.startOverDone, { exact: false })).toBeDefined();
  });
});
