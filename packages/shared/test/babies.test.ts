import { describe, expect, it } from "vitest";
import {
  BABIES_SHOWING_MAX,
  BABY_COLORS,
  BABY_ICONS,
  babyColorSchema,
  babyIconSchema,
  isBabyColor,
  isBabyIcon,
} from "../src/index.js";

describe("baby icon and color words", () => {
  it("has 12 icons and 6 colors, each listed once", () => {
    expect(BABY_ICONS).toHaveLength(12);
    expect(new Set(BABY_ICONS).size).toBe(BABY_ICONS.length);
    expect(BABY_COLORS).toHaveLength(6);
    expect(new Set(BABY_COLORS).size).toBe(BABY_COLORS.length);
  });

  it("allows as many showing babies as there are icons, since an icon is used once", () => {
    expect(BABIES_SHOWING_MAX).toBe(BABY_ICONS.length);
  });

  it("keeps every word plain: lowercase letters only, safe to list in a database check", () => {
    for (const word of [...BABY_ICONS, ...BABY_COLORS]) expect(word).toMatch(/^[a-z]{1,20}$/);
  });

  it("leaves out pictures that can hurt a family that lost a baby, and the crying button's heart", () => {
    for (const word of ["butterfly", "star", "cloud", "angel", "heart", "rainbow", "footprints"]) {
      expect(isBabyIcon(word)).toBe(false);
    }
  });

  it("never offers pink or blue first", () => {
    expect(BABY_COLORS.slice(0, 2)).not.toContain("pink");
    expect(BABY_COLORS.slice(0, 2)).not.toContain("sky");
    expect(BABY_COLORS).not.toContain("pink");
  });

  it("accepts only the listed words", () => {
    expect(babyIconSchema.safeParse("cat").success).toBe(true);
    expect(babyIconSchema.safeParse("Cat").success).toBe(false);
    expect(babyIconSchema.safeParse("unicorn").success).toBe(false);
    expect(babyColorSchema.safeParse("sage").success).toBe(true);
    expect(babyColorSchema.safeParse("red").success).toBe(false);
    expect(isBabyColor("lilac")).toBe(true);
    expect(isBabyColor(3)).toBe(false);
  });
});
