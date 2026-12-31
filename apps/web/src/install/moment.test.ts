import { afterEach, describe, expect, it, vi } from "vitest";
import { timer } from "../log/timer";
import { planStore } from "../plan/store";
import { watchForFirstLesson } from "./moment";

// Made-up lesson IDs.
const EARLIER = "sample-lesson-a";
const NOW = "sample-lesson-b";

let stop: (() => void) | null = null;

afterEach(() => {
  stop?.();
  stop = null;
  timer.stop(Date.now());
  planStore.clear();
});

describe("when the install card may come: once the first lesson is done", () => {
  it("at once, when a lesson was done on an earlier visit", () => {
    planStore.markDone(EARLIER);
    const onReady = vi.fn();
    stop = watchForFirstLesson(onReady);
    expect(onReady).toHaveBeenCalled();
  });

  it("not before any lesson is done, then when the first one is", () => {
    const onReady = vi.fn();
    stop = watchForFirstLesson(onReady);
    expect(onReady).not.toHaveBeenCalled();
    planStore.markDone(NOW);
    expect(onReady).toHaveBeenCalled();
  });

  it("a tummy time timed is not the trigger any more", () => {
    const onReady = vi.fn();
    stop = watchForFirstLesson(onReady);
    timer.start(1_000);
    timer.stop(61_000);
    expect(onReady).not.toHaveBeenCalled();
  });

  it("stores nothing, also when it fires", () => {
    planStore.markDone(EARLIER);
    const keys = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
    const before = keys();
    const onReady = vi.fn();
    stop = watchForFirstLesson(onReady);
    expect(onReady).toHaveBeenCalled();
    expect(keys()).toEqual(before);
    expect(sessionStorage.length).toBe(0);
  });

  it("stops watching when asked", () => {
    const onReady = vi.fn();
    stop = watchForFirstLesson(onReady);
    stop();
    stop = null;
    planStore.markDone(NOW);
    expect(onReady).not.toHaveBeenCalled();
  });
});
