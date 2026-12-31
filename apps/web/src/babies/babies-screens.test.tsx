import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BABY_COLORS, BABY_ICONS, type BabyRead } from "@tummy/shared";
import { App } from "../App";
import { startLogSync, wipeLocalData } from "../log/local-data";
import { timer } from "../log/timer";
import { planStore, resetVisit, weekOf } from "../plan/store";
import { TIMER_OPENS_AFTER } from "../plan/timer-lock";
import { en } from "../strings/en";
import { stubApi } from "../test/api-stub";
import { axeViolations } from "../test/axe";
import { BABY_ICON_PATHS } from "./icons";
import { pickedFrom } from "./useBabies";
import { setRecorderDepsForTest } from "../study/recorder";
import { timesFor } from "./rules";

/**
 * The baby screens (ADR 0026) in jsdom: the round button and "Who is this for?", the timer's
 * baby chips, the log's filter, Home's line per baby, Add a baby with "Whose are the earlier
 * times?", and Your babies. A small fake server holds the family's babies; the rest is the usual
 * API stub. Real Chrome pictures with one, two and three babies are in the PR.
 */

const t = en.babies;
const FOX = "11111111-1111-4111-8111-111111111111";
const BEAR = "22222222-2222-4222-8222-222222222222";
const SNAIL = "33333333-3333-4333-8333-333333333333";

function baby(id: string, icon: string, color: string, hidden = false): BabyRead {
  return { id, icon, color, hidden, createdAt: "2026-12-01T00:00:00.000Z" };
}

let babies: BabyRead[] = [];
let logPuts: { id: string; body: Record<string, unknown> }[] = [];

/** A fake server for babies and log writes, over the plain stub. */
function family(list: BabyRead[], role: "owner" | "helper" | "family" = "owner") {
  babies = list;
  logPuts = [];
  stubApi({ signedIn: true, me: { role } });
  const inner = globalThis.fetch;
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = init.method ?? "GET";
    if (url === "/api/babies" && method === "GET") {
      return Promise.resolve(Response.json({ babies }));
    }
    const putBaby = /^\/api\/babies\/([^/]+)$/.exec(url);
    if (putBaby && method === "PUT") {
      const body = JSON.parse(typeof init.body === "string" ? init.body : "{}") as {
        icon: string;
        color: string;
      };
      const id = decodeURIComponent(putBaby[1] ?? "");
      const made = baby(id, body.icon, body.color);
      babies = [...babies.filter((b) => b.id !== id), made];
      return Promise.resolve(Response.json(made));
    }
    if (url.startsWith("/api/logs/") && method === "PUT") {
      const body = JSON.parse(typeof init.body === "string" ? init.body : "{}") as Record<
        string,
        unknown
      >;
      const id = url.slice("/api/logs/".length);
      logPuts.push({ id, body });
      return Promise.resolve(
        Response.json({ id, ...body, rev: logPuts.length, deletedAt: null, caregiverId: null }),
      );
    }
    return inner(input, init);
  });
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

async function addTime(minutesAgo: number, seconds: number, babyId: string | null) {
  const sync = await startLogSync();
  return sync.add({
    startedAt: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    durationSeconds: seconds,
    babyId,
  });
}

beforeEach(() => {
  planStore.markDone(TIMER_OPENS_AFTER);
});

