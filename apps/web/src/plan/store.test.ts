import { beforeEach, describe, expect, it } from "vitest";
import { allAnswers, currentAnswers, planStore, weekOf, weeksSince } from "./store";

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
      profileWeek: null,
      babyAnswers: {},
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
      profileWeek: null,
      babyAnswers: {},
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

describe("each baby's answers (ADR 0026, approved 30 Dec 2026)", () => {
  const FOX = "11111111-1111-4111-8111-111111111111";
  const BEAR = "22222222-2222-4222-8222-222222222222";
  const answers = { age: "2-4m", born: "28-33", topics: ["equipment"], going: "some" } as const;

  beforeEach(() => {
    planStore.clear();
  });

  it("keeps the week the answers were given, as that week's Monday", () => {
    // Wednesday 30 Dec 2026: the week began on Monday 28 Dec.
    expect(weekOf(new Date(2026, 11, 30, 15))).toBe("2026-12-28");
    expect(weekOf(new Date(2026, 11, 28, 0, 5))).toBe("2026-12-28");
    // Sunday belongs to the week before.
    expect(weekOf(new Date(2027, 0, 3, 23))).toBe("2026-12-28");
    expect(weeksSince("2026-12-28", new Date(2027, 1, 10))).toBe(6);
    expect(weeksSince("2026-12-28", new Date(2026, 11, 29))).toBe(0);
    expect(weeksSince(null, new Date(2027, 1, 10))).toBe(0);
    expect(weeksSince("2027-03-01", new Date(2027, 1, 10))).toBe(0);
  });

  it("saves this phone's own answers with their week, then gives them to a baby", () => {
    planStore.saveProfile({ ...answers, topics: [...answers.topics] }, new Date(2026, 11, 30));
    expect(planStore.get().profileWeek).toBe("2026-12-28");
    planStore.giveAnswersTo(FOX);
    planStore.reload();
    expect(planStore.get().profile).toBeNull();
    expect(planStore.get().babyAnswers[FOX]).toEqual({
      profile: answers,
      week: "2026-12-28",
    });
  });

  it("each baby keeps its own; every set counts for the plan; the picked baby's for the age", () => {
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [...answers.topics] }, "2026-12-28");
    planStore.saveBabyAnswers(BEAR, { ...answers, born: "on-time", topics: [] }, "2026-12-21");
    planStore.pickBaby(BEAR);
    const state = planStore.get();
    expect(allAnswers(state)).toHaveLength(2);
    expect(currentAnswers(state)?.profile.born).toBe("on-time");
  });

  it("a deleted baby's answers go; the others stay", () => {
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [] });
    planStore.saveBabyAnswers(BEAR, { ...answers, topics: [] });
    planStore.keepAnswersFor([FOX]);
    expect(Object.keys(planStore.get().babyAnswers)).toEqual([FOX]);
    planStore.forgetAnswers(FOX);
    expect(planStore.get().babyAnswers).toEqual({});
  });

  it("an empty list of babies never wipes the answers (a server from before baby profiles)", () => {
    planStore.saveBabyAnswers(FOX, { ...answers, topics: [] });
    planStore.keepAnswersFor([]);
    expect(Object.keys(planStore.get().babyAnswers)).toEqual([FOX]);
  });

  it("answers with no week say so, and Yes counts them from this week", () => {
    localStorage.setItem(
      "tummy-plan",
      JSON.stringify({ babyAnswers: { [FOX]: { profile: answers } }, done: [] }),
    );
    planStore.reload();
    expect(planStore.get().babyAnswers[FOX]?.week).toBeNull();
    planStore.confirmAnswers(FOX, new Date(2026, 11, 31));
    expect(planStore.get().babyAnswers[FOX]?.week).toBe("2026-12-28");
  });

  it("drops answers that are not well formed, and IDs that are not a baby's", () => {
    localStorage.setItem(
      "tummy-plan",
      JSON.stringify({
        profile: { age: "ten", born: "28-33", topics: [], going: "some" },
        babyAnswers: {
          [FOX]: { profile: { ...answers, topics: ["equipment", "<script>"] }, week: "soon" },
          "not-an-id": { profile: answers, week: "2026-12-28" },
        },
      }),
    );
    planStore.reload();
    expect(planStore.get().profile).toBeNull();
    expect(planStore.get().babyAnswers).toEqual({
      [FOX]: { profile: { ...answers, topics: ["equipment"] }, week: null },
    });
  });
});
