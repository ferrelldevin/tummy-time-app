import { describe, expect, it, vi } from "vitest";
import {
  BABIES_SHOWING_MAX,
  BABY_COLORS,
  BABY_ICONS,
  studyEventSchemas,
  type Baby,
} from "@tummy/shared";
import { giveTimesTo } from "./api";
import {
  babyFor,
  canAddBaby,
  freeIcons,
  showingBabies,
  suggestedLook,
  timesWithNoBaby,
} from "./rules";

/** Made-up babies: an icon and a color, never a name (ADR 0026). */
function baby(n: number, icon: Baby["icon"], extra: Partial<Baby> = {}): Baby {
  return {
    id: `0b000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    icon,
    color: "sage",
    hidden: false,
    createdAt: `2026-11-10T08:00:0${String(n % 10)}.000Z`,
    ...extra,
  };
}

describe("which baby a time counts for", () => {
  const fox = baby(1, "fox");
  const cat = baby(2, "cat");

  it("with one baby showing, a time with no baby counts as that baby's", () => {
    expect(babyFor({ babyId: null }, [fox])).toEqual(fox);
    expect(babyFor({}, [fox, baby(3, "dog", { hidden: true })])).toEqual(fox);
    expect(timesWithNoBaby([{ babyId: null }], [fox])).toEqual([]);
  });

  it("with two or more, a time with no baby has none, and is one of the earlier times to ask about", () => {
    expect(babyFor({ babyId: null }, [fox, cat])).toBeNull();
    const times = [{ babyId: null }, { babyId: fox.id }, {}];
    expect(timesWithNoBaby(times, [fox, cat])).toEqual([{ babyId: null }, {}]);
  });

  it("a time keeps its own baby, even a hidden one; a baby that is gone reads as none", () => {
    const hidden = { ...cat, hidden: true };
    expect(babyFor({ babyId: cat.id }, [fox, hidden])).toEqual(hidden);
    expect(babyFor({ babyId: "0b000000-0000-4000-8000-000000000099" }, [fox])).toBeNull();
  });

  it("keeps the babies in the order they were added", () => {
    expect(showingBabies([cat, fox])).toEqual([cat, fox]);
  });
});

describe("icons and colors for a new baby", () => {
  it("suggests the first free icon and the first unused color, never pink or blue first", () => {
    expect(suggestedLook([])).toEqual({ icon: BABY_ICONS[0], color: BABY_COLORS[0] });
    const first = baby(1, BABY_ICONS[0], { color: BABY_COLORS[0] });
    expect(suggestedLook([first])).toEqual({ icon: BABY_ICONS[1], color: BABY_COLORS[1] });
  });

  it("a hidden baby frees its icon; a baby being changed may keep its own", () => {
    const hidden = baby(1, "fox", { hidden: true });
    expect(freeIcons([hidden])).toContain("fox");
    const shown = baby(2, "cat");
    expect(freeIcons([shown])).not.toContain("cat");
    expect(freeIcons([shown], shown.id)).toContain("cat");
  });

  it(`stops at ${String(BABIES_SHOWING_MAX)} showing babies`, () => {
    const full = BABY_ICONS.map((icon, i) => baby(i + 1, icon));
    expect(canAddBaby(full)).toBe(false);
    expect(suggestedLook(full)).toBeNull();
    expect(canAddBaby(full.slice(1))).toBe(true);
  });
});

describe("whose are the earlier times", () => {
  it("gives each time with no baby to the picked baby, as ordinary edits", async () => {
    const update = vi.fn((id: string) =>
      Promise.resolve(id === "gone" ? undefined : ({} as never)),
    );
    const times = [
      { id: "a", startedAt: "2026-11-10T09:00:00.000Z", durationSeconds: 60 },
      { id: "gone", startedAt: "2026-11-10T10:00:00.000Z", durationSeconds: 90 },
    ];
    const changed = await giveTimesTo({ update }, times, "baby-1");
    expect(changed).toBe(1);
    expect(update).toHaveBeenCalledWith("a", {
      startedAt: times[0]?.startedAt,
      durationSeconds: 60,
      babyId: "baby-1",
    });
  });
});

describe("research never learns about babies", () => {
  it("no research event has a field for a baby", () => {
    for (const [type, schema] of Object.entries(studyEventSchemas)) {
      const shape = (schema as { shape?: Record<string, unknown> }).shape ?? {};
      expect(Object.keys(shape), type).toContain("type");
      expect(
        Object.keys(shape).filter((k) => /baby/i.test(k)),
        type,
      ).toEqual([]);
    }
  });
});
