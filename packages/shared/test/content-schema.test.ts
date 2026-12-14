import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { EMERGENCY_LINE, parseSafetyCardFile, parseWordListSignOffsFile } from "../src/index.js";
import { buildLessonIndex, parseLessonFile } from "../src/lesson-files.js";

// This test is the content gate. It runs under `pnpm test`, so CI runs it on every pull request.
// It replaces the Block 1 placeholder, which only failed on any file. Now every file is parsed.
const contentDir = fileURLToPath(new URL("../../../content/", import.meta.url));
const lessonsDir = `${contentDir}lessons/`;

const read = (path: string) => readFileSync(path, "utf8");
const lessonFiles = readdirSync(lessonsDir).filter((f) => f !== ".gitkeep");

/** A valid lesson file to start from. Tests change one thing at a time. */
function lessonFile(settings: string, body = "Some text."): string {
  return `---\nid: sample\nversion: 1\ntitle: Sample\ngoal: A sample goal.\nstatus: placeholder\n${settings}---\n\n${body}\n`;
}
const errorsOf = (source: string) => {
  const result = parseLessonFile("sample.md", source);
  return result.ok ? [] : result.errors;
};

describe("content/ folder", () => {
  it("holds only the files we know how to check", () => {
    const top = readdirSync(contentDir).sort();
    // lesson-versions.json (Block 10) and approvals.json (Block 14) are checked by
    // apps/web/src/content/content.test.ts. word-list-signoffs.json (ADR 0019) is checked below.
    expect(top).toEqual([
      "README.md",
      "approvals.json",
      "lesson-versions.json",
      "lessons",
      "safety-card.json",
      "word-list-signoffs.json",
    ]);
    for (const file of lessonFiles) {
      expect(file, "lesson files end in .md").toMatch(/\.md$/);
    }
  });

  it("has at least one lesson", () => {
    expect(lessonFiles.length).toBeGreaterThan(0);
  });

  it.each(lessonFiles)("lesson %s matches the schema", (file) => {
    const result = parseLessonFile(file, read(`${lessonsDir}${file}`));
    expect(result.ok ? [] : result.errors).toEqual([]);
  });

  it("the safety card matches the schema", () => {
    const result = parseSafetyCardFile(read(`${contentDir}safety-card.json`));
    expect(result.ok ? [] : result.errors).toEqual([]);
  });

  it("every lesson and the safety card are still placeholders (no clinician sign-off yet)", () => {
    const files = readdirSync(lessonsDir).filter((f) => f.endsWith(".md"));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const lesson = parseLessonFile(file, read(`${lessonsDir}${file}`));
      expect(lesson.ok && lesson.value.status, file).toBe("placeholder");
    }
    const card = parseSafetyCardFile(read(`${contentDir}safety-card.json`));
    expect(card.ok && card.value.status).toBe("placeholder");
  });
});

describe("word-list sign-offs (ADR 0019)", () => {
  const placeholder = { status: "placeholder" };
  const errors = (value: unknown) => {
    const result = parseWordListSignOffsFile(JSON.stringify(value));
    return result.ok ? [] : result.errors;
  };

  it("the file matches the schema, and nothing in it is signed off yet", () => {
    const result = parseWordListSignOffsFile(read(`${contentDir}word-list-signoffs.json`));
    expect(result.ok ? [] : result.errors).toEqual([]);
    expect(result.ok && Object.values(result.value).map((g) => g.status)).toEqual([
      "placeholder",
      "placeholder",
    ]);
  });

  it("needs both groups and no others", () => {
    expect(errors({ "baby-crying": placeholder })).not.toEqual([]);
    expect(
      errors({ "baby-crying": placeholder, "every-lesson": placeholder, extra: placeholder }),
    ).not.toEqual([]);
  });

  it("needs a name and a date for an approved group, as a lesson does", () => {
    const found = errors({ "baby-crying": { status: "approved" }, "every-lesson": placeholder });
    expect(found.some((e) => e.includes("approvedBy"))).toBe(true);
    expect(found.some((e) => e.includes("approvedOn"))).toBe(true);
    expect(
      errors({
        "baby-crying": {
          status: "approved",
          approvedBy: "Sample Clinician",
          approvedOn: "2000-01-01",
        },
        "every-lesson": placeholder,
      }),
    ).toEqual([]);
  });

  it("refuses an unknown key in a group and a file that is not JSON", () => {
    expect(
      errors({ "baby-crying": { status: "placeholder", note: "x" }, "every-lesson": placeholder }),
    ).not.toEqual([]);
    expect(parseWordListSignOffsFile("{").ok).toBe(false);
  });
});

