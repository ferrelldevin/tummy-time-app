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
 * say "Not written yet", and never block a written lesson (ADR 0017): in its place, the written
 * lesson waits for what the planned one waits for. The demo slice: 1a and 1b open at the start,
 * 1c and 3a open after 1a, 2c opens after both 1a and 1c, and 4b opens after 2c.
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
    expect(screen.getByText("0 of 10 lessons done")).toBeDefined();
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
    expect(screen.getByText("2 of 10 lessons done")).toBeDefined();
  });

  it("the crying lesson names only written lessons it waits for, and Home suggests an open one", async () => {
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
    // 4a waits for 2e and 3c, which are not written yet. In their place it waits for what they
    // wait for: 2c (behind 2e and 2d) and 3b (behind 3c). It never names a lesson nobody can do.
    const cryingRow = rows.find((r) => r.includes("When Your Baby Cries"));
    expect(cryingRow).toContain(
      "Opens after Choosing a Good Time for Tummy Time and Different Ways to Do Tummy Time",
    );
    expect(cryingRow).not.toContain("Recognizing Cues");
    expect(cryingRow).not.toContain("Comfort and Movement");
  });

  it("a written lesson behind lessons not written yet opens once the written ones are done", async () => {
    act(() => {
      planStore.saveProfile(crying);
      for (const id of ["what-counts-as-tummy-time", "when-to-begin", "when-and-how-long"]) {
        planStore.markDone(id);
      }
    });
    const first = renderAt("/lessons/positions-to-try");
    // 3a is still to do: locked, and it names 3a only (2d and 2e are not written).
    expect(
      await screen.findByText(
        "It opens after you finish Choosing a Safe Tummy-Time Environment. Each lesson builds on the ones before.",
      ),
    ).toBeDefined();
    first.unmount();
    act(() => {
      planStore.markDone("safe-setup");
    });
    const { container } = renderAt("/lessons/positions-to-try");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Different Ways to Do Tummy Time" }),
    ).toBeDefined();
    expect(screen.queryByText(en.lessons.lockedTitle)).toBeNull();
    expect(screen.getByText("Step 1 of", { exact: false })).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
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

  it("finishing every lesson that opens now finishes the whole plan: no written lesson is stuck behind one not written yet", async () => {
    const profile: Profile = { age: "2-4m", born: "on-time", topics: [], going: "some" };
    const all = lessonIndex.lessons;
    const plan = planFor(profile, all);
    const done: string[] = [];
    act(() => {
      planStore.saveProfile(profile);
    });
    // Finish everything that opens, until nothing more does.
    for (let next = plan.find((l) => !done.includes(l.id) && isOpen(l, done, all)); next;) {
      const id = next.id;
      done.push(id);
      act(() => {
        planStore.markDone(id);
      });
      next = plan.find((l) => !done.includes(l.id) && isOpen(l, done, all));
    }
    // Before ADR 0017, 3b and 4a stayed locked here behind 2d, 2e and 3c.
    expect(done).toContain("positions-to-try");
    expect(done).toContain("when-baby-cries");
    expect(plan.filter((l) => !l.planned).length).toBe(done.length);
    renderAt("/");
    const card = await screen.findByRole("heading", { level: 2, name: en.home.nextTitle });
    expect((card.closest("section") ?? document.body).textContent).toContain(en.home.allDone);
  });

  /** Born on time, with the equipment topic, every lesson that opens finished. */
  const onTimeEquipment: Profile = {
    age: "2-4m",
    born: "on-time",
    topics: ["equipment"],
    going: "some",
  };
  function finishEverythingOpen(profile: Profile): string[] {
    const all = lessonIndex.lessons;
    const plan = planFor(profile, all);
    const done: string[] = [];
    act(() => {
      planStore.saveProfile(profile);
    });
    for (let next = plan.find((l) => !done.includes(l.id) && isOpen(l, done, all)); next;) {
      const id = next.id;
      done.push(id);
      act(() => {
        planStore.markDone(id);
      });
      next = plan.find((l) => !done.includes(l.id) && isOpen(l, done, all));
    }
    return done;
  }

  it("when every open lesson is done but one still waits, Home says which lesson it waits for, not that it is still being written", async () => {
    // 4e is in this plan, and it waits for 2a, a written lesson for babies born early that is
    // not in this plan. 4e is written too, so "still being written" would not be true.
    const all = lessonIndex.lessons;
    const plan = planFor(onTimeEquipment, all);
    expect(plan.map((l) => l.id)).toContain("tubes-and-oxygen");
    expect(plan.map((l) => l.id)).not.toContain("different-starting-points");
    const done = finishEverythingOpen(onTimeEquipment);
    expect(done).not.toContain("tubes-and-oxygen");
    renderAt("/");
    const card = await screen.findByRole("heading", { level: 2, name: en.home.nextTitle });
    const section = card.closest("section") ?? document.body;
    const text = section.textContent;
    expect(text).toContain(en.home.moreComing);
    expect(text).not.toContain("still being written");
    expect(text).not.toContain(en.home.allDone);
    // One locked plan lesson, named, with the lesson it opens after.
    const waiting = within(section).getAllByRole("listitem");
    expect(waiting.map((li) => li.textContent)).toEqual([
      "Tummy Time for Preterm Infants With Medical or Motor Considerations" +
        "Opens after Why Preterm Infants May Have Different Starting Points",
    ]);
    const link = within(section).getByRole("link", {
      name: "Why Preterm Infants May Have Different Starting Points",
    });
    expect(link.getAttribute("href")).toBe("/lessons/different-starting-points");
    expect(await axeViolations(section)).toEqual([]);
  });

  it("the lesson Home names opens from its link, so the family can go on", async () => {
    finishEverythingOpen(onTimeEquipment);
    renderAt("/");
    const card = await screen.findByRole("heading", { level: 2, name: en.home.nextTitle });
    const section = card.closest("section") ?? document.body;
    act(() => {
      within(section)
        .getByRole("link", { name: "Why Preterm Infants May Have Different Starting Points" })
        .click();
    });
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Why Preterm Infants May Have Different Starting Points",
      }),
    ).toBeDefined();
    expect(screen.queryByText(en.lessons.lockedTitle)).toBeNull();
  });
});
