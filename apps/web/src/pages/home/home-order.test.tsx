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
import { YOUR_LESSONS_SHOWN } from "./YourLessons";

/**
 * Home follows the design studio's saved picks (docs/design/studio-picks.json). The file copies
 * the studio's saved state as-is ("studio") and what each Home key means in the studio's own code
 * ("homeSections"). These tests check the order, and that each drawn section is the section the
 * studio means by its key, so moving the next lesson card, or giving a key other content, fails.
 */

interface StudioPicks {
  studio: { order: string[]; hero: string; cele: string; header: string };
  homeSections: Record<string, string>;
  departures: { what: string; why: string; decidedBy: string }[];
}

const picks = JSON.parse(
  readFileSync(join(import.meta.dirname, "../../../../../docs/design/studio-picks.json"), "utf8"),
) as StudioPicks;

const profile: Profile = { age: "2-4m", born: "on-time", topics: [], going: "some" };

function renderHome() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <App />
    </MemoryRouter>,
  );
}

/**
 * What the studio draws for each key (its SECTIONS list, copied into "homeSections"), and how to
 * tell that a drawn section is that one, by what a person sees or hears in it.
 */
const STUDIO_MEANING: Record<HomeSection, string> = {
  hero: "Next lesson",
  today: "Today's tummy time",
  call: "When to call the care team",
  journey: "Your lessons",
};

const isSection: Record<HomeSection, (el: HTMLElement, hasPlan: boolean) => void> = {
  // The next lesson card: its heading, its picture on top and a Start button to the lesson.
  // Before a plan, its place holds "Make it yours", which makes the plan.
  hero: (el, hasPlan) => {
    if (!hasPlan) {
      within(el).getByRole("heading", { level: 2, name: en.home.setUpTitle });
      expect(within(el).getByRole("link", { name: en.home.setUpButton }).getAttribute("href")).toBe(
        "/getting-started",
      );
      return;
    }
    const card = within(el).getByRole("heading", { level: 2, name: en.home.nextTitle });
    const section = card.closest("section");
    expect(section?.firstElementChild?.classList.contains("illustration")).toBe(true);
    const start = within(el).getByRole("link", { name: en.home.startLesson });
    expect(start.getAttribute("href")).toMatch(/^\/lessons\/[a-z0-9-]+$/);
  },
  // Today's tummy time, with its round play button that starts tummy time. It goes where the
  // lead's "Start tummy time" goes, so it has the same name.
  today: (el) => {
    within(el).getByRole("heading", { level: 2, name: en.home.todayTitle });
    expect(
      within(el).getByRole("link", { name: en.home.startTummyTime }).getAttribute("href"),
    ).toBe("/start-tummy-time");
  },
  // The "When to call the care team" card.
  call: (el) => {
    const link = within(el).getByRole("link", { name: new RegExp(`^${en.whenToCall.title}`) });
    expect(link.getAttribute("href")).toBe("/when-to-call");
  },
  // "Your lessons": a short list of lesson rows and a link to all of them.
  journey: (el) => {
    within(el).getByRole("heading", { level: 2, name: en.home.journeyTitle });
    expect(within(el).getByRole("link", { name: en.home.seeAllLessons }).getAttribute("href")).toBe(
      "/lessons",
    );
    const rows = within(within(el).getByRole("list")).getAllByRole("listitem");
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThanOrEqual(YOUR_LESSONS_SHOWN);
  },
};

/** The studio sections as drawn, top to bottom, by their data-studio key. */
async function drawnSections(hasPlan: boolean): Promise<[string, HTMLElement][]> {
  const main = screen.getByRole("main");
  // The lesson parts load their own files; wait for both before reading the page.
  await within(main).findByRole("heading", {
    level: 2,
    name: hasPlan ? en.home.nextTitle : en.home.setUpTitle,
  });
  await within(main).findByRole("heading", { level: 2, name: en.home.journeyTitle });
  return [...main.querySelectorAll<HTMLElement>("[data-studio]")].map((el) => [
    el.dataset.studio ?? "",
    el,
  ]);
}

/**
 * What each child of Home's page is. Only the lead and the studio wrappers are sections of Home;
 * the rest are the h1, the corrected-age chip and the footer block, which may come and go.
 */
function childKind(el: Element): string {
  if (el.matches("h1.page-heading")) return "h1";
  if (el.matches("p.chip")) return "chip";
  if (el.matches("ul.footer-links, p.fine-print, .server-slot")) return "footer";
  if (el.matches("[data-home-lead]")) return "lead";
  if (el instanceof HTMLElement && el.dataset.studio) return `studio:${el.dataset.studio}`;
  // Anything else is a section Home was not meant to have: named so the failure says what it is.
  return `unexpected <${el.tagName.toLowerCase()} class="${el.className}">`;
}

