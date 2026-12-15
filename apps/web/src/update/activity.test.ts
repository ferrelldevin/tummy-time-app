import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { activityCount, noteActivity, resetActivity, watchActivity } from "./activity";
import { demoScreenShown } from "./updates";

beforeEach(() => {
  watchActivity();
});
afterEach(() => {
  resetActivity();
});

describe("counting use, for the demo's version check", () => {
  it("starts at nothing", () => {
    expect(activityCount()).toBe(0);
  });

  it("counts a tap, a key press and typing", () => {
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    document.body.dispatchEvent(new Event("keydown", { bubbles: true }));
    document.body.dispatchEvent(new Event("input", { bubbles: true }));
    expect(activityCount()).toBe(3);
  });

  it("counts what the page reports itself", () => {
    noteActivity();
    expect(activityCount()).toBe(1);
  });

  it("counts a move to another screen, but not the first screen shown or the same one again", () => {
    demoScreenShown("/");
    expect(activityCount()).toBe(0);
    demoScreenShown("/");
    expect(activityCount()).toBe(0);
    demoScreenShown("/lessons");
    expect(activityCount()).toBe(1);
  });

  it("stops counting once reset", () => {
    resetActivity();
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(activityCount()).toBe(0);
  });
});
