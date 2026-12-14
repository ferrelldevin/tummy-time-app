import type { Lesson } from "@tummy/shared";
import { describe, expect, it } from "vitest";
import { lessonIndex } from "../content/lessons";
import { ageChoices, bornChoices } from "./corrected-age";
import { isOpen, lessonState, nextLesson, progress } from "./path";
import { planFor } from "./pathways";
import { goingChoices, topicChoices, type Profile, type Topic } from "./store";

function lesson(id: string, more: Partial<Lesson> = {}): Lesson {
  return {
    id,
    title: id,
    goal: "g",
    body: "b",
    steps: [],
    checks: [],
    pathways: ["core"],
    order: 1,
    minutes: 2,
    version: 1,
    status: "placeholder",
    opensAfter: [],
    planned: false,
    ...more,
  };
}

// The shape of the client's lesson map: two lessons open at the start, one that waits for the
// gate, one that waits for BOTH of two lessons, and one planned lesson that is not written yet.
const gate = lesson("gate");
const why = lesson("why");
const begin = lesson("begin", { opensAfter: ["gate"] });
const goodTime = lesson("good-time", { opensAfter: ["gate", "begin"] });
const cues = lesson("cues", { opensAfter: ["good-time"], planned: true });
const positions = lesson("positions", { opensAfter: ["cues", "good-time"] });
const path = [gate, why, begin, goodTime, cues, positions];

describe("lesson order", () => {
  it("only lessons that wait for nothing are open at the start", () => {
    expect(path.filter((l) => isOpen(l, [], path)).map((l) => l.id)).toEqual(["gate", "why"]);
    expect(lessonState(begin, path, [])).toEqual({ kind: "locked", after: [gate] });
  });

  it("a lesson that waits for two stays locked until BOTH are done", () => {
    expect(lessonState(goodTime, path, [])).toEqual({ kind: "locked", after: [gate, begin] });
    // One done: still locked, and it names only the one left to do.
    expect(lessonState(goodTime, path, ["gate"])).toEqual({ kind: "locked", after: [begin] });
    expect(lessonState(goodTime, path, ["gate", "begin"])).toEqual({ kind: "open" });
  });

  it("a planned lesson never opens, even when everything it waits for is done", () => {
    const all = ["gate", "why", "begin", "good-time"];
    expect(isOpen(cues, all, path)).toBe(false);
    expect(lessonState(cues, path, all)).toEqual({ kind: "planned" });
  });

  // ADR 0017 (inferred): a lesson that is not written yet never blocks a written one. In its
  // place, the written lesson waits for what the planned lesson waits for.
  it("a planned lesson does not block the written lesson after it", () => {
    const all = ["gate", "why", "begin", "good-time"];
    expect(isOpen(positions, all, path)).toBe(true);
    expect(lessonState(positions, path, all)).toEqual({ kind: "open" });
  });

  it("a written lesson still blocks, also when it sits behind a planned one", () => {
    // positions waits for cues (planned) and good-time; cues waits for good-time. So until
    // good-time is done, positions is locked and names good-time once, never cues.
    expect(isOpen(positions, ["gate", "begin"], path)).toBe(false);
    expect(lessonState(positions, path, ["gate", "begin"])).toEqual({
      kind: "locked",
      after: [goodTime],
    });
    // Behind two planned lessons in a row, the written lesson under them still counts.
    const stop = lesson("stop", { opensAfter: ["cues"], planned: true });
    const late = lesson("late", { opensAfter: ["stop"] });
    const longer = [...path, stop, late];
    expect(lessonState(late, longer, ["gate", "begin"])).toEqual({
      kind: "locked",
      after: [goodTime],
    });
    expect(lessonState(late, longer, ["gate", "begin", "good-time"])).toEqual({ kind: "open" });
  });

  it("a lesson that waits only for planned lessons with nothing before them is open", () => {
    // On purpose (ADR 0017): no written lesson stands in the way, so it opens. The planned
    // lesson itself still never opens, and is not counted as done.
    const first = lesson("first", { planned: true });
    const after = lesson("after", { opensAfter: ["first"] });
    expect(isOpen(after, [], [first, after])).toBe(true);
    expect(lessonState(after, [first, after], [])).toEqual({ kind: "open" });
    expect(nextLesson([first, after], [], [first, after])).toBe(after);
    expect(lessonState(first, [first, after], [])).toEqual({ kind: "planned" });
    expect(progress([first, after], [])).toEqual({ done: 0, total: 1 });
  });

  it("an ID that names no lesson still keeps a lesson locked, and a loop does not hang", () => {
    const lost = lesson("lost", { opensAfter: ["no-such-lesson"] });
    expect(isOpen(lost, [], [lost])).toBe(false);
    const a = lesson("a", { opensAfter: ["b"], planned: true });
    const b = lesson("b", { opensAfter: ["a"], planned: true });
    const c = lesson("c", { opensAfter: ["a"] });
    expect(isOpen(c, [], [a, b, c])).toBe(true);
  });

  it("a lesson already done shows as done, whatever it waits for", () => {
    expect(lessonState(positions, path, ["positions"])).toEqual({ kind: "done" });
  });

  it("counts written lessons only", () => {
    expect(progress(path, [])).toEqual({ done: 0, total: 5 });
    expect(progress(path, ["gate", "why"])).toEqual({ done: 2, total: 5 });
  });

  it("suggests the first open lesson not done yet, in list order", () => {
    expect(nextLesson(path, [], path)?.id).toBe("gate");
    expect(nextLesson(path, ["gate"], path)?.id).toBe("why");
    expect(nextLesson(path, ["gate", "why"], path)?.id).toBe("begin");
    expect(nextLesson(path, ["gate", "why", "begin"], path)?.id).toBe("good-time");
    // The planned lesson is skipped; the written one after it is next (ADR 0017).
    expect(nextLesson(path, ["gate", "why", "begin", "good-time"], path)?.id).toBe("positions");
    expect(
      nextLesson(path, ["gate", "why", "begin", "good-time", "positions"], path),
    ).toBeUndefined();
  });

  it("never suggests a locked lesson, even when it is first in the list", () => {
    expect(nextLesson([begin, gate], [], path)?.id).toBe("gate");
  });

  it("reads planned lessons from every lesson, not just the list it is given", () => {
    // A plan without the planned lesson in it still lets positions open after good-time.
    const plan = [gate, begin, goodTime, positions];
    expect(nextLesson(plan, ["gate", "begin", "good-time"], path)?.id).toBe("positions");
  });
});

