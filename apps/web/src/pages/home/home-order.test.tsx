import { act, cleanup, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../App";
import { planStore, type Profile } from "../../plan/store";
import { TIMER_OPENS_AFTER } from "../../plan/timer-lock";
import { en } from "../../strings/en";
import { stubApi } from "../../test/api-stub";
import { axeViolations } from "../../test/axe";
import { HOME_ORDER, LEAD_AFTER, type HomeSection } from "./order";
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
    // The photo comes first, small and beside the words, laid out like "Make it yours" (Devin
    // picked that card's layout on Dec 30), not across the top as the studio first drew it. The
    // words, Start and the count of lessons done share the column beside it.
    expect(section?.firstElementChild?.classList.contains("illustration")).toBe(true);
    const body = section?.querySelector(".next-card__body");
    expect(body?.contains(card)).toBe(true);
    expect(body?.contains(within(el).getByRole("link", { name: en.home.startLesson }))).toBe(true);
    const start = within(el).getByRole("link", { name: en.home.startLesson });
    expect(start.getAttribute("href")).toMatch(/^\/lessons\/[a-z0-9-]+$/);
  },
  // Today's tummy time. No round play button by its heading (Devin, Dec 30): it only opened the
  // timer, which the lead's "Start tummy time" just above already does.
  today: (el) => {
    within(el).getByRole("heading", { level: 2, name: en.home.todayTitle });
    expect(el.querySelector('a[href="/start-tummy-time"]')).toBeNull();
    // Signed out (these tests stub no sign-in), "Sign in or make an account" is a real outlined
    // button under the sentence, not a link inside it (Dec 30).
    const signIn = within(el).getByRole("link", { name: en.home.todaySignInLink });
    expect(signIn.className).toContain("btn--secondary");
    expect(signIn.closest("p")).toBeNull();
  },
  // The "When to call the care team" card.
  // Soft red tint with a "!" (Dec 30), not the red phone circle that read as an end-call button.
  call: (el) => {
    const link = within(el).getByRole("link", { name: new RegExp(`^${en.whenToCall.title}`) });
    expect(link.getAttribute("href")).toBe("/when-to-call");
    const mark = link.querySelector(".call-card__icon");
    if (!mark) throw new Error("no mark on the When to call card");
    expect(mark.textContent.trim()).toBe(en.whenToCall.mark);
    expect(mark.getAttribute("aria-hidden")).toBe("true");
    expect(mark.querySelector("svg")).toBeNull();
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
 * the rest are the h1, the corrected-age chip and the footer block (the Draft badge's row and the
 * server line), which may come and go.
 */
function childKind(el: Element): string {
  if (el.matches("h1.page-heading")) return "h1";
  if (el.matches("p.chip")) return "chip";
  if (el.matches("ul.footer-links, p.fine-print, .server-slot, .home-draft")) return "footer";
  if (el.matches("[data-home-lead]")) return "lead";
  // The spot for "Add TeleTummy to your home screen", under Your lessons (install/slot.ts).
  if (el.matches(".home-install")) return "install";
  if (el instanceof HTMLElement && el.dataset.studio) return `studio:${el.dataset.studio}`;
  // Anything else is a section Home was not meant to have: named so the failure says what it is.
  return `unexpected <${el.tagName.toLowerCase()} class="${el.className}">`;
}

function checkHome(drawn: [string, HTMLElement][], hasPlan: boolean) {
  // The studio's keys, in the studio's order, each drawn once.
  expect(drawn.map(([key]) => key)).toEqual(picks.studio.order);
  // Home's page holds the four studio wrappers in order, with the lead right after the next lesson
  // card (LEAD_AFTER), and no other section: an extra or duplicate section outside the wrappers
  // fails here, not only one inside them.
  const page = screen.getByRole("main").querySelector(".page");
  if (!page) throw new Error("no page on Home");
  const kinds = [...page.children].map(childKind);
  expect(kinds.filter((k) => !["h1", "chip", "footer", "install"].includes(k))).toEqual(
    picks.studio.order.flatMap((key) =>
      key === LEAD_AFTER ? [`studio:${key}`, "lead"] : [`studio:${key}`],
    ),
  );
  // The spot for the home screen card comes right after Your lessons, the last studio section.
  const withSpot = kinds.filter((k) => !["h1", "chip", "footer"].includes(k));
  expect(withSpot.at(-1)).toBe("install");
  expect(withSpot.at(-2)).toBe(`studio:${String(picks.studio.order.at(-1))}`);
  // And no section heading sits outside them either (for one tucked into the footer block).
  for (const h2 of page.querySelectorAll("h2")) {
    expect(
      h2.closest("[data-studio], [data-home-lead], .home-install"),
      h2.textContent,
    ).not.toBeNull();
  }
  // Each one is the section the studio means by that key.
  for (const [key, el] of drawn) isSection[key as HomeSection](el, hasPlan);
  // Devin's lead (a recorded departure) comes right after the next lesson card, before the
  // other three, and holds the two actions.
  const lead = screen.getByRole("main").querySelector<HTMLElement>("[data-home-lead]");
  if (!lead) throw new Error("no lead on Home");
  for (const [key, el] of drawn) {
    const after =
      key === "hero" ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
    expect(lead.compareDocumentPosition(el) & after, key).toBeTruthy();
  }
  within(lead).getByRole("link", { name: en.home.startTummyTime });
  within(lead).getByRole("link", {
    name: new RegExp(`^${en.home.babyCrying.replace("?", "\\?")}`),
  });
  // One place, one name: the one link on Home to the timer is "Start tummy time", the lead pill
  // (WCAG 3.2.4).
  const toTimer = [
    ...screen.getByRole("main").querySelectorAll<HTMLAnchorElement>('a[href="/start-tummy-time"]'),
  ];
  expect(toTimer.length).toBe(1);
  const named = within(screen.getByRole("main")).getAllByRole("link", {
    name: en.home.startTummyTime,
  });
  expect(named).toEqual(toTimer);
}

beforeEach(() => {
  localStorage.clear();
  planStore.clear();
  // These tests are about Home's order once the timer is open, that is after the first lesson
  // (ADR 0024). Home before that lesson is in pages/timer-lock.test.tsx.
  planStore.markDone(TIMER_OPENS_AFTER);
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
    expect(
      what.some((w) => w.startsWith("Start tummy time and Baby crying share one row under")),
    ).toBe(true);
    expect(LEAD_AFTER).toBe("hero");
    expect(what.some((w) => w.startsWith("The header shows the name once"))).toBe(true);
  });

  it("before there is a plan: 'Make it yours', the lead, today, when to call, your lessons", async () => {
    stubApi();
    renderHome();
    await screen.findByRole("heading", { level: 1 });
    checkHome(await drawnSections(false), false);
  });

  it("with a plan: the next lesson card, the lead, today, when to call, your lessons", async () => {
    act(() => {
      planStore.saveProfile(profile);
    });
    stubApi();
    const { container } = renderHome();
    await screen.findByRole("heading", { level: 1 });
    const drawn = await drawnSections(true);
    checkHome(drawn, true);
    // The next lesson card is the first studio section, at the top of Home.
    expect(drawn[0]?.[0]).toBe("hero");
    // Home stays free of accessibility problems with every section drawn.
    expect(await axeViolations(container)).toEqual([]);
  });
});

