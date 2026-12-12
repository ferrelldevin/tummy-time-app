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
    expect(path.filter((l) => isOpen(l, [])).map((l) => l.id)).toEqual(["gate", "why"]);
    expect(lessonState(begin, path, [])).toEqual({ kind: "locked", after: [gate] });
  });

  it("a lesson that waits for two stays locked until BOTH are done", () => {
    expect(lessonState(goodTime, path, [])).toEqual({ kind: "locked", after: [gate, begin] });
    // One done: still locked, and it names only the one left to do.
    expect(lessonState(goodTime, path, ["gate"])).toEqual({ kind: "locked", after: [begin] });
    expect(lessonState(goodTime, path, ["gate", "begin"])).toEqual({ kind: "open" });
  });

  it("a planned lesson never opens, and the lessons after it stay locked", () => {
    const all = ["gate", "why", "begin", "good-time"];
    expect(isOpen(cues, all)).toBe(false);
    expect(lessonState(cues, path, all)).toEqual({ kind: "planned" });
    expect(lessonState(positions, path, all)).toEqual({ kind: "locked", after: [cues] });
  });

  it("a lesson already done shows as done, whatever it waits for", () => {
    expect(lessonState(positions, path, ["positions"])).toEqual({ kind: "done" });
  });

  it("counts written lessons only", () => {
    expect(progress(path, [])).toEqual({ done: 0, total: 5 });
    expect(progress(path, ["gate", "why"])).toEqual({ done: 2, total: 5 });
  });

  it("suggests the first open lesson not done yet, in list order", () => {
    expect(nextLesson(path, [])?.id).toBe("gate");
    expect(nextLesson(path, ["gate"])?.id).toBe("why");
    expect(nextLesson(path, ["gate", "why"])?.id).toBe("begin");
    expect(nextLesson(path, ["gate", "why", "begin"])?.id).toBe("good-time");
    // Only a planned lesson and one waiting on it are left.
    expect(nextLesson(path, ["gate", "why", "begin", "good-time"])).toBeUndefined();
  });

  it("never suggests a locked lesson, even when it is first in the list", () => {
    expect(nextLesson([begin, gate], [])?.id).toBe("gate");
  });
});
