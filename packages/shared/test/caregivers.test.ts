import { describe, expect, it } from "vitest";
import {
  CAREGIVERS_MAX,
  caregiverNameSchema,
  caregiverSchema,
  caregiversResponseSchema,
  isAllowedCaregiverName,
} from "../src/index.js";

/** Made-up names only. */
describe("caregiver name rules", () => {
  it("allows zero-width non-joiner and joiner, which Persian and Indic names need", () => {
    // Persian "Mina" written with a zero-width non-joiner (U+200C).
    expect(isAllowedCaregiverName("می‌نا")).toBe(true);
    // Devanagari "ksha" with a zero-width joiner (U+200D).
    expect(isAllowedCaregiverName("क्‍ष")).toBe(true);
    expect(caregiverNameSchema.safeParse(" Mi‌na ").success).toBe(true);
  });

  it("refuses direction controls, which can make a name read differently from what it is", () => {
    for (const cp of [
      0x061c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068,
      0x2069,
    ]) {
      expect(isAllowedCaregiverName(`Sam${String.fromCodePoint(cp)}`), cp.toString(16)).toBe(false);
    }
  });

  it("refuses other invisible characters, control characters and line breaks", () => {
    for (const cp of [0xfeff, 0x2060, 0x2061, 0x2062, 0x2063, 0x2064, 0x0000, 0x007f, 0x2028]) {
      expect(isAllowedCaregiverName(`Sam${String.fromCodePoint(cp)}`), cp.toString(16)).toBe(false);
    }
    expect(isAllowedCaregiverName("Sam\nLee")).toBe(false);
  });

  it("allows ordinary names with accents, spaces and emoji", () => {
    for (const name of ["Zoë", "Nana Jo", "Abuela", "😀"]) {
      expect(isAllowedCaregiverName(name), name).toBe(true);
    }
  });
});

describe("caregiver wire shapes", () => {
  const row = {
    id: "11111111-2222-4333-8444-555555555555",
    name: "Nana",
    relationship: "grandparent",
    isOwner: false,
  } as const;

  it("the person on this phone always has a yes or no for the basics", () => {
    expect(caregiverSchema.safeParse({ ...row, basicsDone: true }).success).toBe(true);
    expect(caregiverSchema.safeParse({ ...row, basicsDone: null }).success).toBe(false);
  });

  it("the family list may leave the basics out (null) for someone else", () => {
    const parsed = caregiversResponseSchema.parse({ caregivers: [{ ...row, basicsDone: null }] });
    expect(parsed.caregivers[0]?.basicsDone).toBeNull();
  });

  it(`holds ${String(CAREGIVERS_MAX)} helpers plus the owner`, () => {
    const many = Array.from({ length: CAREGIVERS_MAX + 1 }, () => ({ ...row, basicsDone: null }));
    expect(caregiversResponseSchema.safeParse({ caregivers: many }).success).toBe(true);
    many.push({ ...row, basicsDone: null });
    expect(caregiversResponseSchema.safeParse({ caregivers: many }).success).toBe(false);
  });
});