function checkHome(drawn: [string, HTMLElement][], hasPlan: boolean) {
  // The studio's keys, in the studio's order, each drawn once.
  expect(drawn.map(([key]) => key)).toEqual(picks.studio.order);
  // Home's page holds the lead and the four studio wrappers, in that order, and no other section:
  // an extra or duplicate section outside the wrappers fails here, not only one inside them.
  const page = screen.getByRole("main").querySelector(".page");
  if (!page) throw new Error("no page on Home");
  const kinds = [...page.children].map(childKind);
  expect(kinds.filter((k) => !["h1", "chip", "footer"].includes(k))).toEqual([
    "lead",
    ...picks.studio.order.map((key) => `studio:${key}`),
  ]);
  // And no section heading sits outside them either (for one tucked into the footer block).
  for (const h2 of page.querySelectorAll("h2")) {
    expect(h2.closest("[data-studio], [data-home-lead]"), h2.textContent).not.toBeNull();
  }
  // Each one is the section the studio means by that key.
  for (const [key, el] of drawn) isSection[key as HomeSection](el, hasPlan);
  // Devin's lead (a recorded departure) comes before all of them and holds the two actions.
  const lead = screen.getByRole("main").querySelector<HTMLElement>("[data-home-lead]");
  if (!lead) throw new Error("no lead on Home");
  for (const [, el] of drawn) {
    expect(lead.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
  within(lead).getByRole("link", { name: en.home.startTummyTime });
  within(lead).getByRole("link", {
    name: new RegExp(`^${en.home.babyCrying.replace("?", "\\?")}`),
  });
  // One place, one name: every link on Home to the timer is "Start tummy time" (the lead pill and
  // Today's play button), not a second name for the same place (WCAG 3.2.4).
  const toTimer = [
    ...screen.getByRole("main").querySelectorAll<HTMLAnchorElement>('a[href="/start-tummy-time"]'),
  ];
  expect(toTimer.length).toBe(2);
  const named = within(screen.getByRole("main")).getAllByRole("link", {
    name: en.home.startTummyTime,
  });
  expect(named).toEqual(toTimer);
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

describe("Home follows the design studio's saved order and meaning", () => {
  it("the order Home uses is exactly the studio's saved order", () => {
    expect([...HOME_ORDER]).toEqual(picks.studio.order);
  });

  it("the studio file says what each key means, as the studio's own code does", () => {
    expect(picks.homeSections).toEqual(STUDIO_MEANING);
    expect(Object.keys(picks.homeSections)).toEqual([...HOME_ORDER]);
  });

  it("the picks the studio saved for the next lesson card, lesson done and header are kept", () => {
    expect(picks.studio.hero).toBe("stacked");
    expect(picks.studio.cele).toBe("toast");
    expect(picks.studio.header).toBe("large");
  });

  it("Devin's two departures are recorded, so the lead and the header are not drift", () => {
    const what = picks.departures.map((d) => d.what);
    expect(what.some((w) => w.startsWith("Start tummy time and Baby crying lead Home"))).toBe(true);
    expect(what.some((w) => w.startsWith("The header shows the name once"))).toBe(true);
  });

  it("before there is a plan: lead, then 'Make it yours', today, when to call, your lessons", async () => {
    stubApi();
    renderHome();
    await screen.findByRole("heading", { level: 1 });
    checkHome(await drawnSections(false), false);
  });

  it("with a plan: lead, then the next lesson card, today, when to call, your lessons", async () => {
    act(() => {
      planStore.saveProfile(profile);
    });
    stubApi();
    const { container } = renderHome();
    await screen.findByRole("heading", { level: 1 });
    const drawn = await drawnSections(true);
    checkHome(drawn, true);
    // The next lesson card is the first studio section, right under the lead.
    expect(drawn[0]?.[0]).toBe("hero");
    // Home stays free of accessibility problems with every section drawn.
    expect(await axeViolations(container)).toEqual([]);
  });
});

/**
 * Devin: the logo, "TeleTummy", a greeting and "TeleTummy" again came before "Start tummy time".
 * The header keeps the logo and the name once. Home's h1 stays, for screen readers only, and
 * "Start tummy time" is the first thing seen and the first stop after the skip link.
 */
describe("the top of Home is lean", () => {
  /** The first link or button in the main area, in page (and Tab) order. */
  function firstAction(): HTMLElement {
    const first = screen.getByRole("main").querySelector<HTMLElement>("a[href], button");
    if (!first) throw new Error("no link or button in main");
    return first;
  }

  it("one h1, for screen readers only, and Start tummy time right after it", async () => {
    stubApi();
    const { container } = renderHome();
    // findByRole throws if there is more than one h1, so this also checks there is exactly one.
    const h1 = await screen.findByRole("heading", { level: 1 });
    expect(h1.textContent).toBe(en.home.title);
    expect(h1.classList.contains("visually-hidden")).toBe(true);
    // No greeting line above it, and nothing drawn between it and the two big actions.
    expect(screen.getByRole("main").querySelector(".eyebrow")).toBeNull();
    const start = within(h1.nextElementSibling as HTMLElement).getByRole("link", {
      name: new RegExp(en.home.startTummyTime),
    });
    expect(firstAction()).toBe(start);
    // The header still shows the name once, beside the logo, as a visible link home.
    const header = container.querySelector(".app-header");
    expect(header?.querySelector(".brand")?.textContent).toBe(en.appName);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("with a plan, Start tummy time is still the first action", async () => {
    act(() => {
      planStore.saveProfile(profile);
    });
    stubApi();
    renderHome();
    await screen.findByRole("heading", { level: 1, name: en.home.title });
    expect(firstAction().textContent).toContain(en.home.startTummyTime);
  });
});