describe("approval rule", () => {
  it("rejects an approved lesson with no name and no date", () => {
    const errors = errorsOf(lessonFile("").replace("status: placeholder", "status: approved"));
    expect(errors.some((e) => e.startsWith("approvedBy:"))).toBe(true);
    expect(errors.some((e) => e.startsWith("approvedOn:"))).toBe(true);
  });

  it("rejects an approved lesson whose name is only spaces", () => {
    const source = lessonFile('approvedBy: "   "\napprovedOn: 2000-01-01\n').replace(
      "status: placeholder",
      "status: approved",
    );
    expect(errorsOf(source).some((e) => e.startsWith("approvedBy:"))).toBe(true);
  });

  it("rejects a date that is not a date", () => {
    const source = lessonFile("approvedBy: Sample Clinician\napprovedOn: soon\n").replace(
      "status: placeholder",
      "status: approved",
    );
    expect(errorsOf(source).some((e) => e.startsWith("approvedOn:"))).toBe(true);
  });

  it("accepts an approved lesson with a name and a date", () => {
    const source = lessonFile("approvedBy: Sample Clinician\napprovedOn: 2000-01-01\n").replace(
      "status: placeholder",
      "status: approved",
    );
    expect(errorsOf(source)).toEqual([]);
  });

  it("rejects an approved safety card with no name and date", () => {
    const result = parseSafetyCardFile(
      JSON.stringify({ emergencyLine: EMERGENCY_LINE, callToday: ["Item"], status: "approved" }),
    );
    expect(result.ok).toBe(false);
    expect(result.ok ? [] : result.errors.map((e) => e.split(":")[0])).toEqual([
      "approvedBy",
      "approvedOn",
    ]);
  });

  it("rejects a status other than placeholder or approved", () => {
    expect(errorsOf(lessonFile("").replace("status: placeholder", "status: final")).length).toBe(1);
  });
});

describe("images and video", () => {
  it("rejects a step image with no alt text", () => {
    const errors = errorsOf(lessonFile("steps:\n  - text: Step\n    image: /media/a.jpg\n"));
    expect(errors).toEqual([expect.stringMatching(/^steps\.0\.alt: is required/)]);
  });

  it("rejects a step image whose alt text is only spaces", () => {
    const errors = errorsOf(
      lessonFile('steps:\n  - text: Step\n    image: /media/a.jpg\n    alt: "  "\n'),
    );
    expect(errors).toHaveLength(1);
  });

  it("accepts a step image with alt text", () => {
    expect(
      errorsOf(lessonFile("steps:\n  - text: Step\n    image: /media/a.jpg\n    alt: A drawing\n")),
    ).toEqual([]);
  });

  it("rejects a video with no captions and no transcript", () => {
    const errors = errorsOf(lessonFile("videoUrl: /media/v.mp4\n"));
    expect(errors.some((e) => e.startsWith("captionsUrl:"))).toBe(true);
    expect(errors.some((e) => e.startsWith("transcript:"))).toBe(true);
  });

  it("rejects a video with captions but no transcript", () => {
    const errors = errorsOf(lessonFile("videoUrl: /media/v.mp4\ncaptionsUrl: /media/v.vtt\n"));
    expect(errors).toEqual([expect.stringMatching(/^transcript:/)]);
  });

  it("accepts a video with captions and a transcript", () => {
    expect(
      errorsOf(
        lessonFile(
          "videoUrl: /media/v.mp4\ncaptionsUrl: /media/v.vtt\ntranscript: Words spoken.\n",
        ),
      ),
    ).toEqual([]);
  });

  it.each([
    "https://example.com/v.mp4",
    "//example.com/v.mp4",
    "http://example.com/a.jpg",
    "javascript:alert(1)",
    "data:text/html,hi",
    "media/relative.mp4",
    "/\\example.com/v.mp4",
  ])("rejects an asset that is not on our own server: %s", (path) => {
    const video = errorsOf(
      lessonFile(`videoUrl: '${path}'\ncaptionsUrl: /media/v.vtt\ntranscript: Words.\n`),
    );
    expect(video.some((e) => e.startsWith("videoUrl:"))).toBe(true);
    const image = errorsOf(
      lessonFile(`steps:\n  - text: Step\n    image: '${path}'\n    alt: A drawing\n`),
    );
    expect(image.some((e) => e.startsWith("steps.0.image:"))).toBe(true);
  });
});

