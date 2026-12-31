import { describe, expect, it } from "vitest";
import { en } from "../strings/en";
import { correctedAgeText } from "./format";

describe("corrected age as words", () => {
  it("a baby's line on Your plan reads after its name; a range is the same as the card", () => {
    const early = correctedAgeText({ age: "2-4m", born: "28-33", topics: [], going: "some" });
    expect(early.line).toBe(early.long);
    const onTime = correctedAgeText({ age: "4-6m", born: "on-time", topics: [], going: "some" });
    expect(onTime.long).toBe(en.plan.correctedNotNeeded);
    expect(onTime.line).toBe(en.plan.lineNotNeeded);
    expect(onTime.line).not.toMatch(/your baby/i);
  });
});
