import type { Lesson } from "@tummy/shared";
import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { planStore, type Profile } from "../plan/store";
import { Lessons } from "./Lessons";
import { expectDraftBadgeAtFoot, expectDraftTagsSayNotReviewed } from "../test/draft-tags";
import { NextLessonCard } from "./home/NextLessonCard";
import { YourLessons } from "./home/YourLessons";
import { YourPlan } from "./start/YourPlan";

/**
 * The "next" look on a lesson row (a lifted card with a clay ring): Lessons, Your plan and Home's
 * "Your lessons" pass `next` to the plan's next lesson, and a lesson already done never gets it.
 * The same row carries aria-current="step", so a screen reader hears what the ring shows.
 */

const lesson = (id: string, title: string, order: number): Lesson => ({
  id,
  title,
  goal: "A sample goal.",
  body: "Sample body text.",
  steps: [{ text: "Sample step." }],
  pathways: ["core"],
  checks: [],
  opensAfter: [],
  planned: false,
  order,
  minutes: 2,
  version: 1,
  status: "placeholder",
});
const lessons = [
  lesson("first", "First sample", 1),
  lesson("second", "Second sample", 2),
  lesson("third", "Third sample", 3),
];
const profile: Profile = { age: "2-4m", born: "on-time", topics: [], going: "some" };

beforeEach(() => {
  localStorage.clear();
  planStore.clear();
  act(() => {
    planStore.saveProfile(profile);
  });
});
afterEach(() => {
  cleanup();
  planStore.clear();
});

const screens = [
  ["Lessons", () => <Lessons lessons={lessons} />],
  ["Your plan", () => <YourPlan lessons={lessons} />],
  ["Home, Your lessons", () => <YourLessons lessons={lessons} />],
] as const;

/** The links in the plan that carry the "next" look. */
function nextRows(): string[] {
  return [...document.querySelectorAll("a.lesson-row--next")].map(
    (a) => a.querySelector(".lesson-row__title")?.textContent ?? "",
  );
}

/** The links a screen reader hears as the current step. Always the same rows as the look. */
function currentRows(): string[] {
  const current = [...document.querySelectorAll("[aria-current]")];
  for (const el of current) expect(el.getAttribute("aria-current")).toBe("step");
  return current.map((a) => a.querySelector(".lesson-row__title")?.textContent ?? "");
}

describe.each(screens)("%s: the next lesson's look", (_name, Screen) => {
  it("marks the first lesson when none is done", () => {
    render(
      <MemoryRouter>
        <Screen />
      </MemoryRouter>,
    );
    expect(nextRows()).toEqual(["First sample"]);
    expect(currentRows()).toEqual(["First sample"]);
  });

  it("moves to the next lesson, and never marks one that is done", () => {
    act(() => {
      planStore.markDone("first");
    });
    render(
      <MemoryRouter>
        <Screen />
      </MemoryRouter>,
    );
    expect(nextRows()).toEqual(["Second sample"]);
    expect(currentRows()).toEqual(["Second sample"]);
    const done = screen.getByRole("link", { name: /^First sample/ });
    expect(done.classList.contains("lesson-row--done")).toBe(true);
    expect(done.classList.contains("lesson-row--next")).toBe(false);
  });

  it("marks no lesson when every lesson is done", () => {
    act(() => {
      for (const l of lessons) planStore.markDone(l.id);
    });
    render(
      <MemoryRouter>
        <Screen />
      </MemoryRouter>,
    );
    expect(nextRows()).toEqual([]);
    expect(currentRows()).toEqual([]);
    expect(document.querySelectorAll("a.lesson-row--done")).toHaveLength(3);
  });
});

// Home's next lesson card and Your lessons show a draft lesson with the shared Draft tag
// (components/DraftTag.tsx): "Draft" on screen, the whole placeholder label for screen readers.
describe.each([
  ["Home, next lesson card", () => <NextLessonCard lessons={lessons} />],
  ["Home, Your lessons", () => <YourLessons lessons={lessons} />],
] as const)("%s: a draft lesson's tag", (_name, Screen) => {
  it("says the whole draft label", () => {
    const { container } = render(
      <MemoryRouter>
        <Screen />
      </MemoryRouter>,
    );
    expectDraftTagsSayNotReviewed(container);
  });
});

// Lessons and Your plan show the tag's one word on each card; the Draft badge at the foot opens
// the whole sentence for sighted people (Home has its own, in .home-draft).
describe.each([
  ["Lessons", () => <Lessons lessons={lessons} />],
  ["Your plan", () => <YourPlan lessons={lessons} />],
] as const)("%s: the Draft badge at the foot", (_name, Screen) => {
  it("opens the whole draft sentence", () => {
    const { container } = render(
      <MemoryRouter>
        <Screen />
      </MemoryRouter>,
    );
    expectDraftBadgeAtFoot(container);
  });
});
