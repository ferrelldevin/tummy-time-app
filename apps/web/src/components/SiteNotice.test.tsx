import type { Lesson } from "@tummy/shared";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axeViolations } from "../test/axe";
import { en } from "../strings/en";
import { SiteNotice, hasDraftLessons, isTestSite } from "./SiteNotice";

afterEach(cleanup);

describe("SiteNotice", () => {
  it("says the fixed test-site words from the string catalog on a test site", () => {
    expect(en.testSiteBanner).toBe("Test site. Sample data.");
    render(<SiteNotice testSite draftLessons={false} />);
    expect(screen.getByText("Test site. Sample data.")).toBeDefined();
    expect(screen.queryByText(en.draftLessonsNotice)).toBeNull();
  });

  it("says the lessons are drafts, and only that, on the real site while any lesson is a draft", () => {
    expect(en.draftLessonsNotice).toBe("Lessons are drafts. Not yet reviewed by a clinician.");
    render(<SiteNotice testSite={false} draftLessons />);
    expect(screen.getByText(en.draftLessonsNotice)).toBeDefined();
    expect(screen.queryByText(en.testSiteBanner)).toBeNull();
  });

  it("says both, in one notice, on a test site with draft lessons", () => {
    const { container } = render(<SiteNotice testSite draftLessons />);
    expect(screen.getByText(en.testSiteBanner)).toBeDefined();
    expect(screen.getByText(en.draftLessonsNotice)).toBeDefined();
    expect(container.querySelectorAll(".alert")).toHaveLength(1);
  });

  it("is not a live region, so it is not read out again on its own", () => {
    const { container } = render(<SiteNotice testSite draftLessons />);
    expect(container.querySelector("[role], [aria-live]")).toBeNull();
  });

  it("draws nothing on the real site once no lesson is a draft", () => {
    const { container } = render(<SiteNotice testSite={false} draftLessons={false} />);
    expect(container.innerHTML).toBe("");
  });

  it("is not a test site in a normal build (SITE_BANNER not set when the tests run)", () => {
    const { container } = render(<SiteNotice draftLessons={false} />);
    expect(container.innerHTML).toBe("");
  });

  it("only the value test turns the test-site words on", () => {
    expect(isTestSite("test")).toBe(true);
    for (const value of ["", "off", "true", "1", "Test"]) {
      expect(isTestSite(value)).toBe(false);
    }
  });

  it("counts a lesson as a draft only while its status is placeholder", () => {
    const draft = { status: "placeholder" } as Lesson;
    const approved = { status: "approved" } as Lesson;
    expect(hasDraftLessons([approved, draft])).toBe(true);
    expect(hasDraftLessons([approved, approved])).toBe(false);
    expect(hasDraftLessons([])).toBe(false);
  });

  it.each([
    [true, true],
    [true, false],
    [false, true],
  ])("has no axe violations (test site %s, draft lessons %s)", async (testSite, draftLessons) => {
    const { container } = render(<SiteNotice testSite={testSite} draftLessons={draftLessons} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});