afterEach(async () => {
  cleanup();
  timer.stop(Date.now());
  planStore.clear();
  await wipeLocalData();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("the icon set and colors, in one place", () => {
  it("every icon word has a drawing and a word, and every color a word", () => {
    for (const icon of BABY_ICONS) {
      expect(BABY_ICON_PATHS[icon]?.length, icon).toBeGreaterThan(0);
      expect(t.iconWords[icon], icon).toBeTruthy();
    }
    for (const color of BABY_COLORS) expect(t.colorWords[color], color).toBeTruthy();
  });

  it("the drawings carry no metadata or outside links", () => {
    for (const paths of Object.values(BABY_ICON_PATHS)) {
      for (const p of paths) expect(p.d).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/);
    }
  });
});

describe("rules for the picked baby and whose times count", () => {
  const list = [
    baby(FOX, "fox", "clay"),
    baby(BEAR, "bear", "sage"),
    baby(SNAIL, "snail", "sun", true),
  ];
  it("the picked baby, else the first baby showing; never a hidden one", () => {
    expect(pickedFrom(list, BEAR)?.id).toBe(BEAR);
    expect(pickedFrom(list, SNAIL)?.id).toBe(FOX);
    expect(pickedFrom(list, null)?.id).toBe(FOX);
    expect(pickedFrom([], null)).toBeNull();
  });
  it("one baby's times; a time with no baby counts only while one baby shows", () => {
    const times = [{ babyId: FOX }, { babyId: BEAR }, { babyId: null }];
    expect(timesFor(times, list, FOX)).toHaveLength(1);
    expect(timesFor(times, list, null)).toHaveLength(3);
    expect(timesFor(times, [baby(FOX, "fox", "clay")], FOX)).toHaveLength(2);
  });
});

describe("the round button and Who is this for?", () => {
  it("shows the picked baby, and switching there switches the timer's baby", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    const { container } = renderAt("/start-tummy-time");
    const round = await screen.findByRole("button", {
      name: en.babies.headerButton.replace("{baby}", "Fox"),
    });
    fireEvent.click(round);
    const sheet = await screen.findByRole("dialog", { name: t.sheetTitle });
    expect(within(sheet).getByRole("button", { name: /Fox/ }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(
      within(sheet)
        .getByRole("link", { name: new RegExp(t.account) })
        .getAttribute("href"),
    ).toBe("/account");
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(within(sheet).getByRole("button", { name: /Bear/ }));
    expect(
      await screen.findByRole("button", { name: en.babies.headerButton.replace("{baby}", "Bear") }),
    ).toBeDefined();
    // The timer screen is lazy-loaded: on a busy machine the header's button can update before
    // the screen under it has drawn its chips, so wait for them (a getBy here failed about one
    // run in five under load, Dec 31).
    const chips = await screen.findByRole("group", { name: t.forLegend });
    expect(within(chips).getByRole<HTMLInputElement>("radio", { name: /Bear/ }).checked).toBe(true);
    expect(planStore.get().pickedBabyId).toBe(BEAR);
  });

  it("with no baby yet: the person, and the sheet offers Add your baby", async () => {
    family([]);
    renderAt("/");
    fireEvent.click(await screen.findByRole("button", { name: t.headerButtonNoBaby }));
    const sheet = await screen.findByRole("dialog", { name: t.sheetTitle });
    expect(
      within(sheet)
        .getByRole("link", { name: new RegExp(t.addFirstBaby) })
        .getAttribute("href"),
    ).toBe("/babies/new");
  });
});

describe("the timer saves for one baby", () => {
  it("two babies: the chips show, and the time is saved for the picked one, by name of its icon", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    planStore.pickBaby(BEAR);
    renderAt("/start-tummy-time");
    const chips = await screen.findByRole("group", { name: t.forLegend });
    expect(within(chips).getAllByRole("radio")).toHaveLength(2);
    vi.useFakeTimers({ toFake: ["Date"] });
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.start }));
    vi.setSystemTime(Date.now() + 5 * 60_000);
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.stop }));
    expect(await screen.findByText("Saved 5 minutes for Bear. Every minute counts.")).toBeDefined();
    const sync = await startLogSync();
    expect(sync.getState().entries[0]?.babyId).toBe(BEAR);
  });

  it("one baby: no chips, and the time is still that baby's", async () => {
    family([baby(FOX, "fox", "clay")]);
    renderAt("/start-tummy-time");
    await screen.findByRole("button", { name: en.babies.headerButton.replace("{baby}", "Fox") });
    expect(screen.queryByRole("group", { name: t.forLegend })).toBeNull();
    vi.useFakeTimers({ toFake: ["Date"] });
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.start }));
    vi.setSystemTime(Date.now() + 3 * 60_000);
    fireEvent.click(screen.getByRole("button", { name: en.startTummyTime.stop }));
    expect(await screen.findByText(/Saved 3 minutes of tummy time/)).toBeDefined();
    const sync = await startLogSync();
    expect(sync.getState().entries[0]?.babyId).toBe(FOX);
  });
});

