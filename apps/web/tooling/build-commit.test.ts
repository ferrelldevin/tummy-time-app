import { describe, expect, it } from "vitest";
import { shortCommit } from "../src/buildCommit";
import { buildLabel, gitHead } from "./build-commit";
import { buildIdPlugin } from "./build-id";

const FULL = "0123456789abcdef0123456789abcdef01234567";
const HOSTILE = '"><script>alert(1)</script>';

// Only a commit may reach the About screen, whatever the environment says (walkthrough chapter 35).
describe("shortCommit: the hex filter", () => {
  it.each([
    ["a full 40-character commit", FULL, "0123456"],
    ["a 7-character commit", "abc1234", "abc1234"],
    ["a 12-character commit (infra/deploy.sh)", "abc1234def56", "abc1234"],
    ["an uppercase commit, made lowercase", "ABC1234DEF", "abc1234"],
    ["a commit with a line break after it (git output)", `${FULL}\n`, "0123456"],
  ])("keeps %s", (_name, value, expected) => {
    expect(shortCommit(value)).toBe(expected);
  });

  it.each([
    ["local", "local"],
    ["e2e-next", "e2e-next"],
    ["dev", "dev"],
    ["too short", "abc123"],
    ["longer than a commit", `${FULL}0`],
    ["not hex", "abc123g"],
    ["a quote-and-script string", HOSTILE],
    ["a commit with markup after it", `abc1234${HOSTILE}`],
    ["empty", ""],
    ["missing", undefined],
    ["null", null],
  ])("turns down %s", (_name, value) => {
    expect(shortCommit(value)).toBeNull();
  });
});

describe("buildLabel: one label for the meta tag and About", () => {
  it("takes the git commit when TUMMY_BUILD_ID is not set (own computer, Pages demo, CI)", () => {
    expect(buildLabel({}, FULL)).toBe("0123456");
    expect(buildLabel({ TUMMY_BUILD_ID: "" }, FULL)).toBe("0123456");
    expect(buildLabel({ TUMMY_BUILD_ID: "  " }, FULL)).toBe("0123456");
  });

  it("takes TUMMY_BUILD_ID first, cut to 7 when it is a commit (the Docker build has no .git)", () => {
    expect(buildLabel({ TUMMY_BUILD_ID: "ABC1234DEF56" }, null)).toBe("abc1234");
    expect(buildLabel({ TUMMY_BUILD_ID: "abc1234def56" }, FULL)).toBe("abc1234");
  });

  it("keeps a TUMMY_BUILD_ID that is a plain label, so the browser tests can tell two builds apart", () => {
    expect(buildLabel({ TUMMY_BUILD_ID: "e2e-next" }, FULL)).toBe("e2e-next");
    expect(buildLabel({ TUMMY_BUILD_ID: "local" }, null)).toBe("local");
  });

  it('is "dev" with no git and no TUMMY_BUILD_ID', () => {
    expect(buildLabel({}, null)).toBe("dev");
    expect(buildLabel({}, "not a commit")).toBe("dev");
  });

  it("passes a hostile TUMMY_BUILD_ID through only to be stopped by the meta tag's shape check", () => {
    const label = buildLabel({ TUMMY_BUILD_ID: HOSTILE }, FULL);
    expect(() => buildIdPlugin(label)).toThrow(/TUMMY_BUILD_ID must match/);
  });

  it("every label it makes from git or a commit fits the meta tag", () => {
    for (const label of [
      buildLabel({}, FULL),
      buildLabel({}, null),
      buildLabel({ TUMMY_BUILD_ID: FULL }, null),
    ]) {
      expect(() => buildIdPlugin(label)).not.toThrow();
    }
  });
});

describe("gitHead", () => {
  it("reads the commit of this checkout, or null outside one", () => {
    const head = gitHead(import.meta.dirname);
    // CI and a developer's machine have .git; a copy of the files without it gives null.
    if (head !== null) {
      expect(head).toMatch(/^[0-9a-f]{40}$/);
    }
    expect(gitHead("/")).toBeNull();
  });
});
