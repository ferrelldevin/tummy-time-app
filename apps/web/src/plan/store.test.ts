import { beforeEach, describe, expect, it } from "vitest";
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
    expect(planStore.get()).toEqual({
      profile: null,
      done: [],
      activities: {},
      pickedBabyId: null,
    });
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
      pickedBabyId: null,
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
});