describe("the log and Home never add babies together", () => {
  it("Everyone: a total per baby under each day, and a time with no baby says so", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    await addTime(30, 600, FOX);
    await addTime(20, 600, BEAR);
    await addTime(10, 300, null);
    const { container } = renderAt("/log");
    const show = await screen.findByRole("group", { name: t.showLegend });
    fireEvent.click(within(show).getByRole("radio", { name: t.everyone }));
    expect(await screen.findByText("Fox: 1 session, 10 minutes in all")).toBeDefined();
    expect(screen.getByText("Bear: 1 session, 10 minutes in all")).toBeDefined();
    expect(screen.getByText(`${t.noBaby}: 1 session, 5 minutes in all`)).toBeDefined();
    // Never one sum over babies.
    expect(screen.queryByText(/3 sessions, 25 minutes in all/)).toBeNull();
    expect(screen.getByRole("link", { name: t.noBabyTap })).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(within(show).getByRole("radio", { name: /Fox/ }));
    expect((await screen.findAllByText("1 session, 10 minutes in all")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Bear:/)).toBeNull();
  });

  it("Home: one line per baby, in the order they were added", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    await addTime(30, 600, BEAR);
    renderAt("/");
    const fox = await screen.findByText(t.todayNoneFor.replace("{baby}", "Fox"));
    const bear = screen.getByText("Bear: 1 session, 10 minutes");
    expect(fox.compareDocumentPosition(bear) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Fox is picked and has no time yet: no empty week chart, the same rule as one baby. Its line
    // already says "none yet".
    expect(screen.queryByRole("heading", { name: /week/ })).toBeNull();
  });
});

describe("Add a baby", () => {
  it("the second baby: asks once whose the earlier times are, and gives them to the first", async () => {
    family([baby(FOX, "fox", "clay")]);
    await addTime(30, 600, null);
    await addTime(20, 300, null);
    const { container } = renderAt("/babies/new");
    await screen.findByRole("heading", { level: 1, name: t.addTitle });
    // Fox's icon is taken and not offered.
    const icons = screen.getByRole("group", { name: t.iconLegend });
    expect(within(icons).getByRole<HTMLInputElement>("radio", { name: /Fox/ }).disabled).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: t.save }));
    expect(await screen.findByRole("heading", { name: t.earlierTitle })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /They are Fox's/ }));
    expect(await screen.findByText("Gave 2 times to Fox.")).toBeDefined();
    const sync = await startLogSync();
    await waitFor(() => {
      expect(sync.getState().entries.every((e) => e.babyId === FOX)).toBe(true);
    });
  });
});

describe("Your babies", () => {
  it("a helper can change a baby's icon but not stop showing or delete one", async () => {
    family([baby(FOX, "fox", "clay")], "helper");
    const { container } = renderAt("/babies");
    const row = await screen.findByRole("link", { name: /Fox\s*Change/ });
    expect(row.getAttribute("href")).toBe(`/babies/${FOX}/change`);
    expect(await axeViolations(container)).toEqual([]);
    cleanup();
    renderAt(`/babies/${FOX}/change`);
    expect(await screen.findByText(t.managerOnly)).toBeDefined();
    expect(screen.queryByRole("button", { name: t.hide })).toBeNull();
    expect(screen.queryByRole("button", { name: t.delete })).toBeNull();
  });

  it("the manager finds Stop showing and Delete on Change this baby, and Delete asks first", async () => {
    family([baby(FOX, "fox", "clay")], "owner");
    const { container } = renderAt(`/babies/${FOX}/change`);
    expect(await screen.findByRole("button", { name: t.hide })).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: t.delete }));
    const box = await screen.findByRole("dialog", {
      name: t.deleteTitle.replace("{baby}", "Fox"),
    });
    // Keep is the filled, easy choice and comes first; Delete for good is the soft red one,
    // beside it in the same row.
    const [keep, del] = within(box).getAllByRole("button");
    expect(keep?.textContent).toBe(t.deleteKeep);
    expect(keep?.className).toContain("btn--primary");
    expect(del?.textContent).toBe(t.deleteConfirm);
    expect(del?.className).toContain("btn--danger");
    expect(keep?.parentElement).toBe(del?.parentElement);
    expect(box.className).toContain("dialog--sheet");
  });
});