describe("other rules", () => {
  it("rejects a misspelled setting name instead of ignoring it", () => {
    expect(errorsOf(lessonFile("aprovedBy: Someone\n")).length).toBe(1);
  });

  it("rejects raw HTML in the lesson text", () => {
    const errors = errorsOf(lessonFile("", "Hello <script>alert(1)</script>"));
    expect(errors).toEqual([expect.stringMatching(/^body: raw HTML is not allowed/)]);
  });

  it("rejects a file whose name and id disagree", () => {
    const result = parseLessonFile("other-name.md", lessonFile(""));
    expect(result.ok ? [] : result.errors[0]).toMatch(/must match/);
  });

  it("rejects a file with no settings block", () => {
    expect(errorsOf("Just text.").length).toBe(1);
  });

  it("rejects settings that are not valid YAML", () => {
    expect(errorsOf("---\nid: [unclosed\n---\ntext")[0]).toMatch(/not valid YAML/);
  });

  it("accepts a quick check with exactly one right choice", () => {
    const good =
      "checks:\n  - question: Q\n    explain: Because.\n    choices:\n" +
      "      - text: A\n        right: true\n      - text: B\n";
    expect(errorsOf(lessonFile(good))).toEqual([]);
    expect(errorsOf(lessonFile("checks: []\n"))).toEqual([]);
  });

  it("refuses a quick check with no right choice, two right choices, or no explanation", () => {
    const none =
      "checks:\n  - question: Q\n    explain: E\n    choices:\n      - text: A\n      - text: B\n";
    const two =
      "checks:\n  - question: Q\n    explain: E\n    choices:\n" +
      "      - text: A\n        right: true\n      - text: B\n        right: true\n";
    const noExplain =
      "checks:\n  - question: Q\n    choices:\n      - text: A\n        right: true\n      - text: B\n";
    expect(errorsOf(lessonFile(none)).join()).toMatch(/exactly one choice/);
    expect(errorsOf(lessonFile(two)).join()).toMatch(/exactly one choice/);
    expect(errorsOf(lessonFile(noExplain)).join()).toMatch(/explain/);
  });

  it("refuses an illustration the app cannot draw", () => {
    expect(errorsOf(lessonFile("illustration: unicorn\n")).length).toBe(1);
    expect(errorsOf(lessonFile("illustration: mat\n"))).toEqual([]);
  });
});

describe("safety card emergency line", () => {
  const card = (line: string) =>
    parseSafetyCardFile(
      JSON.stringify({ emergencyLine: line, callToday: ["Item"], status: "placeholder" }),
    );

  it("is exactly the fixed sentence", () => {
    expect(EMERGENCY_LINE).toBe("Trouble breathing or turning blue: call 911.");
  });

  it("is accepted when unchanged", () => {
    expect(card(EMERGENCY_LINE).ok).toBe(true);
  });

  it.each(["Call 911.", "Trouble breathing or turning blue: call 911", ""])(
    "is refused when changed to %j",
    (line) => {
      expect(card(line).ok).toBe(false);
    },
  );

  it("is refused when left out", () => {
    expect(
      parseSafetyCardFile(JSON.stringify({ callToday: ["Item"], status: "placeholder" })).ok,
    ).toBe(false);
  });

  it("is refused when the file is not valid JSON", () => {
    expect(parseSafetyCardFile("{ not json").ok).toBe(false);
  });

  it("needs at least one call today item", () => {
    const result = parseSafetyCardFile(
      JSON.stringify({ emergencyLine: EMERGENCY_LINE, callToday: [], status: "placeholder" }),
    );
    expect(result.ok).toBe(false);
  });
});

