import { beforeEach, describe, expect, it } from "vitest";
import {
  DEMO_UPDATE_KEY,
  isScreenPath,
  loadNoted,
  rememberScreen,
  SCREEN_KEEP_MS,
  saveNoted,
  sessionStore,
  takeScreen,
} from "./demo-session";
import { BACK_OFF_MS } from "./demo-version";

/** What the demo's version check keeps in sessionStorage across its own reload. */

const T = 1_800_000_000_000;

beforeEach(() => {
  window.sessionStorage.clear();
});

function store(): Storage {
  const s = sessionStore();
  if (s === null) throw new Error("jsdom has sessionStorage");
  return s;
}

describe("the screen kept across the check's reload", () => {
  it("comes back once, right after the reload", () => {
    rememberScreen(store(), "/lessons/safe-sleep?step=2", T);
    expect(takeScreen(store(), T + 1500)).toBe("/lessons/safe-sleep?step=2");
    expect(takeScreen(store(), T + 1600)).toBeNull();
  });

  it("is ignored when it is old, so a later start still opens Home", () => {
    rememberScreen(store(), "/log", T);
    expect(takeScreen(store(), T + SCREEN_KEEP_MS + 1)).toBeNull();
    expect(window.sessionStorage.getItem(DEMO_UPDATE_KEY)).not.toContain("/log");
  });

  it("is only ever an address inside the app", () => {
    expect(isScreenPath("/when-to-call")).toBe(true);
    for (const bad of [
      "//other.example/x",
      "https://other.example/",
      "lessons",
      "/a\\b",
      7,
      null,
    ]) {
      expect(isScreenPath(bad)).toBe(false);
    }
    rememberScreen(store(), "//other.example/x", T);
    expect(takeScreen(store(), T)).toBeNull();
  });

  it("survives a damaged record without breaking the start", () => {
    window.sessionStorage.setItem(DEMO_UPDATE_KEY, "{not json");
    expect(takeScreen(store(), T)).toBeNull();
    window.sessionStorage.setItem(DEMO_UPDATE_KEY, JSON.stringify({ screen: null }));
    expect(takeScreen(store(), T)).toBeNull();
    expect(loadNoted(store(), T)).toEqual({});
  });
});

describe("the back-off record", () => {
  it("keeps builds for 10 minutes, beside the kept screen", () => {
    saveNoted(store(), { a: T, b: T - BACK_OFF_MS - 1 });
    rememberScreen(store(), "/log", T);
    expect(loadNoted(store(), T + 1000)).toEqual({ a: T });
    expect(takeScreen(store(), T + 1000)).toBe("/log");
    expect(loadNoted(store(), T + 1000)).toEqual({ a: T });
  });
});
