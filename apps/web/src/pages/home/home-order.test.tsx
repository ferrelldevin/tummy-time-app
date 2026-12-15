import { act, cleanup, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../App";
import { planStore, type Profile } from "../../plan/store";
import { en } from "../../strings/en";
import { stubApi } from "../../test/api-stub";
import { axeViolations } from "../../test/axe";
import { HOME_ORDER, type HomeSection } from "./order";

/**
 * Home follows the design studio's saved picks (docs/design/studio-picks.json). If someone moves a
 * section on Home, or the studio file changes, these fail until the two agree again.
 */

const picks = JSON.parse(
  readFileSync(join(import.meta.dirname, "../../../../../docs/design/studio-picks.json"), "utf8"),
) as { homeOrder: string[] };

const profile: Profile = { age: "2-4m", born: "on-time", topics: [], going: "some" };

function renderHome() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <App />
    </MemoryRouter>,
  );
}

/** One element that marks each Home section, found by what a person sees or hears. */
async function sectionMarks(hasPlan: boolean): Promise<Record<HomeSection, HTMLElement>> {
  const main = screen.getByRole("main");
  return {
    hero: within(main).getByRole("link", { name: new RegExp(en.home.startTummyTime) }),
    today: within(main).getByRole("heading", { level: 2, name: en.home.todayTitle }),
    call: within(main).getByRole("link", { name: new RegExp(`^${en.whenToCall.title}`) }),
    journey: await within(main).findByRole("heading", {
      level: 2,
      name: hasPlan ? en.home.nextTitle : en.home.setUpTitle,
    }),
  };
}

/** The section names, sorted by where their marks sit in the page (top to bottom). */
function drawnOrder(marks: Record<HomeSection, HTMLElement>): HomeSection[] {
  return (Object.keys(marks) as HomeSection[]).sort((a, b) =>
    marks[a].compareDocumentPosition(marks[b]) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
}

beforeEach(() => {
  localStorage.clear();
  planStore.clear();
});
afterEach(() => {
  cleanup();
  planStore.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Home follows the design studio's saved order", () => {
  it("the order Home uses is exactly the studio file's homeOrder", () => {
    expect([...HOME_ORDER]).toEqual(picks.homeOrder);
  });

  it("before there is a plan: hero, today, when to call, then 'Make it yours'", async () => {
    stubApi();
    renderHome();
    await screen.findByRole("heading", { level: 1 });
    expect(drawnOrder(await sectionMarks(false))).toEqual(picks.homeOrder);
  });

  it("with a plan: hero, today, when to call, then the next lesson", async () => {
    act(() => {
      planStore.saveProfile(profile);
    });
    stubApi();
    const { container } = renderHome();
    await screen.findByRole("heading", { level: 1 });
    expect(drawnOrder(await sectionMarks(true))).toEqual(picks.homeOrder);
    // The new order keeps Home free of accessibility problems with the lesson card drawn too.
    expect(await axeViolations(container)).toEqual([]);
  });
});