describe("Delete on a time's own screen", () => {
  it("coming back keeps Everyone, and Undo puts focus back on that time", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    await addTime(30, 600, FOX);
    await addTime(20, 300, BEAR);
    renderAt("/log");
    const show = await screen.findByRole("group", { name: t.showLegend });
    fireEvent.click(within(show).getByRole("radio", { name: t.everyone }));
    fireEvent.click(await screen.findByRole("link", { name: / 5 minutes$/ }));
    fireEvent.click(await screen.findByRole("button", { name: en.caregivers.entry.delete }));
    const undo = await screen.findByRole("button", { name: en.log.undo });
    // Still Everyone: Bear's time would not show under Fox (the picked baby).
    const again = screen.getByRole("group", { name: t.showLegend });
    expect(within(again).getByRole<HTMLInputElement>("radio", { name: t.everyone }).checked).toBe(
      true,
    );
    fireEvent.click(undo);
    const back = await screen.findByRole("link", { name: / 5 minutes$/ });
    await waitFor(() => {
      expect(document.activeElement).toBe(back);
    });
  });

  it("after Change and its save, Delete still comes back to Everyone", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    await addTime(30, 600, FOX);
    await addTime(20, 300, BEAR);
    renderAt("/log");
    const show = await screen.findByRole("group", { name: t.showLegend });
    fireEvent.click(within(show).getByRole("radio", { name: t.everyone }));
    fireEvent.click(await screen.findByRole("link", { name: / 5 minutes$/ }));
    fireEvent.click(await screen.findByRole("link", { name: en.caregivers.entry.change }));
    fireEvent.click(await screen.findByRole("button", { name: en.addTime.submit }));
    expect(await screen.findByText(en.caregivers.entry.saved)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: en.caregivers.entry.delete }));
    const undo = await screen.findByRole("button", { name: en.log.undo });
    const again = screen.getByRole("group", { name: t.showLegend });
    expect(within(again).getByRole<HTMLInputElement>("radio", { name: t.everyone }).checked).toBe(
      true,
    );
    fireEvent.click(undo);
    const back = await screen.findByRole("link", { name: / 5 minutes$/ });
    await waitFor(() => {
      expect(document.activeElement).toBe(back);
    });
  });

  it("Cancel on Change, then Delete, still comes back to Everyone; Back to the log keeps it", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    await addTime(30, 600, FOX);
    await addTime(20, 300, BEAR);
    renderAt("/log");
    const show = await screen.findByRole("group", { name: t.showLegend });
    fireEvent.click(within(show).getByRole("radio", { name: t.everyone }));
    fireEvent.click(await screen.findByRole("link", { name: / 5 minutes$/ }));
    // Back to the log keeps Everyone.
    fireEvent.click(await screen.findByRole("link", { name: en.caregivers.entry.back }));
    const shown = await screen.findByRole("group", { name: t.showLegend });
    expect(within(shown).getByRole<HTMLInputElement>("radio", { name: t.everyone }).checked).toBe(
      true,
    );
    fireEvent.click(await screen.findByRole("link", { name: / 5 minutes$/ }));
    fireEvent.click(await screen.findByRole("link", { name: en.caregivers.entry.change }));
    fireEvent.click(await screen.findByRole("link", { name: en.editTime.cancel }));
    fireEvent.click(await screen.findByRole("button", { name: en.caregivers.entry.delete }));
    await screen.findByRole("button", { name: en.log.undo });
    const again = screen.getByRole("group", { name: t.showLegend });
    expect(within(again).getByRole<HTMLInputElement>("radio", { name: t.everyone }).checked).toBe(
      true,
    );
  });

  it("an Undo this phone cannot save says so and keeps Undo", async () => {
    family([baby(FOX, "fox", "clay")]);
    const entry = await addTime(30, 600, FOX);
    const sync = await startLogSync();
    renderAt(`/log/entries/${entry.id}`);
    fireEvent.click(await screen.findByRole("button", { name: en.caregivers.entry.delete }));
    const undo = await screen.findByRole("button", { name: en.log.undo });
    vi.spyOn(sync, "restore").mockRejectedValue(new Error("storage full"));
    fireEvent.click(undo);
    expect(await screen.findByText(en.log.undoFailed)).toBeDefined();
    expect(screen.getByRole("button", { name: en.log.undo })).toBeDefined();
  });

  it("Undo of a time not in the times shown puts focus on the heading", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    await addTime(30, 600, FOX);
    const bears = await addTime(20, 300, BEAR);
    // Opened straight from its address: the log comes back on the picked baby, Fox.
    renderAt(`/log/entries/${bears.id}`);
    fireEvent.click(await screen.findByRole("button", { name: en.caregivers.entry.delete }));
    fireEvent.click(await screen.findByRole("button", { name: en.log.undo }));
    const heading = screen.getByRole("heading", { level: 1, name: en.log.title });
    await waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });
    expect(screen.queryByRole("link", { name: / 5 minutes$/ })).toBeNull();
  });

  it("a delete this phone cannot save says so and keeps the time", async () => {
    family([baby(FOX, "fox", "clay")]);
    const entry = await addTime(30, 600, FOX);
    const sync = await startLogSync();
    vi.spyOn(sync, "remove").mockRejectedValue(new Error("storage full"));
    renderAt(`/log/entries/${entry.id}`);
    fireEvent.click(await screen.findByRole("button", { name: en.caregivers.entry.delete }));
    expect(await screen.findByText(en.caregivers.entry.deleteFailed)).toBeDefined();
    expect(
      screen.getByRole("heading", { level: 1, name: en.caregivers.entry.title }),
    ).toBeDefined();
  });
});