/**
 * Devin: the logo, "TeleTummy", a greeting and "TeleTummy" again came before the first action.
 * The header keeps the logo and the name once. Home's h1 stays, for screen readers only. Then
 * (Devin's later call) the lesson card is the first thing seen, and its button the first stop after
 * the skip link; "Start tummy time" is the next action after it.
 */
describe("the top of Home is lean", () => {
  /** Every link or button in the main area, in page (and Tab) order. */
  function actions(): HTMLElement[] {
    return [...screen.getByRole("main").querySelectorAll<HTMLElement>("a[href], button")];
  }

  it("one h1, for screen readers only, then the lesson card, then Start tummy time", async () => {
    stubApi();
    const { container } = renderHome();
    // findByRole throws if there is more than one h1, so this also checks there is exactly one.
    const h1 = await screen.findByRole("heading", { level: 1 });
    expect(h1.textContent).toBe(en.home.title);
    expect(h1.classList.contains("visually-hidden")).toBe(true);
    // No greeting line above it, and nothing drawn between it and the lesson card.
    expect(screen.getByRole("main").querySelector(".eyebrow")).toBeNull();
    const card = h1.nextElementSibling as HTMLElement;
    expect(card.dataset.studio).toBe("hero");
    const setUp = within(card).getByRole("link", { name: en.home.setUpButton });
    const start = within(card.nextElementSibling as HTMLElement).getByRole("link", {
      name: en.home.startTummyTime,
    });
    expect(actions().slice(0, 2)).toEqual([setUp, start]);
    // The header still shows the name once, beside the logo, as a visible link home.
    const header = container.querySelector(".app-header");
    expect(header?.querySelector(".brand")?.textContent).toBe(en.appName);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("with a plan, the quick actions are never drawn before the lesson card above them", async () => {
    act(() => {
      planStore.saveProfile(profile);
    });
    stubApi();
    // Every change to the page is checked as it happens: if the lead is on the page, the lesson
    // card is too. A lead drawn first would be pushed down when the card arrived.
    const early: string[] = [];
    const watch = new MutationObserver(() => {
      const main = document.querySelector("main");
      if (main?.querySelector("[data-home-lead]") && !main.querySelector(".next-card")) {
        early.push("lead without the lesson card");
      }
    });
    watch.observe(document.body, { childList: true, subtree: true });
    renderHome();
    await screen.findByRole("link", { name: en.home.startLesson });
    watch.disconnect();
    expect(early).toEqual([]);
  });

  it("with a plan, Start lesson is the first action and Start tummy time the next", async () => {
    act(() => {
      planStore.saveProfile(profile);
    });
    stubApi();
    renderHome();
    await screen.findByRole("heading", { level: 1, name: en.home.title });
    await screen.findByRole("link", { name: en.home.startLesson });
    const [first, second] = actions();
    expect(first?.textContent).toContain(en.home.startLesson);
    expect(second?.textContent).toContain(en.home.startTummyTime);
  });
});
