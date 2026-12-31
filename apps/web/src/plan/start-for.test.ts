import { describe, expect, it } from "vitest";
import { readStartFor, startForState } from "./start-for";

const FOX = "11111111-1111-4111-8111-111111111111";
const BEAR = "22222222-2222-4222-8222-222222222222";

describe("which baby Getting started is for", () => {
  it("reads what startForState writes", () => {
    expect(
      readStartFor(startForState({ id: BEAR, word: "Bear" }, { id: FOX, word: "Fox" })),
    ).toEqual({ baby: BEAR, word: "Bear", like: { id: FOX, word: "Fox" } });
    expect(readStartFor(startForState({ id: BEAR, word: "Bear" }))).toEqual({
      baby: BEAR,
      word: "Bear",
    });
  });

  it("takes only a baby ID and one of the app's own icon words", () => {
    expect(readStartFor(startForState({ id: "x", word: "Bear" }))).toBeNull();
    expect(readStartFor(startForState({ id: BEAR, word: "<b>Anything</b>" }))).toBeNull();
    expect(readStartFor({ startFor: "Bear" })).toBeNull();
    expect(readStartFor(null)).toBeNull();
    // A broken "like" is dropped, and a baby is never like itself.
    expect(
      readStartFor(startForState({ id: BEAR, word: "Bear" }, { id: FOX, word: "Unicorn" })),
    ).toEqual({ baby: BEAR, word: "Bear" });
    expect(
      readStartFor(startForState({ id: BEAR, word: "Bear" }, { id: BEAR, word: "Bear" })),
    ).toEqual({ baby: BEAR, word: "Bear" });
  });
});
