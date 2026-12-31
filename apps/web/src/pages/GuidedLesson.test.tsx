import type { Lesson, LessonScreen, StudyEventWire } from "@tummy/shared";
import { isSafetyBasics } from "@tummy/shared";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NEW_VISIT_AFTER_MS, onVisibility, planStore } from "../plan/store";
import { CARE_TEAM_GAP } from "../components/StepList";
import { fill } from "../plan/format";
import { en } from "../strings/en";
import { axeViolations } from "../test/axe";
import { expectDraftBadgeAtFoot, expectDraftTagsSayNotReviewed } from "../test/draft-tags";
import { ActivityCheckIn, pendingActivity, resetCheckInVisit } from "./ActivityCheckIn";
import { GuidedLesson, ScreenPicture, checkNumber, startIndex, stepsBefore } from "./GuidedLesson";
import { STUDY_DB_NAME } from "../study/outbox";
import { setRecorderDepsForTest } from "../study/recorder";

const screens: LessonScreen[] = [
  { type: "intro", text: "Sample intro.", picture: "guide" },
  { type: "learn", heading: "Sample learn", text: "Learn text.", videoPlanned: "A clip." },
  {
    type: "sort",
    question: "Which is it?",
    groups: ["Play", "Sleep"],
    items: [
      { picture: "mat", alt: "Baby awake on a mat.", answer: "Play", explain: "Awake." },
      { picture: "crib", alt: "Baby asleep in a crib.", answer: "Sleep", explain: "On the back." },
    ],
  },
  { type: "remember", panels: [{ heading: "Play", text: "Awake and watched." }], note: "A note." },
  { type: "try", heading: "Sample activity", text: "Try it.", careTeam: "How long." },
  { type: "finish", text: "Sample finish." },
];

const lesson: Lesson = {
  id: "sample",
  title: "Sample guided lesson",
  goal: "A goal.",
  body: "",
  steps: [],
  checks: [],
  pathways: ["core"],
  order: 1,
  minutes: 5,
  opensAfter: [],
  planned: false,
  version: 1,
  status: "placeholder",
  screens,
};
const other: Lesson = { ...lesson, id: "other", title: "Other lesson", screens: undefined };

