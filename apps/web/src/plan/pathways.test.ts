import { studyPathwayTags, type Lesson } from "@tummy/shared";
import { describe, expect, it } from "vitest";
import { ageChoices, bornChoices } from "./corrected-age";
import { planFor, planForAll, tagsFor } from "./pathways";
import { goingChoices, topicChoices, type Profile } from "./store";

function lesson(id: string, pathways: string[], order: number): Lesson {
  return {
    id,
    title: id,
    goal: "g",
    body: "b",
    steps: [],
    checks: [],
    pathways,
    opensAfter: [],
    planned: false,
    order,
    minutes: 2,
    version: 1,
    status: "placeholder",
  };
}

const lessons = [
  lesson("why", ["core"], 10),
  lesson("tubes", ["equipment"], 15),
  lesson("setup", ["core"], 20),
  lesson("corrected", ["born-early"], 30),
  lesson("cries", ["crying"], 45),
  lesson("chest", ["core", "crying"], 50),
  lesson("play", ["going-well", "core"], 70),
];

const base: Profile = { age: "2-4m", born: "28-33", topics: [], going: "some" };

describe("plan", () => {
  it("everyone gets the core lessons; born early adds corrected age", () => {
    expect(planFor(base, lessons).map((l) => l.id)).toEqual([
      "why",
      "setup",
      "corrected",
      "chest",
      "play",
    ]);
    expect(planFor({ ...base, born: "on-time" }, lessons).map((l) => l.id)).not.toContain(
      "corrected",
    );
  });

  it("adds the topics the care team mentioned", () => {
    expect(tagsFor({ ...base, topics: ["equipment"] }).has("equipment")).toBe(true);
    expect(planFor({ ...base, topics: ["equipment"] }, lessons).map((l) => l.id)).toContain(
      "tubes",
    );
  });

  it("moves the crying lesson up to second when the baby cries", () => {
    const ids = planFor({ ...base, going: "crying" }, lessons).map((l) => l.id);
    expect(ids.slice(0, 2)).toEqual(["why", "cries"]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("one plan for every baby (ADR 0026)", () => {
  it("a lesson that fits any baby is in it, whichever baby is picked", () => {
    const fox: Profile = { ...base, born: "on-time", topics: ["equipment"] };
    const bear: Profile = { ...base, born: "28-33", topics: [] };
    const ids = planForAll([fox, bear], lessons).map((l) => l.id);
    expect(ids).toContain("tubes");
    expect(ids).toContain("corrected");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("is the same as one baby's plan for one set of answers, and empty for none", () => {
    expect(planForAll([base], lessons)).toEqual(planFor(base, lessons));
    expect(planForAll([], lessons)).toEqual([]);
  });

  it("moves the crying lesson up when any baby cries", () => {
    const ids = planForAll([base, { ...base, going: "crying" }], lessons).map((l) => l.id);
    expect(ids.slice(0, 2)).toEqual(["why", "cries"]);
  });
});

describe("pathway tags and research events (Block 10)", () => {
  it("every tag Getting started can produce is one the server accepts", () => {
    const seen = new Set<string>();
    for (const age of ageChoices)
      for (const born of bornChoices)
        for (const going of goingChoices)
          for (const topics of [[], ...topicChoices.map((t) => [t]), [...topicChoices]])
            for (const tag of tagsFor({ age, born, going, topics: topics })) seen.add(tag);
    for (const tag of seen) expect(studyPathwayTags).toContain(tag);
  });
});
