import type { Lesson } from "@tummy/shared";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { en } from "../strings/en";
import { axeViolations } from "../test/axe";
import { LessonView } from "./LessonView";
import { Lessons } from "./Lessons";

afterEach(cleanup);

const base: Lesson = {
  id: "sample",
  title: "Sample lesson",
  goal: "A sample goal.",
  body: "Sample body text.",
  steps: [{ text: "Sample step one." }, { text: "Sample step two." }],
  pathways: [],
  checks: [],
  opensAfter: [],
  planned: false,
  order: 1,
  minutes: 2,
  version: 1,
  status: "placeholder",
};
const approved: Lesson = {
  ...base,
  status: "approved",
  approvedBy: "Sample Clinician",
  approvedOn: "2000-01-01",
};

const wrap = (node: React.ReactNode) => render(<MemoryRouter>{node}</MemoryRouter>);

describe("Lessons list", () => {
  it("links each lesson by its title", () => {
    wrap(<Lessons lessons={[base, { ...approved, id: "other", title: "Other lesson" }]} />);
    expect(screen.getByRole("link", { name: /^Sample lesson/ }).getAttribute("href")).toBe(
      "/lessons/sample",
    );
    expect(screen.getByRole("link", { name: /^Other lesson/ }).getAttribute("href")).toBe(
      "/lessons/other",
    );
  });

  it("marks only the drafts, each on its own card", () => {
    wrap(<Lessons lessons={[base, { ...approved, id: "other", title: "Other lesson" }]} />);
    expect(screen.getAllByText(en.lessons.draftTag)).toHaveLength(1);
    const draftRow = screen.getByRole("link", { name: /^Sample lesson/ });
    expect(draftRow.querySelector(".tag--draft")?.textContent).toBe(en.lessons.draftTag);
    const approvedRow = screen.getByRole("link", { name: /^Other lesson/ });
    expect(approvedRow.querySelector(".tag--draft")).toBeNull();
  });

  it("has no draft box of its own, even with drafts (Home and About say it once)", () => {
    wrap(<Lessons lessons={[base, { ...approved, id: "other", title: "Other lesson" }]} />);
    expect(screen.queryByText(en.draftLabel, { exact: false })).toBeNull();
    expect(screen.queryByText(en.draftLessonsNotice)).toBeNull();
  });

  it("shows an empty state with no lessons", () => {
    wrap(<Lessons lessons={[]} />);
    expect(screen.getByText(en.lessons.emptyBody)).toBeDefined();
  });

  it("has no axe violations", async () => {
    const { container } = wrap(<Lessons lessons={[base, approved]} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Lesson screen", () => {
  it("marks a placeholder lesson with the Draft tag only, and an approved one not at all", () => {
    wrap(<LessonView lesson={base} />);
    expect(screen.getByText(en.lessons.draftTag)).toBeDefined();
    // No draft box: the notice on Home and About says once that the lessons are drafts.
    expect(screen.queryByText(en.draftLabel, { exact: false })).toBeNull();
    cleanup();
    wrap(<LessonView lesson={approved} />);
    expect(screen.queryByText(en.lessons.draftTag)).toBeNull();
    expect(screen.queryByText(en.draftLabel, { exact: false })).toBeNull();
  });

  it("shows the goal, body, steps and ends with where to get help", () => {
    const { container } = wrap(<LessonView lesson={base} />);
    expect(screen.getByText("A sample goal.")).toBeDefined();
    expect(screen.getByText("Sample body text.")).toBeDefined();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Sample step one.",
      "Sample step two.",
    ]);
    const help = screen.getByText("Talk to your baby's care team.");
    const last = container.querySelector(".stack")?.lastElementChild;
    expect(last).not.toBeNull();
    expect(help.compareDocumentPosition(screen.getByText(en.lessons.backToList))).toBeTruthy();
    expect(screen.getByRole("link", { name: en.nav.whenToCall }).getAttribute("href")).toBe(
      "/when-to-call",
    );
  });

  it("shows a step image with its alt text", () => {
    wrap(
      <LessonView
        lesson={{ ...base, steps: [{ text: "Step", image: "/media/a.jpg", alt: "A drawing" }] }}
      />,
    );
    const img = screen.getByRole("img", { name: "A drawing" });
    expect(img.getAttribute("src")).toBe("/media/a.jpg");
  });

  it("shows a video with a captions track and a transcript", () => {
    const { container } = wrap(
      <LessonView
        lesson={{
          ...base,
          videoUrl: "/media/v.mp4",
          captionsUrl: "/media/v.vtt",
          transcript: "Words spoken in the video.",
        }}
      />,
    );
    expect(container.querySelector("video")?.getAttribute("src")).toBe("/media/v.mp4");
    expect(container.querySelector("video track")?.getAttribute("src")).toBe("/media/v.vtt");
    expect(screen.getByText("Words spoken in the video.")).toBeDefined();
  });

  it("plays the video in the lesson on an iPhone, and names the captions from the catalog", () => {
    const { container } = wrap(
      <LessonView lesson={{ ...base, videoUrl: "/media/v.mp4", captionsUrl: "/media/v.vtt" }} />,
    );
    const video = container.querySelector("video");
    // React writes playsInline as the playsinline attribute Safari reads.
    expect(video?.hasAttribute("playsinline")).toBe(true);
    expect(video?.querySelector("track")?.getAttribute("label")).toBe(en.lessons.captionsLabel);
  });

  it("does not turn hostile lesson text into markup", () => {
    const { container } = wrap(
      <LessonView lesson={{ ...base, body: "<script>x</script><img src=x onerror=alert(1)>" }} />,
    );
    expect(container.querySelector("script")).toBeNull();
    // The only picture is the lesson's own scene photo (ADR 0020), never one from the text.
    const imgs = [...container.querySelectorAll("img")];
    expect(imgs.map((img) => img.getAttribute("src"))).toEqual(["/media/scenes/idea-960.webp"]);
    expect(container.querySelector('img[src="x"]')).toBeNull();
    expect(container.querySelector("[onerror]")).toBeNull();
  });

  it("has no axe violations", async () => {
    const { container } = wrap(
      <LessonView
        lesson={{
          ...base,
          steps: [{ text: "Step", image: "/media/a.jpg", alt: "A drawing" }],
          videoUrl: "/media/v.mp4",
          captionsUrl: "/media/v.vtt",
          transcript: "Words.",
        }}
      />,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});
