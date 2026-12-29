import { describe, expect, it } from "vitest";
import {
  FAMILY_CODE_ALPHABET,
  RECOVERY_CODE_LENGTH,
  formatRecoveryCode,
  isWellFormedFamilyCode,
  isWellFormedRecoveryCode,
  newRecoveryCodeBodySchema,
  normalizeRecoveryCode,
  recoverBodySchema,
  signUpFinishResponseSchema,
} from "../src/index.js";

const CODE = "ABCDEFGHJKMNPQRSTUVWXYZ2";

describe("recovery code rules (ADR 0025)", () => {
  it("carries at least 112 bits, so a plain keyed hash may hold it (NIST SP 800-63B-4)", () => {
    expect(RECOVERY_CODE_LENGTH * Math.log2(FAMILY_CODE_ALPHABET.length)).toBeGreaterThanOrEqual(
      112,
    );
  });

  it("reads what a person types the same way as a family code", () => {
    expect(normalizeRecoveryCode(" abcd-efgh jkmn–pqrs\tTUVW xyz2 ")).toBe(CODE);
    expect(isWellFormedRecoveryCode(CODE)).toBe(true);
  });

  it("refuses the wrong length, look-alikes and a family code", () => {
    expect(isWellFormedRecoveryCode(CODE.slice(1))).toBe(false);
    expect(isWellFormedRecoveryCode(`${CODE}A`)).toBe(false);
    expect(isWellFormedRecoveryCode(CODE.replace("A", "0"))).toBe(false);
    expect(isWellFormedRecoveryCode("ABCDEFGHJKMN")).toBe(false);
    // And the other way round: a recovery code is never read as a family code.
    expect(isWellFormedFamilyCode(CODE)).toBe(false);
  });

  it("shows six groups of four with dashes", () => {
    expect(formatRecoveryCode(CODE)).toBe("ABCD-EFGH-JKMN-PQRS-TUVW-XYZ2");
  });

  it("checks the request shapes", () => {
    expect(recoverBodySchema.safeParse({ recoveryCode: CODE, pin: "246810" }).success).toBe(true);
    expect(recoverBodySchema.safeParse({ recoveryCode: CODE, pin: "2468" }).success).toBe(false);
    expect(recoverBodySchema.safeParse({ recoveryCode: "", pin: "246810" }).success).toBe(false);
    expect(
      recoverBodySchema.safeParse({ recoveryCode: CODE, pin: "246810", extra: 1 }).success,
    ).toBe(false);
    expect(newRecoveryCodeBodySchema.safeParse({ pin: "246810" }).success).toBe(true);
    // Sign-up answers without a recovery code still parse (the owner and dev-fake ways).
    expect(signUpFinishResponseSchema.safeParse({ familyCode: "ABCD EFGH JKMN" }).success).toBe(
      true,
    );
  });
});
