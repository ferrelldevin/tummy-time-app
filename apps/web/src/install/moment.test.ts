import { afterEach, describe, expect, it, vi } from "vitest";
import { timer } from "../log/timer";
import { planStore } from "../plan/store";
import { watchForMoment } from "./moment";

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

describe("the moment for the install card: something done during this visit", () => {
  it("never at the start, even with lessons done on an earlier visit", () => {
    planStore.markDone(EARLIER);
    const onMoment = vi.fn();
    stop = watchForMoment(onMoment);
    // Saving the same lesson again is not new.
    planStore.markDone(EARLIER);
    expect(onMoment).not.toHaveBeenCalled();
  });

  it("a lesson finished during this visit", () => {
    planStore.markDone(EARLIER);
    const onMoment = vi.fn();
    stop = watchForMoment(onMoment);
    planStore.markDone(NOW);
    expect(onMoment).toHaveBeenCalledTimes(1);
  });

  it("a tummy time timed during this visit: started, then stopped, not only started", () => {
    const onMoment = vi.fn();
    stop = watchForMoment(onMoment);
    timer.start(1_000);
    expect(onMoment).not.toHaveBeenCalled();
    timer.stop(61_000);
    expect(onMoment).toHaveBeenCalledTimes(1);
  });

  it("a timer already running when watching starts counts once it stops", () => {
    timer.start(1_000);
    const onMoment = vi.fn();
    stop = watchForMoment(onMoment);
    timer.stop(2_000);
    expect(onMoment).toHaveBeenCalledTimes(1);
  });

  it("stores nothing", () => {
    const keys = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
    const before = keys();
    const onMoment = vi.fn();
    stop = watchForMoment(onMoment);
    timer.start(1_000);
    timer.stop(2_000);
    expect(onMoment).toHaveBeenCalled();
    expect(keys()).toEqual(before);
    expect(sessionStorage.length).toBe(0);
  });

  it("stops watching when asked", () => {
    const onMoment = vi.fn();
    stop = watchForMoment(onMoment);
    stop();
    stop = null;
    planStore.markDone(NOW);
    timer.start(1_000);
    timer.stop(2_000);
    expect(onMoment).not.toHaveBeenCalled();
  });
});
