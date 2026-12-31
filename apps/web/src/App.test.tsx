import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { App } from "./App";
import { Icon } from "./components/Icon";
import { planStore } from "./plan/store";
import { TIMER_OPENS_AFTER } from "./plan/timer-lock";
import { stubApi } from "./test/api-stub";
import { axeViolations } from "./test/axe";
import { expectDraftTagsSayNotReviewed } from "./test/draft-tags";
import { en } from "./strings/en";
import { worriedLink } from "./test/worried-link";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  // Signed in, so the Log screens show. Signed-out behavior is in pages/account/*.test.tsx.
  stubApi({ signedIn: true });
});

afterEach(() => {
  cleanup();
  planStore.clear();
  vi.unstubAllGlobals();
});

/** Waits until Home has asked the server and drawn the answer. */
async function serverChecked(calls: { url: string }[]) {
  await waitFor(() => {
    expect(calls.some((c) => c.url === "/api/health")).toBe(true);
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function serverLine(): Element {
  const slot = screen.getByRole("main").querySelector(".server-slot");
  if (!slot) throw new Error("no server slot on Home");
  return slot;
}

describe("Home", () => {
  it("renders the TeleTummy heading and the two main actions", async () => {
    // The timer is open once the first lesson is done (ADR 0024; before that, see
    // pages/timer-lock.test.tsx).
    planStore.markDone(TIMER_OPENS_AFTER);
    const api = stubApi({ signedIn: true });
    renderAt("/");
    expect(screen.getByRole("heading", { level: 1, name: "TeleTummy" })).toBeDefined();
    // The two main actions are Home's lead. Today's play button shares the first one's name (one
    // place, one name), so the check looks inside the lead.
    const lead = screen.getByRole("main").querySelector<HTMLElement>("[data-home-lead]");
    if (!lead) throw new Error("no lead on Home");
    expect(
      within(lead).getByRole("link", { name: en.home.startTummyTime }).getAttribute("href"),
    ).toBe("/start-tummy-time");
    expect(
      within(lead)
        .getByRole("link", { name: new RegExp(`^${en.home.babyCrying.replace("?", "\\?")}`) })
        .getAttribute("href"),
    ).toBe("/baby-crying");
    await serverChecked(api.calls);
  });

  it("says nothing about the server when it answers, so nothing is read out on each visit", async () => {
    const api = stubApi({ signedIn: true });
    renderAt("/");
    await serverChecked(api.calls);
    expect(serverLine().getAttribute("role")).toBe("status");
    expect(serverLine().textContent).toBe("");
  });

  it("says, in plain words, that it can't connect when the check fails while online", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("offline"))),
    );
    renderAt("/");
    expect(await screen.findByText(en.server.unreachable)).toBeDefined();
    // Inside the polite region that was already on the page, so it is heard when it appears.
    expect(serverLine().textContent).toBe(en.server.unreachable);
  });

  it("offline, leaves it to the offline notice, and checks again when the connection is back", async () => {
    const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
    );
    renderAt("/");
    await screen.findByText(en.states.offlineBody);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(serverLine().textContent).toBe("");

    // Back online and the server answers: the failed check from while offline must not show.
    const api = stubApi({ signedIn: true });
    onLine.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await serverChecked(api.calls);
    expect(serverLine().textContent).toBe("");
    onLine.mockRestore();
  });

  it("has no axe violations", async () => {
    const api = stubApi({ signedIn: true });
    const { container } = renderAt("/");
    await serverChecked(api.calls);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("When to call is one tap away from every screen", () => {
  const paths = [
    "/",
    "/start-tummy-time",
    "/baby-crying",
    "/lessons",
    "/lessons/why-tummy-time",
    "/lessons/no-such-lesson",
    "/log",
    "/when-to-call",
    "/no-such-page",
  ];
  it.each(paths)("%s has the Worried? link to When to call in the header", async (path) => {
    renderAt(path);
    const link = worriedLink();
    expect(link.getAttribute("href")).toBe("/when-to-call");
    expect(link.textContent).toBe(`${en.header.worried} ${en.header.worriedHint}`);
    // It marks its own screen, as the bar's tabs do theirs (no tab is current there).
    expect(link.getAttribute("aria-current")).toBe(path === "/when-to-call" ? "page" : null);
    await screen.findByRole("heading", { level: 1 });
  });

  it("the round button marks the account screen as the one you are on, and no other", async () => {
    const button = () => {
      const found = screen.getByRole("banner").querySelector("button.app-header__account");
      if (!found) throw new Error("no round button yet");
      return found;
    };
    // Signed in here (the stub in beforeEach): once the babies load, the round button opens "Who
    // is this for?" (Dec 30). With no baby yet it shows the filled person.
    renderAt("/account");
    await screen.findByRole("heading", { level: 1 });
    await waitFor(() => {
      expect(button().getAttribute("aria-haspopup")).toBe("dialog");
    });
    expect(button().getAttribute("aria-current")).toBe("page");
    const drawn = (filled: boolean) =>
      /d="([^"]+)"/.exec(renderToStaticMarkup(<Icon name="user" filled={filled} />))?.[1];
    expect(button().querySelector("path")?.getAttribute("d")).toBe(drawn(true));
    expect(drawn(true)).not.toBe(drawn(false));
    cleanup();
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    await waitFor(() => {
      expect(button().getAttribute("aria-haspopup")).toBe("dialog");
    });
    expect(button().getAttribute("aria-current")).toBeNull();
  });

  it("the bottom bar lists Home, Timer and Lessons, the timer in the middle", () => {
    renderAt("/");
    const nav = screen.getByRole("navigation", { name: en.nav.label });
    const links = Array.from(nav.querySelectorAll("a"));
    expect(links.map((a) => a.textContent)).toEqual([en.nav.home, en.nav.timer, en.nav.lessons]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/",
      "/start-tummy-time",
      "/lessons",
    ]);
  });
});