describe("each baby's own Getting started answers", () => {
  const answers = { age: "2-4m", born: "28-33", topics: [], going: "some" } as const;

  it("adding a second baby asks Same age and just as early?, then only 2 questions", async () => {
    family([baby(FOX, "fox", "clay")]);
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [] }, "2026-12-21");
    const { container } = renderAt("/babies/new");
    fireEvent.click(await screen.findByRole("button", { name: t.save }));
    expect(
      await screen.findByRole("heading", { level: 1, name: /^Getting started for / }),
    ).toBeDefined();
    const question = screen.getByRole("heading", { level: 2, name: /the same age as Fox/ });
    expect(question).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: en.start.sameAge.yes }));
    expect(screen.getByText("Question 1 of 2")).toBeDefined();
    fireEvent.click(screen.getByRole("checkbox", { name: en.start.topics.none }));
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(screen.getByText("Question 2 of 2")).toBeDefined();
    fireEvent.click(screen.getByRole("radio", { name: en.start.going.choices["going-well"] }));
    fireEvent.click(screen.getByRole("button", { name: /See my plan/ }));
    await screen.findByRole("heading", { level: 1, name: en.plan.title });
    const saved = Object.entries(planStore.get().babyAnswers).filter(([id]) => id !== FOX);
    expect(saved).toHaveLength(1);
    // The age and how early came from Fox, with Fox's week, so the two ages move on together.
    expect(saved[0]?.[1]).toEqual({
      profile: { age: "2-4m", born: "28-33", topics: [], going: "going-well" },
      week: "2026-12-21",
    });
    // Your plan: one line per baby.
    expect(
      await screen.findByRole("heading", { level: 2, name: en.plan.correctedTitleMany }),
    ).toBeDefined();
    expect(screen.getByText("Fox:")).toBeDefined();
  });

  it("No asks all 4 questions", async () => {
    family([baby(FOX, "fox", "clay")]);
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [] });
    renderAt("/babies/new");
    fireEvent.click(await screen.findByRole("button", { name: t.save }));
    fireEvent.click(await screen.findByRole("button", { name: en.start.sameAge.no }));
    expect(screen.getByText("Question 1 of 4")).toBeDefined();
  });

  it("one baby: this phone's own answers become that baby's, with nothing to ask", async () => {
    family([baby(FOX, "fox", "clay")]);
    planStore.saveProfile({ ...answers, topics: [] });
    renderAt("/");
    await waitFor(() => {
      expect(planStore.get().babyAnswers[FOX]?.profile.age).toBe("2-4m");
    });
    expect(planStore.get().profile).toBeNull();
    expect(screen.queryByRole("heading", { name: t.answersWhoseTitle })).toBeNull();
  });

  it("two babies: Home asks whose this phone's answers are, once", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    planStore.saveProfile({ ...answers, topics: [] });
    const { container } = renderAt("/");
    expect(await screen.findByRole("heading", { name: t.answersWhoseTitle })).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
    const group = screen.getByRole("group", { name: t.answersWhoseLegend });
    fireEvent.click(within(group).getByRole("radio", { name: /Bear/ }));
    fireEvent.click(screen.getByRole("button", { name: t.answersGive }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: t.answersWhoseTitle })).toBeNull();
    });
    expect(planStore.get().babyAnswers[BEAR]?.profile.born).toBe("28-33");
    expect(planStore.get().profile).toBeNull();
    expect(planStore.get().pickedBabyId).toBe(BEAR);
  });

  it("answers with no week: Home asks once if the age is still right", async () => {
    family([baby(FOX, "fox", "clay")]);
    localStorage.setItem(
      "tummy-plan",
      JSON.stringify({ babyAnswers: { [FOX]: { profile: answers } }, done: [TIMER_OPENS_AFTER] }),
    );
    planStore.reload();
    renderAt("/");
    expect(
      await screen.findByRole("heading", { name: "Is Fox still 2 to 4 months?" }),
    ).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: t.stillRightYes }));
    await waitFor(() => {
      expect(planStore.get().babyAnswers[FOX]?.week).not.toBeNull();
    });
  });

  it("a deleted baby's answers go from this phone", async () => {
    family([baby(FOX, "fox", "clay")]);
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [] });
    planStore.saveBabyAnswers(BEAR, { ...answers, topics: [] });
    renderAt("/");
    await waitFor(() => {
      expect(Object.keys(planStore.get().babyAnswers)).toEqual([FOX]);
    });
  });
});