const wrap = (node: React.ReactNode) => render(<MemoryRouter>{node}</MemoryRouter>);
const click = (name: string | RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

beforeEach(() => {
  planStore.clear();
  resetCheckInVisit();
});
afterEach(cleanup);

describe("guided lesson player", () => {
  it("shows one screen at a time with the step count, and no draft box", () => {
    wrap(<GuidedLesson lesson={lesson} screens={screens} />);
    expect(screen.getByText("Step 1 of 6")).toBeDefined();
    // A draft lesson is marked by the small Draft tag (on its card and on each screen) and the
    // Draft badge at the foot, not by a box on each lesson screen (Devin's direction).
    expect(lesson.status).toBe("placeholder");
    expect(screen.queryByText(en.draftLabel)).toBeNull();
    expect(screen.getByText("Sample intro.")).toBeDefined();
    expect(screen.queryByText("Learn text.")).toBeNull();
    click(en.guided.start);
    expect(screen.getByText("Step 2 of 6")).toBeDefined();
    expect(screen.getByRole("heading", { name: "Sample learn" })).toBe(document.activeElement);
  });

  it("calls it practice when the next screen is a picture sort, and Back goes back", () => {
    wrap(<GuidedLesson lesson={lesson} screens={screens} step="learn" />);
    click(en.guided.practice);
    expect(screen.getByRole("heading", { name: "Which is it?" })).toBeDefined();
    click(en.guided.back);
    expect(screen.getByRole("heading", { name: "Sample learn" })).toBeDefined();
  });

  it("Back to the first screen moves focus to the lesson's visible h1", () => {
    // In the app the lesson sits inside <main>, which is where the player looks for the h1.
    render(
      <MemoryRouter>
        <main>
          <GuidedLesson lesson={lesson} screens={screens} />
        </main>
      </MemoryRouter>,
    );
    click(en.guided.start);
    expect(screen.getByRole("heading", { name: "Sample learn" })).toBe(document.activeElement);
    click(en.guided.back);
    expect(screen.getByText("Sample intro.")).toBeDefined();
    expect(screen.getByRole("heading", { level: 1, name: lesson.title })).toBe(
      document.activeElement,
    );
  });

  it("sorts pictures with kind feedback, the right group, and no score", () => {
    const { container } = wrap(<GuidedLesson lesson={lesson} screens={screens} step="sort" />);
    const feedback = () => container.querySelector(".check__feedback")?.textContent;
    expect(screen.getByText("Picture 1 of 2")).toBeDefined();
    expect(screen.getByRole("img", { name: "Baby awake on a mat." })).toBeDefined();
    expect(screen.queryByRole("button", { name: en.guided.sortNext })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Sleep" }));
    expect(feedback()).toBe("Answer: Play. Awake.");
    click(en.guided.sortNext);
    expect(screen.getByText("Picture 2 of 2")).toBeDefined();
    fireEvent.click(screen.getByRole("radio", { name: "Sleep" }));
    expect(feedback()).toBe("That's right. On the back.");
    click(en.guided.sortDone);
    expect(screen.getByRole("heading", { name: en.guided.rememberTitle })).toBeDefined();
    expect(document.body.textContent).not.toMatch(/score|\d+ of 2 right/i);
  });

  // Mat and crib have sample photos; asleep-on-tummy scenes never do. A mix of photos and drawings
  // in one sort would give the answer away, so every sort picture is a drawing (ADR 0020).
  it("shows every sort picture as a drawing, even for scenes that have a sample photo", () => {
    const { container } = wrap(<GuidedLesson lesson={lesson} screens={screens} step="sort" />);
    expect(screen.getByRole("img", { name: "Baby awake on a mat." }).tagName.toLowerCase()).toBe(
      "svg",
    );
    expect(container.querySelector(".guided__screen img")).toBeNull();
  });

  it("does not save picture-sort answers", () => {
    wrap(<GuidedLesson lesson={lesson} screens={screens} step="sort" />);
    fireEvent.click(screen.getByRole("radio", { name: "Play" }));
    expect(localStorage.getItem("tummy-plan")).toBeNull();
  });

  it("shows the care team gap on the activity", () => {
    wrap(<GuidedLesson lesson={lesson} screens={screens} step="try" />);
    expect(screen.getByText(`${en.lessons.careTeamNote}:`)).toBeDefined();
    expect(screen.getByText("How long.", { exact: false })).toBeDefined();
  });

  it("I did it: asks how it went, saves it, and moves on", () => {
    wrap(<GuidedLesson lesson={lesson} screens={screens} step="try" />);
    click(en.guided.tryDid);
    expect(screen.getByRole("heading", { name: en.guided.howTitle })).toBe(document.activeElement);
    click(en.guided.how["a-little-hard"]);
    expect(planStore.get().activities.sample).toEqual({ status: "done", how: "a-little-hard" });
    expect(screen.getByText(en.guided.savedDone)).toBeDefined();
  });

  it("I did it, then skip the question: saves done with no answer", () => {
    wrap(<GuidedLesson lesson={lesson} screens={screens} step="try" />);
    click(en.guided.tryDid);
    click(en.guided.howSkip);
    expect(planStore.get().activities.sample).toEqual({ status: "done" });
  });

  it("Later: saves it for later and still lets the lesson finish", () => {
    wrap(<GuidedLesson lesson={lesson} screens={screens} step="try" />);
    click(en.guided.tryLater);
    expect(planStore.get().activities.sample).toEqual({ status: "later" });
    expect(screen.getByText(en.guided.savedLater)).toBeDefined();
    click(en.guided.finish);
    expect(planStore.get().done).toEqual(["sample"]);
    expect(screen.getByText(en.lessons.markedDone)).toBe(document.activeElement);
  });

  it("ends with where to get help and a one-tap When to call", () => {
    wrap(<GuidedLesson lesson={lesson} screens={screens} step="finish" next={other} />);
    expect(screen.getByText(en.lessons.getHelp)).toBeDefined();
    expect(screen.getByRole("link", { name: en.nav.whenToCall }).getAttribute("href")).toBe(
      "/when-to-call",
    );
    expect(screen.getByRole("link", { name: `${en.lessons.next}: Other lesson` })).toBeDefined();
  });

  it("opens on a named step, and on the first screen for an unknown one", () => {
    expect(startIndex(screens, "try")).toBe(4);
    expect(startIndex(screens, "nope")).toBe(0);
    expect(startIndex(screens, null)).toBe(0);
  });

  it.each(screens.map((s) => s.type))("has no axe violations on the %s screen", async (type) => {
    const { container } = wrap(<GuidedLesson lesson={lesson} screens={screens} step={type} />);
    if (type === "sort") fireEvent.click(screen.getByRole("radio", { name: "Sleep" }));
    if (type === "try") click(en.guided.tryDid);
    expect(await axeViolations(container)).toEqual([]);
  });

  // CLAUDE.md: medical wording is never shown without the placeholder label. A caregiver can open
  // any screen of a guided lesson straight from a link, so every screen carries the Draft tag.
  it.each(screens.map((s) => s.type))(
    "shows the Draft tag, and no draft box, on the %s screen of a draft",
    (type) => {
      wrap(<GuidedLesson lesson={lesson} screens={screens} step={type} />);
      expect(screen.getByRole("heading", { level: 1, name: lesson.title })).toBeDefined();
      const tag = document.querySelector(".guided-progress .tag--draft");
      expect(tag?.textContent).toBe(en.draftLabel);
      // One word on screen; screen readers hear the whole label from the tag itself.
      expectDraftTagsSayNotReviewed(document.body);
      expect(screen.queryByText(en.draftLabel)).toBeNull();
      // Sighted people open the whole sentence from the badge at the foot.
      expectDraftBadgeAtFoot(document.body);
    },
  );

  it.each(screens.map((s) => s.type))(
    "shows no Draft tag on the %s screen once approved",
    (type) => {
      const signedOff: Lesson = {
        ...lesson,
        status: "approved",
        approvedBy: "Sample Clinician",
        approvedOn: "2027-01-05",
      };
      wrap(<GuidedLesson lesson={signedOff} screens={screens} step={type} />);
      expect(screen.getByRole("heading", { level: 1, name: lesson.title })).toBeDefined();
      expect(screen.queryByText(en.lessons.draftTag)).toBeNull();
      expect(document.querySelector(".page-draft")).toBeNull();
    },
  );

  it("the last screen does not say the lesson is done until Finish is tapped", () => {
    wrap(<GuidedLesson lesson={lesson} screens={screens} step="finish" />);
    expect(screen.getByRole("heading", { name: en.guided.finishTitle })).toBeDefined();
    expect(screen.queryByText(en.lessons.markedDone)).toBeNull();
    expect(planStore.get().done).toEqual([]);
  });

  it("shows the short Lesson done bar after Finish, and not when a done lesson is opened again", () => {
    wrap(<GuidedLesson lesson={lesson} screens={screens} step="finish" />);
    expect(screen.queryByText(en.lessons.doneToast)).toBeNull();
    click(en.guided.finish);
    expect(screen.getByText(en.lessons.doneToast)).toBeDefined();
    cleanup();
    wrap(<GuidedLesson lesson={lesson} screens={screens} step="finish" />);
    expect(planStore.get().done).toEqual(["sample"]);
    expect(screen.queryByText(en.lessons.doneToast)).toBeNull();
  });
});

/**
 * ADR 0017: the screens a scrolling lesson's parts move onto, so each screen has about three
 * sentences and at most one question. Made-up sample words.
 */
const shortScreens: LessonScreen[] = [
  { type: "intro", picture: "mat" },
  { type: "learn", text: "First paragraph.\n\nSecond paragraph.", videoPlanned: "A clip." },
  { type: "steps", steps: [{ text: "Sample step one." }, { text: "Sample step two." }] },
  {
    type: "steps",
    steps: [{ text: `${CARE_TEAM_GAP} sample gap. (Placeholder: the care team fills this in.)` }],
  },
  {
    type: "check",
    question: "Which sample is right?",
    choices: [
      { text: "Sample wrong", right: false },
      { text: "Sample right", right: true },
    ],
    explain: "Sample explanation.",
  },
  {
    type: "check",
    question: "And this one?",
    choices: [
      { text: "Yes", right: true },
      { text: "No", right: false },
    ],
    explain: "Second explanation.",
  },
  { type: "finish" },
];
const shortLesson: Lesson = {
  ...lesson,
  id: "short",
  title: "Sample short lesson",
  screens: shortScreens,
};

describe("short screens: goal, plain text, steps and one quick check a screen (ADR 0017)", () => {
  const at = (i: number) => {
    render(
      <MemoryRouter>
        <main>
          <GuidedLesson lesson={shortLesson} screens={shortScreens} />
        </main>
      </MemoryRouter>,
    );
    for (let n = 0; n < i; n += 1) {
      // A check screen shows Next only after a pick.
      const radio = screen.queryAllByRole("radio")[0];
      if (radio) fireEvent.click(radio);
      const forward =
        screen.queryByRole("button", { name: en.guided.start }) ??
        screen.queryByRole("button", { name: en.guided.next });
      if (!forward) throw new Error(`no way forward from screen ${String(n + 1)}`);
      fireEvent.click(forward);
    }
  };

  it("an intro with no text shows the lesson's goal", () => {
    at(0);
    expect(screen.getByRole("heading", { level: 2, name: en.lessons.goal })).toBeDefined();
    expect(screen.getByText("A goal.")).toBeDefined();
  });

  it("a learn screen with no heading shows each paragraph, and focus goes to the lesson's h1", () => {
    at(1);
    expect(screen.getByText("First paragraph.").tagName).toBe("P");
    expect(screen.getByText("Second paragraph.").tagName).toBe("P");
    expect(screen.queryByRole("heading", { level: 2, name: /paragraph/ })).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: shortLesson.title })).toBe(
      document.activeElement,
    );
  });

  it("steps keep counting across screens, and a care-team gap is marked", () => {
    at(2);
    expect(screen.getByRole("heading", { level: 2, name: en.lessons.steps })).toBe(
      document.activeElement,
    );
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Sample step one.",
      "Sample step two.",
    ]);
    fireEvent.click(screen.getByRole("button", { name: en.guided.next }));
    const list = screen.getByRole("list");
    expect(list.getAttribute("start")).toBe("3");
    expect(list.style.counterReset).toBe("step 2");
    expect(screen.getByText(`${en.lessons.careTeamNote}:`)).toBeDefined();
    expect(
      screen.getByText(/sample gap\. \(Placeholder: the care team fills this in\.\)/),
    ).toBeDefined();
    expect(stepsBefore(shortScreens, 3)).toBe(2);
  });

  it("a check screen: one question, feedback after a pick, then Next", () => {
    at(4);
    expect(screen.getByRole("heading", { level: 2, name: en.lessons.checkTitle })).toBe(
      document.activeElement,
    );
    expect(screen.getAllByRole("group")).toHaveLength(1);
    expect(screen.getByRole("group", { name: "Which sample is right?" })).toBeDefined();
    expect(screen.queryByRole("button", { name: en.guided.next })).toBeNull();
    const group = screen.getByRole("group", { name: "Which sample is right?" });
    const status = within(group).getByRole("status");
    fireEvent.click(screen.getByRole("radio", { name: "Sample wrong" }));
    expect(status.textContent).toBe(`${en.lessons.checkNotQuite} ${en.lessons.checkTryAnother}`);
    fireEvent.click(screen.getByRole("radio", { name: "Sample right" }));
    expect(status.textContent).toBe(`${en.lessons.checkRight} Sample explanation.`);
    expect(localStorage.getItem("tummy-plan")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: en.guided.next }));
    // The next check starts fresh: its own question, nothing picked, no Next yet.
    expect(screen.getByRole("group", { name: "And this one?" })).toBeDefined();
    expect(screen.queryByRole("button", { name: en.guided.next })).toBeNull();
    const next = screen.getByRole("group", { name: "And this one?" });
    expect(within(next).getByRole("status").textContent).toBe("");
  });

  it("numbers check screens in order, for research events", () => {
    expect(checkNumber(shortScreens, 4)).toBe(1);
    expect(checkNumber(shortScreens, 5)).toBe(2);
  });

  it("a finish with no text still marks the lesson done and says where to get help", () => {
    at(6);
    expect(screen.getByText(en.lessons.getHelp)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: en.guided.finish }));
    expect(planStore.get().done).toEqual(["short"]);
  });

  it.each(shortScreens.map((s, i) => [i, s.type] as const))(
    "screen %i (%s): no axe violations, the Draft tag, no draft box",
    async (i) => {
      at(i);
      const [firstChoice] = screen.queryAllByRole("radio");
      if (firstChoice) fireEvent.click(firstChoice);
      expect(shortLesson.status).toBe("placeholder");
      expect(document.querySelector(".guided-progress .tag--draft")).not.toBeNull();
      expectDraftTagsSayNotReviewed(document.body);
      expect(screen.queryByText(en.draftLabel)).toBeNull();
      expect(await axeViolations(document.body)).toEqual([]);
      expectDraftBadgeAtFoot(document.body);
    },
  );
});