// "/when-to-call", "/lessons" and "/lessons/:id" are real screens now (Block 5). They are tested
// in pages/WhenToCall.test.tsx and pages/Lessons.test.tsx, and below. "/start-tummy-time" and
// "/log" are real screens too (Block 6), tested in pages/log/log.test.tsx.
describe("placeholder screens", () => {
  const screens = [["/baby-crying", en.babyCrying.title]] as const;

  it.each(screens)("%s shows its title and the draft label", async (path, title) => {
    renderAt(path);
    expect(await screen.findByRole("heading", { level: 1, name: title })).toBeDefined();
    expect(screen.getByText(en.draftLabel, { exact: false })).toBeDefined();
  });

  it.each(screens)("%s has no axe violations", async (path, title) => {
    const { container } = renderAt(path);
    await screen.findByRole("heading", { level: 1, name: title });
    expect(await axeViolations(container)).toEqual([]);
  });

  it("shows a way home on an unknown address", () => {
    renderAt("/no-such-page");
    expect(screen.getByRole("heading", { level: 1, name: en.notFound.title })).toBeDefined();
    expect(screen.getByRole("link", { name: en.notFound.backHome })).toBeDefined();
  });
});

describe("content screens", () => {
  it("/lessons lists the lesson files, each draft with its Draft tag, and opens one", async () => {
    renderAt("/lessons");
    expect(await screen.findByRole("heading", { level: 1, name: en.lessons.title })).toBeDefined();
    const row = screen.getByRole("link", { name: /^Why Tummy Time Matters/ });
    // The draft is marked where it is picked; the list itself has no draft box.
    // One word on screen; the tag's text, which screen readers read, is the whole draft label.
    expect(row.querySelector(".tag--draft")?.textContent).toBe(en.draftLabel);
    expect(screen.queryByText(en.draftLabel, { exact: false })).toBeNull();
    fireEvent.click(row);
    const heading = await screen.findByRole("heading", {
      level: 1,
      name: "Why Tummy Time Matters",
    });
    expect(document.activeElement).toBe(heading);
    // No draft box on the lesson screen either, only the small Draft tag (opened from a link,
    // the screen still says it is a draft; the Draft badge at the foot opens the full sentence).
    const main = screen.getByRole("main");
    expect(main.querySelector(".tag--draft")?.textContent).toBe(en.draftLabel);
    expect(main.querySelector(".tag--draft")?.className).toBe("tag tag--draft");
    expect(screen.getByText(en.lessons.draftTag, { selector: ".tag--draft" })).toBeDefined();
    expect(screen.queryByText(en.draftLabel, { exact: false })).toBeNull();
  });

  it("Home has the Draft badge at its foot (not the header), no notice in the page and no footer", async () => {
    renderAt("/");
    await screen.findByRole("heading", { level: 1, name: en.home.title });
    // Every lesson file is still a placeholder, so the badge is there, on the real site too.
    const button = await screen.findByRole("button", { name: en.draftBadge.label });
    // The header row is the logo, "Worried?" and the round button (Dec 30); the badge moved to
    // the foot of Home, after the sections, so the next lesson card stays the first thing.
    expect(screen.getByRole("banner").contains(button)).toBe(false);
    expect(button.closest(".home-draft")).not.toBeNull();
    const main = screen.getByRole("main");
    // No draft notice in the page. Home's lesson rows (Your lessons, PR 90) carry each draft
    // lesson's own Draft tag, whose text for screen readers is the whole label; outside those tags
    // the label is nowhere in Home.
    await waitFor(() => {
      expectDraftTagsSayNotReviewed(main);
    });
    const withoutTags = main.cloneNode(true) as HTMLElement;
    for (const tag of withoutTags.querySelectorAll(".tag--draft, .home-draft")) tag.remove();
    expect(withoutTags.textContent).not.toContain(en.draftLabel);
    expect(screen.queryByText(en.testSiteBanner)).toBeNull();
    // The footer's links moved to the badge's popover.
    expect(within(main).queryByRole("link", { name: en.about.link })).toBeNull();
    expect(within(main).queryByRole("link", { name: en.home.addToHomeScreen })).toBeNull();
    fireEvent.click(button);
    expect(screen.getByRole("dialog").textContent).toContain(en.draftLabel);
    expect(screen.getByRole("dialog").textContent).not.toContain(en.testSiteBanner);
  });

  it("About says once that everything is a draft (its own card), and links to Add to home screen", async () => {
    renderAt("/about");
    await screen.findByRole("heading", { level: 1, name: en.about.title });
    expect(screen.getByRole("heading", { level: 2, name: en.about.draftTitle })).toBeDefined();
    expect(screen.queryByText(en.testSiteBanner)).toBeNull();
    const main = screen.getByRole("main");
    expect(main.textContent.match(/draft/gi)).toHaveLength(1);
    expect(
      within(main).getByRole("link", { name: en.home.addToHomeScreen }).getAttribute("href"),
    ).toBe("/add-to-home-screen");
  });

  it("an unknown lesson id shows the not found screen", async () => {
    renderAt("/lessons/no-such-lesson");
    expect(await screen.findByRole("heading", { level: 1, name: en.notFound.title })).toBeDefined();
  });

  it("/when-to-call shows the emergency line and the draft label", () => {
    renderAt("/when-to-call");
    expect(screen.getByText(en.whenToCall.emergencyLine)).toBeDefined();
    expect(screen.getByText(en.draftLabel, { exact: false })).toBeDefined();
  });

  it.each(["/lessons", "/lessons/why-tummy-time", "/lessons/no-such-lesson", "/when-to-call"])(
    "%s has no axe violations",
    async (path) => {
      const { container } = renderAt(path);
      await screen.findByRole("heading", { level: 1 });
      expect(await axeViolations(container)).toEqual([]);
    },
  );
});

