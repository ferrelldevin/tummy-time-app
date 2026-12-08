import type { Lesson } from "@tummy/shared";
import { describe, expect, it } from "vitest";
import { isOpen, lessonState, nextLesson, progress } from "./path";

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
    ...more,
  };
}

// The demo path's shape: a gate, a second lesson, a choice of two, then one that follows either.
const gate = lesson("gate");
const second = lesson("second", { opensAfter: ["gate"] });
const positions = lesson("positions", { opensAfter: ["second"], branch: "pick" });
const crying = lesson("crying", {
  opensAfter: ["second"],
  branch: "pick",
  pathways: ["core", "crying"],
});
const last = lesson("last", { opensAfter: ["positions", "crying"] });
const path = [gate, second, positions, crying, last];

describe("lesson order", () => {
  it("only the gate is open at the start; the rest say what they wait for", () => {
    expect(path.filter((l) => isOpen(l, [])).map((l) => l.id)).toEqual(["gate"]);
    expect(lessonState(second, path, [])).toEqual({ kind: "locked", after: [gate] });
    expect(lessonState(last, path, [])).toEqual({ kind: "locked", after: [positions, crying] });
  });

  it("finishing a lesson opens the ones that wait for it; a branch says pick one", () => {
    expect(lessonState(second, path, ["gate"])).toEqual({ kind: "open", pickOne: false });
    expect(lessonState(positions, path, ["gate", "second"])).toEqual({
      kind: "open",
      pickOne: true,
    });
  });

  it("either side of the branch opens the last lesson, and the other side becomes an extra", () => {
    const done = ["gate", "second", "crying"];
    expect(isOpen(last, done)).toBe(true);
    expect(lessonState(positions, path, done)).toEqual({ kind: "extra" });
    expect(lessonState(crying, path, done)).toEqual({ kind: "done" });
  });

  it("counts a branch as one step", () => {
    expect(progress(path, [])).toEqual({ done: 0, total: 4 });
    expect(progress(path, ["gate", "second", "positions"])).toEqual({ done: 3, total: 4 });
    expect(progress(path, ["gate", "second", "positions", "crying", "last"])).toEqual({
      done: 4,
      total: 4,
    });
  });

  it("suggests the next open lesson, and at the branch the one that fits the family", () => {
    expect(nextLesson(path, [])?.id).toBe("gate");
    expect(nextLesson(path, ["gate", "second"])?.id).toBe("positions");
    expect(nextLesson(path, ["gate", "second"], new Set(["core", "crying"]))?.id).toBe("crying");
    expect(nextLesson(path, ["gate", "second", "positions"])?.id).toBe("last");
    expect(nextLesson(path, ["gate", "second", "positions", "last"])).toBeUndefined();
  });

  it("given every lesson as the pool, sees a step as done when its other side is outside the list", () => {
    const partial = [gate, second, positions, last];
    expect(nextLesson(partial, ["gate", "second", "crying"], new Set(), path)?.id).toBe("last");
    expect(progress(partial, ["gate", "second", "crying"], path)).toEqual({ done: 3, total: 4 });
  });

  it("never suggests a locked lesson, even when it is first in the list", () => {
    expect(nextLesson([second, gate], [])?.id).toBe("gate");
  });
});