/** The real lesson files (ADR 0017): the three written lessons that sat behind planned ones. */
describe("the client's map, read with ADR 0017", () => {
  const all = lessonIndex.lessons;
  const byId = (id: string) => {
    const found = all.find((l) => l.id === id);
    if (!found) throw new Error(`no lesson ${id}`);
    return found;
  };
  const written = all.filter((l) => !l.planned).map((l) => l.id);

  it.each(["positions-to-try", "when-baby-cries", "tubes-and-oxygen"])(
    "%s waits for at least one written lesson, and for no planned one",
    (id) => {
      const state = lessonState(byId(id), all, []);
      expect(state.kind).toBe("locked");
      if (state.kind !== "locked") return;
      expect(state.after.length).toBeGreaterThan(0);
      expect(state.after.filter((l) => l.planned)).toEqual([]);
    },
  );

  it.each([
    // 3b: 2d and 2e are planned and wait for 2c; 3a is written.
    ["positions-to-try", ["when-and-how-long", "safe-setup"]],
    // 4a: 2e (planned, back to 2c) and 3c (planned, back to 3b).
    ["when-baby-cries", ["when-and-how-long", "positions-to-try"]],
    // 4e: 3d (planned: 2a and 3c, back to 3b) and 4c (planned: 2e, back to 2c, and 3c).
    ["tubes-and-oxygen", ["different-starting-points", "when-and-how-long", "positions-to-try"]],
  ])("%s opens once its written lessons are done: %j", (id, lessonsBefore) => {
    expect(lessonState(byId(id), all, []).kind).toBe("locked");
    // Exactly these: open with all of them done, locked with any one missing.
    expect(isOpen(byId(id), lessonsBefore, all)).toBe(true);
    for (const missing of lessonsBefore) {
      const rest = lessonsBefore.filter((x) => x !== missing);
      expect(isOpen(byId(id), rest, all), `${id} without ${missing}`).toBe(false);
      const state = lessonState(byId(id), all, rest);
      expect(state.kind === "locked" ? state.after.map((l) => l.id) : [], id).toEqual([missing]);
    }
  });

  // Home (NextLessonCard) names what each locked plan lesson waits for. With every possible set
  // of Getting started answers, once everything open in the plan is done, each lesson still
  // locked waits for at least one written lesson, never only for a lesson not written yet.
  it("with any answers, a plan lesson still locked at the end waits only for written lessons, none open in the plan", () => {
    const profiles: Profile[] = [];
    const topicSets = topicChoices.reduce<Topic[][]>(
      (sets, t) => [...sets, ...sets.map((set) => [...set, t])],
      [[]],
    );
    for (const age of ageChoices)
      for (const born of bornChoices)
        for (const topics of topicSets)
          for (const going of goingChoices) profiles.push({ age, born, topics, going });
    let lockedSeen = 0;
    for (const profile of profiles) {
      const plan = planFor(profile, all);
      const done: string[] = [];
      for (let next = nextLesson(plan, done, all); next; next = nextLesson(plan, done, all)) {
        done.push(next.id);
      }
      for (const l of plan) {
        const state = lessonState(l, all, done);
        if (state.kind !== "locked") continue;
        lockedSeen += 1;
        expect(state.after.length, l.id).toBeGreaterThan(0);
        expect(
          state.after.filter((x) => x.planned).map((x) => x.id),
          l.id,
        ).toEqual([]);
        expect(
          state.after.filter((x) => plan.includes(x) && lessonState(x, all, done).kind === "open"),
          l.id,
        ).toEqual([]);
      }
    }
    // The on-time equipment plan is one such case, so the check is not empty.
    expect(lockedSeen).toBeGreaterThan(0);
  });

  it("every written lesson can be reached by finishing open lessons, and no planned one opens", () => {
    const done: string[] = [];
    for (let next = nextLesson(all, done, all); next; next = nextLesson(all, done, all)) {
      done.push(next.id);
    }
    expect([...done].sort()).toEqual([...written].sort());
    for (const l of all.filter((x) => x.planned)) {
      expect(isOpen(l, written, all), l.id).toBe(false);
      expect(lessonState(l, all, written)).toEqual({ kind: "planned" });
    }
  });
});