describe("navigation", () => {
  it("sets the page title on load, without moving focus", () => {
    renderAt("/when-to-call");
    expect(document.title).toBe(`${en.whenToCall.title} | ${en.appName}`);
    expect(document.activeElement).toBe(document.body);
  });

  it("sets the page title and moves focus to the h1 after going to another screen", async () => {
    renderAt("/");
    expect(document.title).toBe(en.appName);
    fireEvent.click(worriedLink());
    const heading = await screen.findByRole("heading", { level: 1, name: en.whenToCall.title });
    expect(document.title).toBe(`${en.whenToCall.title} | ${en.appName}`);
    expect(document.activeElement).toBe(heading);
    fireEvent.click(screen.getByRole("link", { name: en.nav.home }));
    const home = await screen.findByRole("heading", { level: 1, name: en.home.title });
    expect(document.title).toBe(en.appName);
    expect(document.activeElement).toBe(home);
  });

  it("marks the current bottom bar item", () => {
    renderAt("/lessons");
    expect(screen.getByRole("link", { name: en.nav.lessons }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getByRole("link", { name: en.nav.home }).getAttribute("aria-current")).toBeNull();
  });
});

describe("shell", () => {
  it("starts with a skip link that points at the main area", () => {
    renderAt("/");
    const skip = screen.getByRole("link", { name: en.skipLink });
    expect(skip.getAttribute("href")).toBe("#main");
    expect(document.getElementById("main")?.tagName).toBe("MAIN");
  });

  it("shows the offline notice while offline and hides it when back online", () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    renderAt("/");
    expect(screen.getByText(en.states.offlineBody)).toBeDefined();
    online.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.queryByText(en.states.offlineBody)).toBeNull();
    online.mockRestore();
  });
});
