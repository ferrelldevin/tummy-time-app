import { act, cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { planStore } from "../plan/store";
import { en } from "../strings/en";
import { stubApi } from "../test/api-stub";
import { axeViolations } from "../test/axe";

/**
 * The demo lesson path (ADR 0013), with the real lesson files: What Is Tummy Time? first, then
 * When and how long, then a choice of Positions to try or When your baby fusses, then Fitting it
 * into the day.
 */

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
  vi.unstubAllGlobals();
});

const crying = { age: "2-4m", born: "on-time", topics: [], going: "crying" } as const;

/** The plan list on Lessons, each row's text in order. */
async function planRows() {
  const heading = await screen.findByRole("heading", { level: 2, name: en.lessons.yourPlan });
  const section = heading.closest("section") ?? document.body;
  return within(section)
    .getAllByRole("listitem")
    .map((li) => li.textContent);
}

describe("the demo lesson path", () => {
  it("opens with only the safety lesson; the rest say what opens them, and are not links", async () => {
    act(() => {
      planStore.saveProfile({ ...crying, topics: [] });
    });
    const { container } = renderAt("/lessons");
    const rows = await planRows();
    expect(rows.slice(0, 5)).toEqual([
      expect.stringContaining("What Is Tummy Time?"),
      expect.stringContaining("Opens after What Is Tummy Time?"),
      expect.stringContaining("Opens after When and how long"),
      expect.stringContaining("Opens after When and how long"),
      expect.stringContaining("Opens after Positions to try or When your baby fusses"),
    ]);
    expect(screen.queryByRole("link", { name: /When and how long/ })).toBeNull();
    expect(screen.getByText("0 of 4 lessons done")).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("finishing lessons opens the next ones, and the choice counts once", async () => {
    act(() => {
      planStore.saveProfile({ ...crying, topics: [] });
      planStore.markDone("what-counts-as-tummy-time");
      planStore.markDone("when-and-how-long");
    });
    renderAt("/lessons");
    const rows = await planRows();
    expect(rows[2]).toContain(en.lessons.pickOneTag);
    expect(rows[3]).toContain(en.lessons.pickOneTag);
    expect(screen.getByText("2 of 4 lessons done")).toBeDefined();
    cleanup();

    act(() => {
      planStore.markDone("when-baby-cries");
    });
    renderAt("/lessons");
    const after = await planRows();
    // The other side of the choice stays open as an extra; the last lesson is open.
    expect(after[2]).toContain(en.lessons.extraTag);
    expect(after[4]).not.toContain("Opens after");
    expect(screen.getByText("3 of 4 lessons done")).toBeDefined();
  });

  it("at the choice, Home suggests the crying lesson to a family whose baby cries", async () => {
    act(() => {
      planStore.saveProfile({ ...crying, topics: [] });
      planStore.markDone("what-counts-as-tummy-time");
      planStore.markDone("when-and-how-long");
    });
    renderAt("/");
    const card = await screen.findByRole("heading", { level: 2, name: en.home.nextTitle });
    expect((card.closest("section") ?? document.body).textContent).toContain(
      "When your baby fusses",
    );
  });

  it("a locked lesson opened by its address says what opens it, and links to the lesson to do now", async () => {
    const { container } = renderAt("/lessons/fit-it-into-your-day");
    await screen.findByRole("heading", { level: 1, name: "Fitting it into the day" });
    expect(
      screen.getByText(
        "It opens after you finish Positions to try or When your baby fusses. Each lesson builds on the one before.",
      ),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Start with What Is Tummy Time?" }).getAttribute("href"),
    ).toBe("/lessons/what-counts-as-tummy-time");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("Next points only at open lessons: none before the gate is done, then the lesson it opens", async () => {
    act(() => {
      planStore.saveProfile({ ...crying, topics: [] });
    });
    renderAt("/lessons/what-counts-as-tummy-time?step=finish");
    const finish = await screen.findByRole("button", { name: en.guided.finish });
    expect(screen.queryByRole("link", { name: new RegExp(`^${en.lessons.next}`) })).toBeNull();
    act(() => {
      finish.click();
    });
    expect(
      await screen.findByRole("link", { name: `${en.lessons.next}: When and how long` }),
    ).toBeDefined();
  });

  it("after one side of the choice, Next is the lesson it opens, not the other side", async () => {
    act(() => {
      planStore.markDone("what-counts-as-tummy-time");
      planStore.markDone("when-and-how-long");
      planStore.markDone("positions-to-try");
    });
    renderAt("/lessons/positions-to-try?step=finish");
    expect(
      await screen.findByRole("link", { name: `${en.lessons.next}: Fitting it into the day` }),
    ).toBeDefined();
  });

  it("a lesson already done stays open, even if the path now puts it later", async () => {
    act(() => {
      planStore.markDone("when-baby-cries");
    });
    renderAt("/lessons/when-baby-cries");
    expect(
      await screen.findByRole("heading", { level: 1, name: "When your baby fusses" }),
    ).toBeDefined();
    expect(screen.queryByText(en.lessons.lockedTitle)).toBeNull();
  });
});
