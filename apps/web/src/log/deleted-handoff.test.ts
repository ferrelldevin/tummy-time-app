import { describe, expect, it } from "vitest";
import type { LocalEntry } from "./store";
import {
  handOverDeleted,
  handOverSaved,
  HANDOFF_MS,
  takeDeleted,
  takeSaved,
} from "./deleted-handoff";
import { returnToLog } from "./return-to-log";

const entry = { id: "a" } as LocalEntry;

describe("the deleted time handed to the log", () => {
  it("is taken once", () => {
    handOverDeleted(entry, 1000);
    expect(takeDeleted(1500)).toBe(entry);
    expect(takeDeleted(1600)).toBeNull();
  });

  it("is dropped if the log did not take it right away", () => {
    handOverDeleted(entry, 1000);
    expect(takeDeleted(1000 + HANDOFF_MS + 1)).toBeNull();
  });
});

describe("a change saved, handed back to the time's own screen", () => {
  it("is taken once, only for that time, and only right away", () => {
    handOverSaved("a", 1000);
    expect(takeSaved("a", 1100)).toBe(true);
    expect(takeSaved("a", 1200)).toBe(false);
    // One for another time is stale and is dropped.
    handOverSaved("a", 1000);
    expect(takeSaved("b", 1100)).toBe(false);
    expect(takeSaved("a", 1100)).toBe(false);
    handOverSaved("a", 1000);
    expect(takeSaved("a", 1000 + HANDOFF_MS + 1)).toBe(false);
  });
});

describe("where a time's own screen goes back to", () => {
  it("accepts only a log address", () => {
    expect(returnToLog({ from: "/log", direct: true })).toEqual({ from: "/log", direct: true });
    expect(returnToLog({ from: "/log?show=everyone" })).toEqual({
      from: "/log?show=everyone",
      direct: false,
    });
    for (const from of ["/account", "https://example.com/log", "/log?next=/account", "//log", 5]) {
      expect(returnToLog({ from })).toBeNull();
    }
    expect(returnToLog(null)).toBeNull();
  });
});