describe("each baby's own answers: review fixes", () => {
  const answers = { age: "2-4m", born: "28-33", topics: [], going: "some" } as const;
  const next = () => {
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
  };

  it("changing only the topics keeps the week the age was given; a new age starts this week", async () => {
    family([baby(FOX, "fox", "clay")]);
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [] }, "2026-11-02");
    planStore.pickBaby(FOX);
    renderAt("/getting-started");
    await screen.findByText("Question 1 of 4");
    next();
    next();
    fireEvent.click(screen.getByRole("checkbox", { name: en.start.topics.choices["spit-up"] }));
    next();
    fireEvent.click(screen.getByRole("button", { name: /See my plan/ }));
    await screen.findByRole("heading", { level: 1, name: en.plan.title });
    expect(planStore.get().babyAnswers[FOX]).toEqual({
      profile: { ...answers, topics: ["spit-up"] },
      week: "2026-11-02",
    });
    cleanup();
    renderAt("/getting-started");
    await screen.findByText("Question 1 of 4");
    fireEvent.click(screen.getByRole("radio", { name: en.start.age.choices["4-6m"] }));
    next();
    next();
    next();
    fireEvent.click(screen.getByRole("button", { name: /See my plan/ }));
    await screen.findByRole("heading", { level: 1, name: en.plan.title });
    expect(planStore.get().babyAnswers[FOX]?.week).toBe(weekOf(new Date()));
  });

  it("a server from before baby profiles (404) never wipes the babies' answers", async () => {
    stubApi({
      signedIn: true,
      replies: { "GET /api/babies": [{ status: 404, body: { error: { code: "not_found" } } }] },
    });
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [] });
    planStore.pickBaby(FOX);
    renderAt("/");
    // The babies are not known: the header is the plain account link.
    expect(await screen.findByRole("link", { name: en.account.headerAccount })).toBeDefined();
    await new Promise((r) => setTimeout(r, 50));
    expect(Object.keys(planStore.get().babyAnswers)).toEqual([FOX]);
  });

  it("a family whose last baby was deleted on another phone: its answers and pick go", async () => {
    family([]);
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [] });
    planStore.pickBaby(FOX);
    renderAt("/");
    expect(await screen.findByRole("button", { name: t.headerButtonNoBaby })).toBeDefined();
    await waitFor(() => {
      expect(planStore.get().babyAnswers).toEqual({});
    });
    expect(planStore.get().pickedBabyId).toBeNull();
  });

  it("the answers go to the baby the questions opened for, even if the pick changes meanwhile", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [] }, "2026-12-21");
    planStore.pickBaby(FOX);
    renderAt("/getting-started");
    await screen.findByText("Question 1 of 4");
    act(() => {
      planStore.pickBaby(BEAR);
    });
    next();
    next();
    next();
    fireEvent.click(screen.getByRole("radio", { name: en.start.going.choices["going-well"] }));
    fireEvent.click(screen.getByRole("button", { name: /See my plan/ }));
    await screen.findByRole("heading", { level: 1, name: en.plan.title });
    expect(planStore.get().babyAnswers[FOX]?.profile.going).toBe("going-well");
    expect(planStore.get().babyAnswers[BEAR]).toBeUndefined();
  });

  it("Yes, then Back, then No leaves the age and how early unanswered", async () => {
    family([baby(FOX, "fox", "clay")]);
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [] }, "2026-12-21");
    renderAt("/babies/new");
    fireEvent.click(await screen.findByRole("button", { name: t.save }));
    fireEvent.click(await screen.findByRole("button", { name: en.start.sameAge.yes }));
    expect(screen.getByText("Question 1 of 2")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /Back/ }));
    fireEvent.click(await screen.findByRole("button", { name: en.start.sameAge.no }));
    expect(screen.getByText("Question 1 of 4")).toBeDefined();
    for (const radio of screen.getAllByRole("radio")) {
      expect((radio as HTMLInputElement).checked).toBe(false);
    }
  });

  it("Whose answers: only babies with no answers are offered; when all have some, the old ones can go", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [], going: "crying" });
    planStore.saveProfile({ ...answers, topics: [] });
    renderAt("/");
    const group = await screen.findByRole("group", { name: t.answersWhoseLegend });
    expect(within(group).getAllByRole("radio")).toHaveLength(1);
    expect(within(group).queryByRole("radio", { name: /Fox/ })).toBeNull();
    cleanup();
    planStore.saveBabyAnswers(BEAR, { ...answers, topics: [] });
    renderAt("/");
    expect(await screen.findByText(t.answersAllHave)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: t.answersForget }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: t.answersWhoseTitle })).toBeNull();
    });
    expect(planStore.get().profile).toBeNull();
    // Fox's own answers were never touched.
    expect(planStore.get().babyAnswers[FOX]?.profile.going).toBe("crying");
    expect(
      screen.getAllByText(t.answersForgotten).some((p) => p.getAttribute("role") === "status"),
    ).toBe(true);
    // Undo, while Home is open, brings them back with their week.
    expect(document.activeElement?.textContent).toBe(t.answersUndo);
    fireEvent.click(screen.getByRole("button", { name: t.answersUndoName }));
    await waitFor(() => {
      expect(planStore.get().profile?.age).toBe("2-4m");
    });
    // After Undo, focus goes to the screen's heading.
    await waitFor(() => {
      expect(document.activeElement?.classList.contains("page-heading")).toBe(true);
    });
  });

  it("Undo never replaces answers saved since the old ones were removed", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [] });
    planStore.saveBabyAnswers(BEAR, { ...answers, topics: [] });
    planStore.saveProfile({ ...answers, topics: [] });
    renderAt("/");
    fireEvent.click(await screen.findByRole("button", { name: t.answersForget }));
    const undo = await screen.findByRole("button", { name: t.answersUndoName });
    act(() => {
      planStore.saveProfile({ ...answers, topics: [], going: "crying" });
    });
    fireEvent.click(undo);
    await waitFor(() => {
      expect(
        screen.getAllByText(t.answersNotRestored).some((p) => p.getAttribute("role") === "status"),
      ).toBe(true);
    });
    expect(planStore.get().profile?.going).toBe("crying");
  });

  it("the study's pathway event covers the one plan, and only when it changes", async () => {
    const events: { pathways?: string[] }[] = [];
    setRecorderDepsForTest({
      isDemo: false,
      participantId: () => "1c7f4a3b-6d2e-4f80-9bac-1d2e3f4a5b6c",
      studyEnabled: () => Promise.resolve(true),
      send: () => Promise.resolve("ok"),
      outbox: {
        add: (e) => {
          events.push(e as { pathways?: string[] });
          return Promise.resolve();
        },
        peek: () => Promise.resolve([]),
        remove: () => Promise.resolve(),
        wipe: () => Promise.resolve(),
      },
      now: () => new Date(),
      newId: () => crypto.randomUUID(),
      schedule: () => undefined,
    });
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    planStore.saveBabyAnswers(FOX, { ...answers, topics: ["spit-up"] }, "2026-12-21");
    planStore.pickBaby(BEAR);
    const answer = async () => {
      renderAt("/getting-started");
      await screen.findByText("Question 1 of 4");
      fireEvent.click(screen.getByRole("radio", { name: en.start.age.choices["2-4m"] }));
      next();
      fireEvent.click(screen.getByRole("radio", { name: en.start.born.choices["28-33"] }));
      next();
      fireEvent.click(screen.getByRole("checkbox", { name: en.start.topics.none }));
      next();
      fireEvent.click(screen.getByRole("radio", { name: en.start.going.choices.some }));
      fireEvent.click(screen.getByRole("button", { name: /See my plan/ }));
      await screen.findByRole("heading", { level: 1, name: en.plan.title });
      await waitFor(() => undefined);
      cleanup();
    };
    // Bear's answers add nothing Fox's plan lacked: no event, so the count shows no babies.
    await answer();
    await new Promise((r) => setTimeout(r, 0));
    expect(events).toHaveLength(0);
    // Fox's topic set to none changes the one plan: one event, with the whole plan's tags.
    planStore.pickBaby(FOX);
    await answer();
    await waitFor(() => {
      expect(events).toHaveLength(1);
    });
    expect(events[0]?.pathways).not.toContain("spit-up");
    setRecorderDepsForTest(null);
  });

  it("Not now holds for this visit; the next visit asks again", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    planStore.saveProfile({ ...answers, topics: [] });
    renderAt("/");
    fireEvent.click(await screen.findByRole("button", { name: t.answersNotNow }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: t.answersWhoseTitle })).toBeNull();
    });
    cleanup();
    renderAt("/");
    await screen.findByRole("button", { name: /Fox|Bear/ });
    expect(screen.queryByRole("heading", { name: t.answersWhoseTitle })).toBeNull();
    cleanup();
    resetVisit();
    renderAt("/");
    expect(await screen.findByRole("heading", { name: t.answersWhoseTitle })).toBeDefined();
  });

  it("one baby showing and one hidden: the shown baby takes the answers with nothing to ask", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage", true)]);
    planStore.saveProfile({ ...answers, topics: [] });
    renderAt("/");
    await waitFor(() => {
      expect(planStore.get().babyAnswers[FOX]?.profile.age).toBe("2-4m");
    });
    expect(screen.queryByRole("heading", { name: t.answersWhoseTitle })).toBeNull();
  });

  it("Use for this baby moves focus to the screen's heading", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    planStore.saveProfile({ ...answers, topics: [] });
    renderAt("/");
    fireEvent.click(await screen.findByRole("button", { name: t.answersGive }));
    await waitFor(() => {
      expect(document.activeElement?.classList.contains("page-heading")).toBe(true);
    });
  });

  it("after Not now, Your plan still offers each baby its 4 questions", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    planStore.saveProfile({ ...answers, topics: [] });
    planStore.pickBaby(FOX);
    renderAt("/your-plan");
    expect(await screen.findByRole("link", { name: "Answer 4 questions for Fox" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Answer 4 questions for Bear" })).toBeDefined();
  });

  it("with two babies, Your plan's lines each have their own Change, naming the baby", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [] });
    planStore.saveBabyAnswers(BEAR, { ...answers, topics: [] });
    renderAt("/your-plan");
    fireEvent.click(await screen.findByRole("link", { name: "Change Bear's answers" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Getting started for Bear" }),
    ).toBeDefined();
  });
});