describe("adding a lesson takes one file and no code change", () => {
  const first = lessonFile("").replace("id: sample", "id: a-first");
  const second = lessonFile("").replace("id: sample", "id: b-second").replace("Sample", "Second");

  it("a new file in the folder becomes a new lesson in the index", () => {
    const before = buildLessonIndex({ "/content/lessons/a-first.md": first });
    expect(before.lessons.map((l) => l.id)).toEqual(["a-first"]);
    const after = buildLessonIndex({
      "/content/lessons/a-first.md": first,
      "/content/lessons/b-second.md": second,
    });
    expect(after.lessons.map((l) => l.id)).toEqual(["a-first", "b-second"]);
    expect(after.problems).toEqual([]);
  });

  it("a bad file is reported and left out, and the good ones stay", () => {
    const index = buildLessonIndex({
      "/content/lessons/a-first.md": first,
      "/content/lessons/bad.md": "not a lesson",
    });
    expect(index.lessons.map((l) => l.id)).toEqual(["a-first"]);
    expect(index.problems.map((p) => p.file)).toEqual(["/content/lessons/bad.md"]);
  });

  it("the real lesson folder builds into an index with no problems", () => {
    const files = Object.fromEntries(lessonFiles.map((f) => [f, read(`${lessonsDir}${f}`)]));
    const index = buildLessonIndex(files);
    expect(index.problems).toEqual([]);
    expect(index.lessons).toHaveLength(lessonFiles.length);
  });
});

describe("guided lesson screens (ADR 0011)", () => {
  /** A valid guided lesson: every screen type once. Tests change one thing at a time. */
  const screens = `screens:
  - type: intro
    text: Let's learn.
    picture: guide
  - type: learn
    heading: Awake to play
    text: Play time on the tummy.
    videoPlanned: A short clip.
  - type: sort
    question: Which is it?
    groups: [Tummy time, Safe sleep]
    items:
      - picture: mat
        alt: A baby awake on a mat.
        answer: Tummy time
        explain: Awake and watched.
      - picture: crib
        alt: A baby asleep on their back.
        answer: Safe sleep
        explain: On the back to sleep.
  - type: remember
    panels:
      - heading: Tummy to play
        text: Awake and watched.
  - type: try
    heading: Your turn
    text: Try it with your baby.
    careTeam: how long to start with
  - type: finish
    text: Well done.
`;
  // No text under the settings: a lesson with screens shows only its screens (ADR 0017).
  const withScreens = (s: string) => lessonFile(s, "");

  it("accepts a lesson with every screen type", () => {
    expect(errorsOf(withScreens(screens))).toEqual([]);
  });

  it("must start with intro and end with finish", () => {
    const noIntro = screens.replace("type: intro", "type: finish");
    expect(errorsOf(withScreens(noIntro)).join(" ")).toMatch(/first screen must be type "intro"/);
    const noFinish = screens.replace("  - type: finish\n    text: Well done.\n", "");
    expect(errorsOf(withScreens(noFinish)).join(" ")).toMatch(/last screen must be type "finish"/);
  });

  it("allows only one activity", () => {
    const two = screens.replace(
      "  - type: finish",
      "  - type: try\n    heading: Again\n    text: Once more.\n  - type: finish",
    );
    expect(errorsOf(withScreens(two)).join(" ")).toMatch(/only one "try" screen/);
  });

  it("rejects a sort answer that is not one of the groups", () => {
    const bad = screens.replace("answer: Safe sleep", "answer: Bedtime");
    expect(errorsOf(withScreens(bad)).join(" ")).toMatch(/must be one of the groups/);
  });

  it("needs alt text on every sort picture", () => {
    const bad = screens.replace("    alt: A baby awake on a mat.\n", "");
    expect(errorsOf(withScreens(bad)).length).toBeGreaterThan(0);
  });

  it("needs captions and a transcript when a learn screen has a video", () => {
    const bad = screens.replace("videoPlanned: A short clip.", "videoUrl: /media/clip.mp4");
    const errors = errorsOf(withScreens(bad)).join(" ");
    expect(errors).toMatch(/every video needs captions/);
    expect(errors).toMatch(/every video needs a transcript/);
  });

  it("refuses an unknown screen type and a picture that does not exist", () => {
    expect(
      errorsOf(withScreens(screens.replace("type: remember", "type: quiz"))).join(" "),
    ).toMatch(/type must be one of/);
    expect(errorsOf(withScreens(screens.replace("picture: guide", "picture: photo")))).not.toEqual(
      [],
    );
  });

  it("leaves scrolling lessons alone: screens is optional", () => {
    const result = parseLessonFile("sample.md", lessonFile(""));
    expect(result.ok && result.value.screens).toBeUndefined();
  });
});

