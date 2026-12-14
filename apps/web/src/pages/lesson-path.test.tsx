import { act, cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { lessonIndex } from "../content/lessons";
import { isOpen } from "../plan/path";
import { planFor } from "../plan/pathways";
import { planStore, type Profile } from "../plan/store";
import { en } from "../strings/en";
import { stubApi } from "../test/api-stub";
import { axeViolations } from "../test/axe";

/**
 * The lesson path from the client's lesson map (ADR 0013), with the real lesson files. A lesson
 * opens when ALL the lessons it waits for are done. Lessons in her map that are not written yet
 * say "Not written yet". The demo slice: 1a and 1b open at the start, 1c and 3a open after 1a, 2c
 * opens after both 1a and 1c, and 4b opens after 2c.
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

const crying: Profile = { age: "2-4m", born: "on-time", topics: [], going: "crying" };

/** The plan list on Lessons, each row's text in order. */
async function planRows() {
  const heading = await screen.findByRole("heading", { level: 2, name: en.lessons.yourPlan });
  const section = heading.closest("section") ?? document.body;
  return within(section)
    .getAllByRole("listitem")
    .map((li) => li.textContent);
}

describe("the lesson path from the client's map", () => {
  it("opens with the lessons that wait for nothing; the rest say what opens them, and are not links", async () => {
    act(() => {
      planStore.saveProfile(crying);
    });
    const { container } = renderAt("/lessons");
    const rows = await planRows();
    expect(rows.slice(0, 5)).toEqual([
      expect.stringContaining("What Is Tummy Time?"),
      expect.stringContaining("Why Tummy Time Matters"),
      expect.stringContaining("Opens after What Is Tummy Time?"),
      expect.stringContaining("Opens after What Is Tummy Time? and When Should Tummy Time Begin?"),
      expect.stringContaining(en.lessons.comingSoon),
    ]);
    expect(rows[0]).toContain("1a");
    expect(screen.queryByRole("link", { name: /When Should Tummy Time Begin/ })).toBeNull();
    // Written lessons only: planned ones are not counted yet.
    expect(screen.getByText("0 of 8 lessons done")).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("a lesson that waits for two opens only when both are done", async () => {
    act(() => {
      planStore.saveProfile(crying);
      planStore.markDone("what-counts-as-tummy-time");
    });
    renderAt("/lessons");
    const rows = await planRows();
    // 1c is open now; 2c still waits, and names only the lesson left to do.
    expect(rows[2]).not.toContain("Opens after");
    expect(rows[3]).toContain("Opens after When Should Tummy Time Begin?");
    expect(rows[3]).not.toContain("What Is Tummy Time? and");
    cleanup();

    act(() => {
      planStore.markDone("when-to-begin");
    });
    renderAt("/lessons");
    const after = await planRows();
    expect(after[3]).not.toContain("Opens after");
    expect(screen.getByText("2 of 8 lessons done")).toBeDefined();
  });

  it("the crying lesson waits for lessons not written yet, and Home suggests an open one", async () => {
    act(() => {
      planStore.saveProfile(crying);
      planStore.markDone("what-counts-as-tummy-time");
    });
    renderAt("/");
    const card = await screen.findByRole("heading", { level: 2, name: en.home.nextTitle });
    expect((card.closest("section") ?? document.body).textContent).toContain(
      "Why Tummy Time Matters",
    );
    cleanup();
    renderAt("/lessons");
    const rows = await planRows();
    expect(rows.find((r) => r.includes("When Your Baby Cries"))).toContain(
      "Opens after Recognizing Cues to Pause or Stop and Comfort and Movement on the Tummy",
    );
  });

  it("a locked lesson opened by its address names every lesson it waits for, and links to the lesson to do now", async () => {
    const { container } = renderAt("/lessons/when-and-how-long");
    await screen.findByRole("heading", {
      level: 1,
      name: "Choosing a Good Time for Tummy Time",
    });
    expect(
      screen.getByText(
        "It opens after you finish What Is Tummy Time? and When Should Tummy Time Begin?. Each lesson builds on the ones before.",
      ),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Start with What Is Tummy Time?" }).getAttribute("href"),
    ).toBe("/lessons/what-counts-as-tummy-time");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("a planned lesson opened by its address says it is coming soon", async () => {
    act(() => {
      planStore.saveProfile(crying);
    });
    renderAt("/lessons/cues-ready-to-play");
    await screen.findByRole("heading", {
      level: 1,
      name: "Recognizing Cues That Your Infant Is Ready to Play",
    });
    expect(screen.getByText(en.lessons.plannedBody)).toBeDefined();
    expect(screen.getByRole("link", { name: "Start with What Is Tummy Time?" })).toBeDefined();
  });

  it("Next points only at open lessons: after the gate, the next open one in the plan", async () => {
    act(() => {
      planStore.saveProfile(crying);
    });
    renderAt("/lessons/what-counts-as-tummy-time?step=finish");
    const finish = await screen.findByRole("button", { name: en.guided.finish });
    expect(
      screen.queryByRole("link", { name: `${en.lessons.next}: When Should Tummy Time Begin?` }),
    ).toBeNull();
    act(() => {
      finish.click();
    });
    expect(
      await screen.findByRole("link", { name: `${en.lessons.next}: Why Tummy Time Matters` }),
    ).toBeDefined();
  });

  it("a lesson already done stays open, even if the path now puts it later", async () => {
    act(() => {
      planStore.markDone("when-baby-cries");
    });
    renderAt("/lessons/when-baby-cries");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "When Your Baby Cries or Resists Tummy Time",
      }),
    ).toBeDefined();
    expect(screen.queryByText(en.lessons.lockedTitle)).toBeNull();
  });

  it("when every open lesson is done but some wait for lessons not written yet, Home says more are coming, not finished", async () => {
    const profile: Profile = { age: "2-4m", born: "on-time", topics: [], going: "some" };
    const plan = planFor(profile, lessonIndex.lessons);
    const done: string[] = [];
    act(() => {
      planStore.saveProfile(profile);
    });
    // Finish everything that opens, until nothing more does.
    for (let next = plan.find((l) => !done.includes(l.id) && isOpen(l, done)); next;) {
      const id = next.id;
      done.push(id);
      act(() => {
        planStore.markDone(id);
      });
      next = plan.find((l) => !done.includes(l.id) && isOpen(l, done));
    }
    // The real map today leaves written lessons behind ones not written yet.
    expect(plan.filter((l) => !l.planned).length).toBeGreaterThan(done.length);
    renderAt("/");
    const card = await screen.findByRole("heading", { level: 2, name: en.home.nextTitle });
    const text = (card.closest("section") ?? document.body).textContent;
    expect(text).toContain(en.home.moreComing);
    expect(text).not.toContain(en.home.allDone);
  });
});