describe("safety basics on a learn screen", () => {
  const basics = "Baby awake, always watched, on a firm, flat surface.";
  const basicsScreens: LessonScreen[] = [
    { type: "intro", picture: "mat" },
    { type: "learn", text: `${basics}\n\nSample teaching one. Sample teaching two.` },
    { type: "finish" },
  ];
  const basicsLesson: Lesson = { ...shortLesson, screens: basicsScreens };

  it("knows the basics paragraph and nothing else", () => {
    expect(isSafetyBasics(basics)).toBe(true);
    expect(isSafetyBasics(`  ${basics}`)).toBe(true);
    expect(isSafetyBasics("Sample teaching one.")).toBe(false);
    expect(isSafetyBasics("Keep your baby awake, always watched.")).toBe(false);
    expect(isSafetyBasics("Baby awake, always watched.")).toBe(true);
    // Teaching that only starts with the basics stays prose.
    expect(isSafetyBasics(`${basics} Lay your baby down. Then smile.`)).toBe(false);
  });

  it("shows the basics as one checked line, word for word, and the teaching as paragraphs", async () => {
    const { container } = render(
      <MemoryRouter>
        <main>
          <GuidedLesson lesson={basicsLesson} screens={basicsScreens} />
        </main>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: en.guided.start }));
    const line = screen.getByText(basics);
    expect(line.closest(".safety-line")).not.toBeNull();
    expect(line.closest(".lead")).toBeNull();
    expect(screen.getByText("Sample teaching one. Sample teaching two.").className).toBe("lead");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("short lines on a learn or try screen", () => {
  const listScreens: LessonScreen[] = [
    { type: "intro", picture: "mat" },
    {
      type: "learn",
      heading: "Sample learn",
      picture: "welcome",
      text: "Sample lead.\n\n- First short line.\n- Second short line.",
      videoPlanned: "A sample planned video.",
    },
    {
      type: "try",
      heading: "Sample try",
      text: "- Try line one.\n- Try line two.",
    },
    { type: "finish" },
  ];
  const listLesson: Lesson = { ...shortLesson, screens: listScreens };

  it("shows a paragraph whose lines start with a dash as a list, in order, with no dashes", async () => {
    const { container } = render(
      <MemoryRouter>
        <main>
          <GuidedLesson lesson={listLesson} screens={listScreens} />
        </main>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: en.guided.start }));
    expect(screen.getByText("Sample lead.").className).toBe("lead");
    const list = screen.getByRole("list");
    expect(list.className).toBe("lesson-lines");
    expect(list.getAttribute("role")).toBe("list");
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(["First short line.", "Second short line."]);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("uses the learn screen's picture on the video frame, and the mat when it names none", () => {
    const { container } = render(
      <MemoryRouter>
        <GuidedLesson lesson={listLesson} screens={listScreens} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: en.guided.start }));
    expect(container.querySelector(".video-slot [data-scene]")?.getAttribute("data-scene")).toBe(
      "welcome",
    );
    cleanup();
    const noPicture = listScreens.map((s) =>
      s.type === "learn"
        ? { type: "learn" as const, heading: s.heading, text: s.text, videoPlanned: s.videoPlanned }
        : s,
    );
    const again = render(
      <MemoryRouter>
        <GuidedLesson lesson={{ ...shortLesson, screens: noPicture }} screens={noPicture} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: en.guided.start }));
    expect(
      again.container.querySelector(".video-slot [data-scene]")?.getAttribute("data-scene"),
    ).toBe("mat");
  });

  it("shows the try screen's lines as a list too", () => {
    render(
      <MemoryRouter>
        <GuidedLesson lesson={listLesson} screens={listScreens} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: en.guided.start }));
    fireEvent.click(screen.getByRole("button", { name: en.guided.next }));
    expect(screen.getByRole("heading", { name: "Sample try" })).toBeDefined();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Try line one.",
      "Try line two.",
    ]);
  });
});