describe("screens for short, one-question steps (ADR 0017)", () => {
  /** A scrolling lesson's parts, moved onto screens: goal, text, steps, a quick check. */
  const screens = `screens:
  - type: intro
  - type: learn
    text: |-
      First part.

      Second part.
  - type: steps
    steps:
      - text: Step one.
      - text: "CARE TEAM: step two. (Placeholder: the care team fills this in.)"
  - type: check
    question: Which is it?
    choices:
      - text: This one
        right: true
      - text: That one
    explain: This one is right.
  - type: finish
`;

  it("accepts an intro and finish with no text, a learn screen with no heading, steps and a check", () => {
    const result = parseLessonFile("sample.md", lessonFile(screens, ""));
    expect(result.ok ? [] : result.errors).toEqual([]);
    if (!result.ok) return;
    expect(result.value.screens?.map((s) => s.type)).toEqual([
      "intro",
      "learn",
      "steps",
      "check",
      "finish",
    ]);
  });

  it("allows 1 to 3 steps on one steps screen", () => {
    const none = screens.replace(
      '    steps:\n      - text: Step one.\n      - text: "CARE TEAM: step two. (Placeholder: the care team fills this in.)"\n',
      "    steps: []\n",
    );
    expect(errorsOf(lessonFile(none, "")).join(" ")).toMatch(/at least 1 step/);
    const four = screens.replace(
      "      - text: Step one.\n",
      "      - text: Step one.\n      - text: A.\n      - text: B.\n",
    );
    expect(errorsOf(lessonFile(four, "")).join(" ")).toMatch(/at most 3 steps/);
  });

  it("needs a step picture's alt text on a steps screen too", () => {
    const bad = screens.replace(
      "      - text: Step one.\n",
      "      - text: Step one.\n        image: /media/a.jpg\n",
    );
    expect(errorsOf(lessonFile(bad, "")).join(" ")).toMatch(/alt: is required/);
  });

  it("holds a check screen to the quick-check rules: one right choice, an explanation", () => {
    const noRight = screens.replace("        right: true\n", "");
    expect(errorsOf(lessonFile(noRight, "")).join(" ")).toMatch(/exactly one choice/);
    const noExplain = screens.replace("    explain: This one is right.\n", "");
    expect(errorsOf(lessonFile(noExplain, ""))).not.toEqual([]);
  });

  it("refuses steps, quick checks or a video outside the screens of a guided lesson", () => {
    for (const extra of [
      "steps:\n  - text: Hidden step.\n",
      "checks:\n  - question: Hidden?\n    choices:\n      - text: A\n        right: true\n      - text: B\n    explain: Hidden.\n",
      "videoPlanned: A hidden video.\n",
      // Captions and a transcript belong to a video, which goes on a learn screen with them.
      "captionsUrl: /media/hidden.vtt\n",
      "transcript: A hidden transcript.\n",
    ]) {
      expect(errorsOf(lessonFile(`${extra}${screens}`, "")).join(" ")).toMatch(
        /shows only its screens/,
      );
    }
  });

  it("refuses text under the settings of a guided lesson: the player would never show it", () => {
    const errors = errorsOf(lessonFile(screens, "Baby awake, always watched."));
    expect(errors).toEqual([
      'body: a lesson with screens shows only its screens: move the text under the settings onto a "learn" screen, word for word',
    ]);
    // Only blank lines under the settings is no text at all.
    expect(errorsOf(lessonFile(screens, "\n\n"))).toEqual([]);
  });

  it("still lets a scrolling lesson (no screens) keep its text, captions and transcript", () => {
    const scrolling =
      "videoUrl: /media/a.mp4\ncaptionsUrl: /media/a.vtt\ntranscript: What the video says.\n";
    expect(errorsOf(lessonFile(scrolling, "Baby awake, always watched."))).toEqual([]);
  });

  it("takes an optional photo (path on our server, a word-list key, a credit) where a screen has a picture", () => {
    const photo = (indent: string) =>
      `${indent}photo:\n${indent}  src: /media/photos/chest.jpg\n${indent}  alt: chest-hold\n${indent}  credit: Sample Photo Studio\n`;
    const withPhotos = screens
      .replace("  - type: intro\n", `  - type: intro\n    picture: chest\n${photo("    ")}`)
      .replace("  - type: finish\n", `  - type: finish\n${photo("    ")}`);
    expect(errorsOf(lessonFile(withPhotos, ""))).toEqual([]);
    const elsewhere = withPhotos.replace(
      "src: /media/photos/chest.jpg",
      "src: https://example.test/a.jpg",
    );
    expect(errorsOf(lessonFile(elsewhere, "")).join(" ")).toMatch(/path on our own server/);
    const words = withPhotos.replace("alt: chest-hold", "alt: A baby on a chest");
    expect(errorsOf(lessonFile(words, "")).join(" ")).toMatch(/word list/);
    const noCredit = withPhotos.replace("  credit: Sample Photo Studio\n", "");
    expect(errorsOf(lessonFile(noCredit, ""))).not.toEqual([]);
  });
});

