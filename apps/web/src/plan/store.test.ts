import { beforeEach, describe, expect, it } from "vitest";
import { correctedAgeText } from "./format";
import { planStore } from "./store";

describe("plan store", () => {
  beforeEach(() => {
    planStore.clear();
  });

  it("leaves nothing in storage after clear", () => {
    planStore.saveProfile({ age: "2-4m", born: "28-33", topics: [], going: "some" });
    planStore.markDone("why-tummy-time");
    expect(localStorage.getItem("tummy-plan")).not.toBeNull();
    planStore.clear();
    expect(localStorage.getItem("tummy-plan")).toBeNull();
    expect(planStore.get()).toEqual({ profile: null, done: [], activities: {} });
  });

  it("follows a sign-out in another tab, so this tab cannot write the old answers back", () => {
    planStore.saveProfile({ age: "2-4m", born: "28-33", topics: [], going: "some" });
    // Another tab clears it: this tab only hears a storage event.
    localStorage.removeItem("tummy-plan");
    window.dispatchEvent(new StorageEvent("storage", { key: "tummy-plan", newValue: null }));
    expect(planStore.get().profile).toBeNull();
    planStore.markDone("safe-setup");
    expect(JSON.parse(localStorage.getItem("tummy-plan") ?? "{}")).toEqual({
      profile: null,
      done: ["safe-setup"],
      activities: {},
    });
  });

  describe("lesson activities (docs/data-map.md, approved 3 Dec 2026)", () => {
    it("saves done with how it went, and later on its own", () => {
      planStore.saveActivity("what-is-tummy-time", "done", "okay");
      planStore.saveActivity("safe-setup", "later");
      planStore.reload();
      expect(planStore.get().activities).toEqual({
        "what-is-tummy-time": { status: "done", how: "okay" },
        "safe-setup": { status: "later" },
      });
    });

    it("closing the check-in keeps the activity saved and only marks it closed", () => {
      planStore.saveActivity("safe-setup", "later");
      planStore.closeCheckIn("safe-setup");
      expect(planStore.get().activities["safe-setup"]).toEqual({
        status: "later",
        checkInClosed: true,
      });
    });

    it("closing a check-in does nothing to an activity that is already done or missing", () => {
      planStore.saveActivity("safe-setup", "done");
      planStore.closeCheckIn("safe-setup");
      planStore.closeCheckIn("not-there");
      expect(planStore.get().activities).toEqual({ "safe-setup": { status: "done" } });
    });

    it("stores only the approved fields: no free text, no time stamps", () => {
      planStore.saveActivity("safe-setup", "done", "had-to-stop");
      const stored = JSON.parse(localStorage.getItem("tummy-plan") ?? "{}") as {
        activities: Record<string, Record<string, unknown>>;
      };
      expect(Object.keys(stored.activities["safe-setup"] ?? {}).sort()).toEqual(["how", "status"]);
    });

    it("drops anything malformed when reading, instead of breaking a screen", () => {
      localStorage.setItem(
        "tummy-plan",
        JSON.stringify({
          profile: null,
          done: [],
          activities: {
            good: { status: "later", checkInClosed: true },
            badStatus: { status: "maybe" },
            badHow: { status: "done", how: "amazing", note: "free text" },
            notAnObject: "later",
          },
        }),
      );
      planStore.reload();
      expect(planStore.get().activities).toEqual({
        good: { status: "later", checkInClosed: true },
        badHow: { status: "done" },
      });
    });

    it("start over forgets activities too", () => {
      planStore.saveActivity("safe-setup", "later");
      planStore.clear();
      expect(planStore.get().activities).toEqual({});
    });
  });

  describe("a saved profile that does not match today's choices (web correctness audit, L5)", () => {
    const good = { age: "2-4m", born: "28-33", topics: ["spit-up"], going: "some" };
    it.each([
      ["an age choice that no longer exists", { ...good, age: "2-3m" }],
      ["a born choice that no longer exists", { ...good, born: "early" }],
      ["an unknown topic", { ...good, topics: ["spit-up", "naps"] }],
      ["topics that are not a list", { ...good, topics: "spit-up" }],
      ["an unknown going answer", { ...good, going: "fine" }],
      ["a missing field", { age: "2-4m", born: "28-33", topics: [] }],
      ["not an object", "2-4m"],
    ])("drops %s, so Home starts over instead of crashing", (_name, profile) => {
      localStorage.setItem("tummy-plan", JSON.stringify({ profile, done: ["safe-setup"] }));
      planStore.reload();
      expect(planStore.get().profile).toBeNull();
      // The rest of the plan is kept.
      expect(planStore.get().done).toEqual(["safe-setup"]);
      // The corrected-age text, which threw on a bad age, now has nothing to work from.
      expect(() => {
        const p = planStore.get().profile;
        if (p) correctedAgeText(p);
      }).not.toThrow();
    });

    it("keeps a profile that matches", () => {
      localStorage.setItem("tummy-plan", JSON.stringify({ profile: good, done: [] }));
      planStore.reload();
      expect(planStore.get().profile).toEqual(good);
    });
  });
});