describe("review fixes", () => {
  it("one baby showing and one hidden: the shown baby's totals never include the hidden baby's", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage", true)]);
    await addTime(30, 600, FOX);
    await addTime(20, 300, BEAR);
    const { unmount } = renderAt("/log");
    expect((await screen.findAllByText("1 session, 10 minutes in all")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/2 sessions, 15 minutes in all/)).toBeNull();
    // The hidden baby's times are still there, under Everyone, with their own total.
    const show = screen.getByRole("group", { name: t.showLegend });
    fireEvent.click(within(show).getByRole("radio", { name: t.everyone }));
    expect(await screen.findByText("Bear: 1 session, 5 minutes in all")).toBeDefined();
    unmount();
    // Home and the Timer's short log: Fox's alone too.
    renderAt("/");
    expect(
      await screen.findByText(/1 session of tummy time today, 10 minutes in all/),
    ).toBeDefined();
    cleanup();
    renderAt("/start-tummy-time");
    expect((await screen.findAllByText("1 session, 10 minutes in all")).length).toBeGreaterThan(0);
  });

  it("Change a time keeps a baby that another phone changed while the form was open", async () => {
    family([baby(FOX, "fox", "clay"), baby(BEAR, "bear", "sage")]);
    const entry = await addTime(30, 600, FOX);
    renderAt(`/log/entries/${entry.id}/edit`);
    await screen.findByRole("group", { name: t.forLegend });
    // Another phone moves the time to Bear; it syncs in under the open form.
    const sync = await startLogSync();
    await sync.update(entry.id, {
      startedAt: entry.startedAt,
      durationSeconds: entry.durationSeconds,
      babyId: BEAR,
    });
    logPuts = [];
    fireEvent.change(screen.getByLabelText(en.addTime.minutesLabel), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: en.addTime.submit }));
    // The form's own save (12 minutes) carries no baby: Fox, as the form opened, is never put back.
    await waitFor(() => {
      expect(logPuts.some((p) => p.body.durationSeconds === 720)).toBe(true);
    });
    const formSave = logPuts.find((p) => p.body.durationSeconds === 720);
    expect(formSave?.body.babyId).not.toBe(FOX);
    expect(sync.getState().entries.find((e) => e.id === entry.id)?.babyId).toBe(BEAR);
  });

  it("before the babies have been read once, the header is the plain account link", async () => {
    stubApi({ signedIn: true, replies: { "GET /api/babies": ["network-error", "network-error"] } });
    renderAt("/");
    expect(await screen.findByRole("link", { name: en.account.headerAccount })).toBeDefined();
    expect(screen.queryByRole("button", { name: t.headerButtonNoBaby })).toBeNull();
  });
});