describe("lesson order: opensAfter, code and planned (ADR 0013)", () => {
  const file = (id: string, settings = "", body = "Some text.") =>
    lessonFile(settings, body).replace("id: sample", `id: ${id}`);
  const index = (files: Record<string, string>) =>
    buildLessonIndex(
      Object.fromEntries(Object.entries(files).map(([id, src]) => [`/lessons/${id}.md`, src])),
    );

  it("is optional: a lesson with none of them is always open and written", () => {
    const result = parseLessonFile("sample.md", lessonFile(""));
    expect(result.ok && result.value.opensAfter).toEqual([]);
    expect(result.ok && result.value.code).toBeUndefined();
    expect(result.ok && result.value.planned).toBe(false);
  });

  it("refuses a lesson that waits for itself", () => {
    expect(errorsOf(lessonFile("opensAfter: [sample]\n")).join(" ")).toMatch(/itself/);
  });

  it("accepts the client's numbers, and refuses anything else", () => {
    const result = parseLessonFile("sample.md", lessonFile("code: 2c\n"));
    expect(result.ok && result.value.code).toBe("2c");
    expect(errorsOf(lessonFile("code: 2C\n")).join(" ")).toMatch(/such as 1a/);
    expect(errorsOf(lessonFile("code: lesson-1\n")).join(" ")).toMatch(/such as 1a/);
  });

  it("refuses a planned lesson that has words in it", () => {
    expect(errorsOf(lessonFile("planned: true\n")).join(" ")).toMatch(/not written yet/);
    expect(errorsOf(lessonFile("planned: true\n", ""))).toEqual([]);
  });

  it("accepts a lesson that waits for two lessons, and one that waits for a planned lesson", () => {
    const result = index({
      gate: file("gate"),
      begin: file("begin", "opensAfter: [gate]\n"),
      both: file("both", "opensAfter: [gate, begin]\n"),
      cues: file("cues", "opensAfter: [both]\nplanned: true\n", ""),
      later: file("later", "opensAfter: [cues, both]\n"),
    });
    expect(result.problems).toEqual([]);
    expect(result.lessons).toHaveLength(5);
  });

  it("reports and leaves out a lesson that waits for a lesson that does not exist", () => {
    const result = index({ gate: file("gate"), next: file("next", "opensAfter: [gaet]\n") });
    expect(result.lessons.map((l) => l.id)).toEqual(["gate"]);
    expect(result.problems).toEqual([
      { file: "next.md", errors: ["opensAfter: no lesson is called gaet"] },
    ]);
  });

  it("reports two lessons with the same client number", () => {
    const result = index({ a: file("a", "code: 1a\n"), b: file("b", "code: 1a\n") });
    expect(result.lessons).toEqual([]);
    expect(result.problems[0]?.errors[0]).toBe("code: 1a is used by a and b");
  });

  it("reports and leaves out lessons that wait on each other and could never open", () => {
    const result = index({
      gate: file("gate"),
      a: file("a", "opensAfter: [b]\n"),
      b: file("b", "opensAfter: [a]\n"),
      c: file("c", "opensAfter: [gate, a]\n"),
    });
    expect(result.lessons.map((l) => l.id)).toEqual(["gate"]);
    expect(result.problems.map((p) => p.file).sort()).toEqual(["a.md", "b.md", "c.md"]);
  });
});