describe("photo-ready frames (ADR 0017)", () => {
  const words = en.photoAlt as Record<string, string>;
  afterEach(() => {
    delete words["sample-photo"];
  });
  const photo = { src: "/media/sample.jpg", alt: "sample-photo", credit: "Sample Studio" };

  it("with no photo, a screen shows its drawing, as before", () => {
    // "guide" has no sample photo (ADR 0020), so its drawing shows.
    const { container } = wrap(<ScreenPicture scene="guide" tone={1} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg.illustration")).not.toBeNull();
    expect(container.querySelector(".photo-slot")).toBeNull();
  });

  it("with no photo, a scene that has a sample photo shows it, decorative, with no credit", () => {
    const { container } = wrap(<ScreenPicture scene="mat" tone={1} />);
    expect(container.querySelector("img.illustration--photo")?.getAttribute("alt")).toBe("");
    expect(container.querySelector(".photo-slot")).toBeNull();
    expect(container.querySelector("figcaption")).toBeNull();
  });

  it("with a photo, it shows the photo with its description from the word list, and the credit", async () => {
    words["sample-photo"] = "A sample baby on a sample mat.";
    const { container } = wrap(<ScreenPicture scene="mat" tone={1} photo={photo} />);
    const img = screen.getByRole("img", { name: "A sample baby on a sample mat." });
    expect(img.getAttribute("src")).toBe("/media/sample.jpg");
    expect(
      screen.getByText(fill(en.guided.photoCredit, { credit: "Sample Studio" })),
    ).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("never shows a photo whose description is missing from the word list: the drawing stays", () => {
    const { container } = wrap(<ScreenPicture scene="guide" tone={1} photo={photo} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg.illustration")).not.toBeNull();
  });

  it("never shows a photo whose description is missing, on a scene with a sample photo either", () => {
    const { container } = wrap(<ScreenPicture scene="mat" tone={1} photo={photo} />);
    expect(container.querySelector('img[src$="sample.jpg"]')).toBeNull();
    expect(container.querySelector(".photo-slot")).toBeNull();
    expect(container.querySelector("figcaption")).toBeNull();
    expect(container.querySelector("img.illustration--photo")).not.toBeNull();
  });

  it("every screen with a picture can carry a photo: intro, remember, try and finish", () => {
    words["sample-photo"] = "A sample photo.";
    const withPhotos: LessonScreen[] = [
      { type: "intro", text: "Sample intro.", picture: "guide", photo },
      { type: "remember", panels: [{ heading: "Play", text: "Awake.", picture: "mat", photo }] },
      { type: "try", heading: "Sample activity", text: "Try it.", picture: "chest", photo },
      { type: "finish", text: "Sample finish.", photo },
    ];
    for (const s of withPhotos) {
      const { container, unmount } = wrap(
        <GuidedLesson
          lesson={{ ...lesson, screens: withPhotos }}
          screens={withPhotos}
          step={s.type}
        />,
      );
      expect(container.querySelectorAll("img.photo-slot__img"), s.type).toHaveLength(1);
      unmount();
    }
  });

  it("a remember panel or try screen with a photo and no drawing named still shows the photo", async () => {
    words["sample-photo"] = "A sample photo.";
    const photoOnly: LessonScreen[] = [
      { type: "intro", text: "Sample intro." },
      { type: "remember", panels: [{ heading: "Play", text: "Awake.", photo }] },
      { type: "try", heading: "Sample activity", text: "Try it.", photo },
      { type: "finish", text: "Sample finish." },
    ];
    for (const step of ["remember", "try"]) {
      const { container, unmount } = wrap(
        <GuidedLesson lesson={{ ...lesson, screens: photoOnly }} screens={photoOnly} step={step} />,
      );
      expect(screen.getByRole("img", { name: "A sample photo." }).tagName, step).toBe("IMG");
      expect(
        screen.getByText(fill(en.guided.photoCredit, { credit: "Sample Studio" })),
      ).toBeDefined();
      expect(await axeViolations(container)).toEqual([]);
      // If the photo cannot be loaded, the guide drawing takes its place and its description.
      fireEvent.error(screen.getByRole("img", { name: "A sample photo." }));
      expect(container.querySelector("img"), step).toBeNull();
      expect(container.querySelector("svg.illustration"), step).not.toBeNull();
      unmount();
    }
  });

  it("a remember panel or try screen with neither a photo nor a drawing shows no picture", () => {
    const { container } = wrap(<GuidedLesson lesson={lesson} screens={screens} step="try" />);
    expect(container.querySelector(".guided__screen .illustration")).toBeNull();
    expect(container.querySelector(".photo-slot")).toBeNull();
  });

  it("the photo's credit goes with the photo: not under the drawing shown when it fails to load", async () => {
    words["sample-photo"] = "A sample baby on a sample mat.";
    const credit = fill(en.guided.photoCredit, { credit: "Sample Studio" });
    const { container } = wrap(<ScreenPicture scene="mat" tone={1} photo={photo} />);
    expect(screen.getByText(credit)).toBeDefined();
    fireEvent.error(screen.getByRole("img", { name: "A sample baby on a sample mat." }));
    expect(container.querySelector("img")).toBeNull();
    expect(screen.queryByText(credit)).toBeNull();
    expect(container.querySelector("figcaption")).toBeNull();
    // The drawing still carries the photo's description.
    expect(screen.getByRole("img", { name: "A sample baby on a sample mat." }).tagName).toBe("svg");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("activity check-in", () => {
  const all = [lesson, other];
  /** Saved "later" on an earlier visit: save, then start a new visit. */
  const savedEarlier = (id: string) => {
    planStore.saveActivity(id, "later");
    resetCheckInVisit();
  };

  it("waits for a later visit: never asks about something saved a minute ago", () => {
    planStore.saveActivity("sample", "later");
    wrap(<ActivityCheckIn lessons={all} currentLessonId="other" />);
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();
    resetCheckInVisit();
    wrap(<ActivityCheckIn lessons={all} currentLessonId="other" />);
    expect(screen.getByRole("dialog", { name: en.guided.checkInTitle })).toBeDefined();
  });

  it("coming back after a long time away is a new visit; a short break is not", () => {
    planStore.saveActivity("sample", "later");
    onVisibility(true, 1_000);
    onVisibility(false, 1_000 + NEW_VISIT_AFTER_MS - 1);
    expect(pendingActivity(planStore.get().activities, all, "other")).toBeNull();
    onVisibility(true, 5_000);
    onVisibility(false, 5_000 + NEW_VISIT_AFTER_MS);
    expect(pendingActivity(planStore.get().activities, all, "other")?.heading).toBe(
      "Sample activity",
    );
  });

  it("finds a saved activity from another lesson, never the one open", () => {
    savedEarlier("sample");
    const { activities } = planStore.get();
    expect(pendingActivity(activities, all, "other")?.heading).toBe("Sample activity");
    expect(pendingActivity(activities, all, "sample")).toBeNull();
  });

  it("ignores activities that are done or whose check-in was closed", () => {
    planStore.saveActivity("sample", "done");
    expect(pendingActivity(planStore.get().activities, all, "other")).toBeNull();
    savedEarlier("sample");
    planStore.closeCheckIn("sample");
    expect(pendingActivity(planStore.get().activities, all, "other")).toBeNull();
  });

  it("asks once per visit, naming the activity", () => {
    savedEarlier("sample");
    wrap(<ActivityCheckIn lessons={all} currentLessonId="other" />);
    expect(screen.getByRole("dialog", { name: en.guided.checkInTitle })).toBeDefined();
    expect(screen.getByText(/"Sample activity"/)).toBeDefined();
    cleanup();
    wrap(<ActivityCheckIn lessons={all} currentLessonId="other" />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Yes: asks how it went and saves it as done", () => {
    savedEarlier("sample");
    wrap(<ActivityCheckIn lessons={all} currentLessonId="other" />);
    click(en.guided.checkInYes);
    expect(screen.getByRole("heading", { name: en.guided.howTitle })).toBe(document.activeElement);
    click(en.guided.how["really-well"]);
    expect(planStore.get().activities.sample).toEqual({ status: "done", how: "really-well" });
  });

  it("Not yet: keeps it saved, so a later visit can ask again", () => {
    savedEarlier("sample");
    wrap(<ActivityCheckIn lessons={all} currentLessonId="other" />);
    click(en.guided.checkInNotYet);
    expect(planStore.get().activities.sample).toEqual({ status: "later" });
    expect(pendingActivity(planStore.get().activities, all, "other")).not.toBeNull();
  });

  it("Close and don't ask again: keeps it saved and stops asking", () => {
    savedEarlier("sample");
    wrap(<ActivityCheckIn lessons={all} currentLessonId="other" />);
    click(en.guided.checkInClose);
    expect(planStore.get().activities.sample).toEqual({ status: "later", checkInClosed: true });
  });

  it("Try it now links to that lesson's activity", () => {
    savedEarlier("sample");
    wrap(<ActivityCheckIn lessons={all} currentLessonId="other" />);
    expect(screen.getByRole("link", { name: en.guided.checkInGo }).getAttribute("href")).toBe(
      "/lessons/sample?step=try",
    );
  });

  it("has no axe violations when open", async () => {
    savedEarlier("sample");
    const { container } = wrap(<ActivityCheckIn lessons={all} currentLessonId="other" />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("research events on the lesson screens (Block 10)", () => {
  /** Walks the whole sample lesson: intro, learn, sort both pictures, remember, try, finish. */
  function walkLesson() {
    wrap(<GuidedLesson lesson={lesson} screens={screens} />);
    click(en.guided.start);
    click(en.guided.practice);
    fireEvent.click(screen.getByRole("radio", { name: "Play" }));
    click(en.guided.sortNext);
    fireEvent.click(screen.getByRole("radio", { name: "Sleep" }));
    click(en.guided.sortDone);
    click(en.guided.gotIt);
    click(en.guided.tryDid);
    click(en.guided.how.okay);
    click(en.guided.finish);
  }

  afterEach(() => {
    setRecorderDepsForTest(null);
    vi.restoreAllMocks();
  });

  it("while the study is off, the whole lesson stores and sends nothing for research", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const openSpy = vi.spyOn(indexedDB, "open");
    walkLesson();
    await new Promise((r) => setTimeout(r, 0));
    const urls = fetchSpy.mock.calls.map(([input]) =>
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
    );
    expect(urls.filter((url) => url.includes("/api/study"))).toEqual([]);
    expect(openSpy.mock.calls.filter(([name]) => name === STUDY_DB_NAME)).toEqual([]);
    expect((await indexedDB.databases()).map((d) => d.name)).not.toContain(STUDY_DB_NAME);
  });

  it("while the study is off, the check-in stores and sends nothing for research", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const openSpy = vi.spyOn(indexedDB, "open");
    const all = [lesson, other];
    planStore.saveActivity("sample", "later");
    resetCheckInVisit();
    wrap(<ActivityCheckIn lessons={all} currentLessonId="other" />);
    click(en.guided.checkInYes);
    click(en.guided.how.okay);
    await new Promise((r) => setTimeout(r, 0));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(openSpy.mock.calls.filter(([name]) => name === STUDY_DB_NAME)).toEqual([]);
  });

  it("while on, with consent, the lesson records the events in order (made-up data)", async () => {
    const events: StudyEventWire[] = [];
    setRecorderDepsForTest({
      isDemo: false,
      participantId: () => "1c7f4a3b-6d2e-4f80-9bac-1d2e3f4a5b6c",
      studyEnabled: () => Promise.resolve(true),
      outbox: {
        add: (e) => {
          events.push(e);
          return Promise.resolve();
        },
        peek: () => Promise.resolve([]),
        remove: () => Promise.resolve(),
        wipe: () => Promise.resolve(),
      },
    });
    walkLesson();
    for (let i = 0; i < 20; i += 1) await new Promise((r) => setTimeout(r, 0));
    const summary = events.map((e) =>
      e.type === "screen_view"
        ? `screen ${String(e.screen)}`
        : e.type === "check_answer"
          ? `${e.itemId}=${e.choice}`
          : e.type,
    );
    expect(summary).toEqual([
      "lesson_start",
      "screen 1",
      "screen 2",
      "screen 3",
      "picture-1=choice-1",
      "picture-2=choice-2",
      "screen 4",
      // The try screen's own effect runs before the player's, as React runs child effects first.
      "activity_offered",
      "screen 5",
      "activity_choice",
      "activity_how",
      "screen 6",
      "lesson_finish",
    ]);
    expect(events.every((e) => !("lessonId" in e) || e.lessonId === "sample")).toBe(true);
  });

  it("a check screen's answer is recorded by its place among the checks (made-up data)", async () => {
    const events: StudyEventWire[] = [];
    setRecorderDepsForTest({
      isDemo: false,
      participantId: () => "1c7f4a3b-6d2e-4f80-9bac-1d2e3f4a5b6c",
      studyEnabled: () => Promise.resolve(true),
      outbox: {
        add: (e) => {
          events.push(e);
          return Promise.resolve();
        },
        peek: () => Promise.resolve([]),
        remove: () => Promise.resolve(),
        wipe: () => Promise.resolve(),
      },
    });
    wrap(<GuidedLesson lesson={shortLesson} screens={shortScreens} step="check" />);
    fireEvent.click(screen.getByRole("radio", { name: "Sample right" }));
    click(en.guided.next);
    fireEvent.click(screen.getByRole("radio", { name: "No" }));
    for (let i = 0; i < 20; i += 1) await new Promise((r) => setTimeout(r, 0));
    const answers = events.flatMap((e) =>
      e.type === "check_answer" ? [`${e.itemId}=${e.choice}`] : [],
    );
    expect(answers).toEqual(["check-1=choice-2", "check-2=choice-2"]);
  });
});
