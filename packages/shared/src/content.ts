import { z } from "./zod.js";
import { mixesShortLines, paragraphsOf } from "./short-lines.js";

/**
 * Lesson and safety card files (ADR 0006). Everything in `content/` is checked against these
 * schemas by `packages/shared/test/content.test.ts`, which runs under `pnpm test` and in CI.
 *
 * Messages are written for a person who edits a content file, not for a programmer.
 */

/**
 * The emergency line is fixed text. The safety card schema accepts only this exact sentence and
 * the screen always shows this constant, never the file's copy, so editing a content file
 * cannot drop or change it. Source: docs/knowledge/content-style-guide.md, "Safety wording".
 */
export const EMERGENCY_LINE = "Trouble breathing or turning blue: call 911.";

export const PLACEHOLDER = "placeholder";
export const APPROVED = "approved";

/** A path on our own server, such as /media/step-1.jpg. No scheme, no host, no "//". */
const sameOriginPath = z
  .string()
  .regex(
    /^\/(?![/\\])[^\s\\]*$/,
    "must be a path on our own server that starts with one / (for example /media/step-1.jpg). Links to other websites are not allowed",
  );

const text = z.string().trim().min(1, "cannot be empty");
/** Text that may hold short lines: no paragraph may mix "- " lines with plain ones. */
const linesText = text.refine((value) => !paragraphsOf(value).some(mixesShortLines), {
  error:
    'a paragraph mixes lines that start with "- " and lines that do not: put a blank line between the plain text and the short lines',
});

const lessonId = z
  .string()
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    "use only lowercase letters, numbers and single dashes (for example first-lesson)",
  );

const approval = {
  status: z.enum([PLACEHOLDER, APPROVED], {
    error: 'must be exactly "placeholder" or "approved"',
  }),
  approvedBy: z.string().trim().optional(),
  approvedOn: z.iso.date("must be a date written like YYYY-MM-DD").optional(),
};

/** `approved` needs the clinician's name and the date. This is the rule CI enforces. */
function requireApproval(
  value: { status: string; approvedBy?: string | undefined; approvedOn?: string | undefined },
  ctx: z.RefinementCtx,
): void {
  if (value.status !== APPROVED) {
    return;
  }
  if (!value.approvedBy) {
    ctx.addIssue({
      code: "custom",
      path: ["approvedBy"],
      message:
        'is required when status is "approved": write the name of the clinician who signed off',
    });
  }
  if (!value.approvedOn) {
    ctx.addIssue({
      code: "custom",
      path: ["approvedOn"],
      message:
        'is required when status is "approved": write the date of the sign-off as YYYY-MM-DD',
    });
  }
}

const stepSchema = z
  .strictObject({
    text,
    image: sameOriginPath.optional(),
    alt: z.string().trim().optional(),
  })
  .superRefine((step, ctx) => {
    if (step.image && !step.alt) {
      ctx.addIssue({
        code: "custom",
        path: ["alt"],
        message:
          "is required when a step has an image: describe the picture for someone who cannot see it",
      });
    }
  });

/** The drawings the app can show (apps/web/src/components/Illustration.tsx). */
export const illustrationNames = [
  "welcome",
  "mat",
  "chest",
  "calm",
  "path",
  "idea",
  "lap",
  "crib",
  "tubes",
  "mat-asleep",
  "chest-asleep",
  "guide",
] as const;

/**
 * A quick check (Block 12, drafted early for the client demo). Not a test: there is no score and
 * nothing is sent anywhere. Exactly one choice is right. `explain` is shown once the right answer is picked; a wrong pick
 * says "Not quite" and invites another try.
 */
const checkFields = {
  question: text,
  choices: z
    .array(z.strictObject({ text, right: z.boolean().default(false) }))
    .min(2, "needs at least 2 choices")
    .max(4, "can have at most 4 choices"),
  explain: text,
};
const oneRightChoice = (c: { choices: { right: boolean }[] }) =>
  c.choices.filter((choice) => choice.right).length === 1;
const oneRightMessage = { message: "exactly one choice must have right: true", path: ["choices"] };
const checkSchema = z.strictObject(checkFields).refine(oneRightChoice, oneRightMessage);

/**
 * Guided lessons (ADR 0011): an optional list of screens shown one at a time, in the client's
 * pattern of learn, practice, remember, try it with your baby, finish. Button words come from the
 * string catalog, not from the file, so every lesson's buttons read the same and can be translated.
 * A lesson with `screens` is shown by the guided player; one without keeps the scrolling page.
 */
const picture = z.enum(illustrationNames);
const altText = z.string().trim().min(1, "describe the picture for someone who cannot see it");

/**
 * A photo from the client, for a screen that shows a drawing (ADR 0017). Until a screen has one,
 * and whenever the photo cannot be loaded, the drawing shows in its place. The description is
 * not written here: `alt` names it in the app's word list (apps/web/src/strings/en.ts,
 * `photoAlt`), so it is reviewed and translated with every other word on screen. `credit` says
 * who took it or owns it.
 */
const photo = z.strictObject({
  src: sameOriginPath,
  alt: z
    .string()
    .regex(
      /^[a-z0-9]+(-[a-z0-9]+)*$/,
      "is the name of the photo's description in the app's word list, in lowercase with dashes (for example chest-hold)",
    ),
  credit: text,
});

/** With no `text`, the intro shows the lesson's goal (ADR 0017). */
const introScreen = z.strictObject({
  type: z.literal("intro"),
  text: text.optional(),
  picture: picture.optional(),
  photo: photo.optional(),
});

/**
 * `heading` can be left out when the text has none of its own, such as text moved from a
 * scrolling lesson (ADR 0017). A blank line in `text` starts a new paragraph, and a paragraph
 * whose every line starts with "- " is shown as a list of short lines. `picture` is the scene
 * shown on the video's frame until the video is made (the mat when left out).
 */
const learnScreen = z
  .strictObject({
    type: z.literal("learn"),
    heading: text.optional(),
    text: linesText,
    picture: picture.optional(),
    videoUrl: sameOriginPath.optional(),
    captionsUrl: sameOriginPath.optional(),
    transcript: z.string().trim().optional(),
    videoPlanned: z.string().trim().min(1).optional(),
  })
  .superRefine((screen, ctx) => {
    if (screen.videoUrl && !screen.captionsUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["captionsUrl"],
        message: "is required when there is a video: every video needs captions",
      });
    }
    if (screen.videoUrl && !screen.transcript) {
      ctx.addIssue({
        code: "custom",
        path: ["transcript"],
        message: "is required when there is a video: every video needs a transcript",
      });
    }
  });

/** Sort pictures into groups, one at a time. Not a test: no score, and nothing is saved. */
const sortScreen = z
  .strictObject({
    type: z.literal("sort"),
    question: text,
    groups: z.array(text).min(2, "needs at least 2 groups").max(3, "can have at most 3 groups"),
    items: z
      .array(
        z.strictObject({
          picture,
          alt: altText,
          answer: text,
          explain: text,
        }),
      )
      .min(2, "needs at least 2 pictures")
      .max(6, "can have at most 6 pictures"),
  })
  .superRefine((screen, ctx) => {
    if (new Set(screen.groups).size !== screen.groups.length) {
      ctx.addIssue({
        code: "custom",
        path: ["groups"],
        message: "each group name must be different",
      });
    }
    screen.items.forEach((item, i) => {
      if (!screen.groups.includes(item.answer)) {
        ctx.addIssue({
          code: "custom",
          path: ["items", i, "answer"],
          message: `must be one of the groups: ${screen.groups.join(", ")}`,
        });
      }
    });
  });

const rememberScreen = z.strictObject({
  type: z.literal("remember"),
  panels: z
    .array(
      z.strictObject({
        heading: text,
        text,
        picture: picture.optional(),
        photo: photo.optional(),
      }),
    )
    .min(1, "needs at least 1 panel")
    .max(2, "can have at most 2 panels"),
  note: text.optional(),
});

/** One practice activity to do with the baby. "Later" is saved on the phone (docs/data-map.md). */
const tryScreen = z.strictObject({
  type: z.literal("try"),
  heading: text,
  text: linesText,
  picture: picture.optional(),
  photo: photo.optional(),
  /** What the care team still has to say (for example, how long). Shown as a marked gap. */
  careTeam: text.optional(),
});

/**
 * Numbered steps, up to 3 on one screen (ADR 0017), so a scrolling lesson's steps can be shown a
 * few at a time. Numbering carries on from the steps screens before it. A step that starts with
 * "CARE TEAM:" is shown as a marked gap, as on the scrolling page.
 */
const stepsScreen = z.strictObject({
  type: z.literal("steps"),
  steps: z
    .array(stepSchema)
    .min(1, "needs at least 1 step")
    .max(3, "can have at most 3 steps: put the rest on the next steps screen"),
});

/** One quick check on its own screen (ADR 0017): one question, its choices, feedback after a pick. */
const checkScreen = z
  .strictObject({ type: z.literal("check"), ...checkFields })
  .refine(oneRightChoice, oneRightMessage);

/** With no `text`, the last screen shows only the buttons and where to get help (ADR 0017). */
const finishScreen = z.strictObject({
  type: z.literal("finish"),
  text: text.optional(),
  picture: picture.optional(),
  photo: photo.optional(),
});

export const screenSchema = z.discriminatedUnion(
  "type",
  [
    introScreen,
    learnScreen,
    sortScreen,
    rememberScreen,
    stepsScreen,
    checkScreen,
    tryScreen,
    finishScreen,
  ],
  { error: "type must be one of: intro, learn, sort, remember, steps, check, try, finish" },
);

export type LessonPhoto = z.infer<typeof photo>;

export type LessonScreen = z.infer<typeof screenSchema>;

/** The rules for a whole list of screens: starts with intro, ends with finish, one activity. */
function checkScreens(screens: LessonScreen[], ctx: z.RefinementCtx): void {
  if (screens[0]?.type !== "intro") {
    ctx.addIssue({
      code: "custom",
      path: ["screens", 0],
      message: 'the first screen must be type "intro"',
    });
  }
  if (screens.at(-1)?.type !== "finish") {
    ctx.addIssue({
      code: "custom",
      path: ["screens", screens.length - 1],
      message: 'the last screen must be type "finish"',
    });
  }
  for (const only of ["intro", "finish", "try"] as const) {
    if (screens.filter((s) => s.type === only).length > 1) {
      ctx.addIssue({
        code: "custom",
        path: ["screens"],
        message: `can have only one "${only}" screen`,
      });
    }
  }
}

/** Raw HTML is not allowed in lesson text. The page also refuses to show it (see Markdown.tsx). */
const HTML_TAG = /<\/?[a-z!][^>]*>/i;

export const lessonSchema = z
  .strictObject({
    id: lessonId,
    title: text,
    goal: text,
    body: z
      .string()
      .refine((b) => !HTML_TAG.test(b), "raw HTML is not allowed: use plain Markdown only"),
    steps: z.array(stepSchema).default([]),
    videoUrl: sameOriginPath.optional(),
    captionsUrl: sameOriginPath.optional(),
    transcript: z.string().trim().optional(),
    checks: z.array(checkSchema).max(3, "can have at most 3 quick checks").default([]),
    /**
     * The content version (Block 10, ADR 0012). Raise it by one whenever the lesson's words,
     * pictures or screens change, so research events say which version a caregiver saw.
     * content/lesson-versions.json records each version's fingerprint; a test checks it.
     */
    version: z.number().int().min(1).max(9999),
    /** Where the lesson sits in a plan: lower comes first. */
    order: z.number().int().min(0).max(999).default(500),
    /** About how long the lesson takes to read, in whole minutes. */
    minutes: z.number().int().min(1).max(30).default(2),
    illustration: z.enum(illustrationNames).optional(),
    /** What the video will show, until the client records it. Shown in the video's empty slot. */
    videoPlanned: z.string().trim().min(1).optional(),
    pathways: z
      .array(z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lowercase tags with dashes"))
      .default([]),
    /**
     * Lesson order (ADR 0013). The lesson stays locked until the caregiver finishes ALL of these
     * lessons. Leave out for a lesson that is always open. The index checks that each ID names a
     * real lesson and that every lesson can be reached.
     */
    opensAfter: z.array(lessonId).max(4, "can name at most 4 lessons").default([]),
    /** The client's number for this lesson in her lesson map, such as 1a (ADR 0013). */
    code: z
      .string()
      .regex(/^[1-9][a-z]$/, "must be a module number and a letter, such as 1a")
      .optional(),
    /**
     * In the client's lesson map but not written yet (ADR 0013). It is listed as "Coming soon",
     * never opens, and has no words: no body, steps, checks or screens.
     */
    planned: z.boolean().default(false),
    /** A guided lesson's screens (ADR 0011). Leave out for a scrolling lesson. */
    screens: z
      .array(screenSchema)
      .min(3, "needs at least 3 screens: intro, one more, and finish")
      .max(12, "can have at most 12 screens")
      .optional(),
    ...approval,
  })
  .superRefine((lesson, ctx) => {
    requireApproval(lesson, ctx);
    if (lesson.screens) {
      checkScreens(lesson.screens, ctx);
      // The guided player shows only the screens, so anything here would never reach a family.
      // That includes the Markdown text under the settings (ADR 0017): it moves onto a "learn"
      // screen, word for word. A video's captions and transcript go with it, on the screen.
      if (lesson.body !== "") {
        ctx.addIssue({
          code: "custom",
          path: ["body"],
          message:
            'a lesson with screens shows only its screens: move the text under the settings onto a "learn" screen, word for word',
        });
      }
      if (
        lesson.steps.length > 0 ||
        lesson.checks.length > 0 ||
        lesson.videoUrl !== undefined ||
        lesson.captionsUrl !== undefined ||
        lesson.transcript !== undefined ||
        lesson.videoPlanned !== undefined
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["screens"],
          message:
            'a lesson with screens shows only its screens: move its steps, quick checks and video onto screens ("steps", "check" and "learn")',
        });
      }
    }
    if (
      lesson.planned &&
      (lesson.body !== "" ||
        lesson.steps.length > 0 ||
        lesson.checks.length > 0 ||
        lesson.screens !== undefined ||
        lesson.videoUrl !== undefined)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["planned"],
        message:
          "a planned lesson is not written yet: leave out its words, steps, checks and screens",
      });
    }
    if (lesson.opensAfter.includes(lesson.id)) {
      ctx.addIssue({
        code: "custom",
        path: ["opensAfter"],
        message: "cannot name the lesson itself: it would never open",
      });
    }
    if (lesson.videoUrl) {
      if (!lesson.captionsUrl) {
        ctx.addIssue({
          code: "custom",
          path: ["captionsUrl"],
          message: "is required when there is a video: every video needs captions",
        });
      }
      if (!lesson.transcript) {
        ctx.addIssue({
          code: "custom",
          path: ["transcript"],
          message: "is required when there is a video: every video needs a transcript",
        });
      }
    }
  });

export type Lesson = z.infer<typeof lessonSchema>;

export const safetyCardSchema = z
  .strictObject({
    emergencyLine: z.literal(EMERGENCY_LINE, {
      error: `must be exactly: ${EMERGENCY_LINE}`,
    }),
    callToday: z.array(text).min(1, "needs at least one item"),
    ...approval,
  })
  .superRefine(requireApproval);

export type SafetyCard = z.infer<typeof safetyCardSchema>;

/**
 * Words a clinician signs off that live in the app's word list, not in a content file (ADR 0019):
 * the "Baby crying?" coach, and the lines shown on every lesson. Their sign-off is kept in
 * content/word-list-signoffs.json, one entry per group, with the same rules as a lesson.
 */
export const wordListGroups = ["baby-crying", "every-lesson"] as const;
export type WordListGroup = (typeof wordListGroups)[number];

const wordListSignOff = z.strictObject({ ...approval }).superRefine(requireApproval);

export const wordListSignOffsSchema = z.strictObject({
  "baby-crying": wordListSignOff,
  "every-lesson": wordListSignOff,
});

export type WordListSignOffs = z.infer<typeof wordListSignOffsSchema>;

export type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export function describeIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const where = issue.path.length > 0 ? issue.path.join(".") : "file";
    return `${where}: ${issue.message}`;
  });
}

function parseJsonFile<T>(source: string, schema: z.ZodType<T>): ParseResult<T> {
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch {
    return { ok: false, errors: ["file: is not valid JSON (check commas, quotes and brackets)"] };
  }
  const result = schema.safeParse(data);
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, errors: describeIssues(result.error) };
}

/** Reads the safety card file (JSON). */
export function parseSafetyCardFile(source: string): ParseResult<SafetyCard> {
  return parseJsonFile(source, safetyCardSchema);
}

/** Reads content/word-list-signoffs.json (ADR 0019). */
export function parseWordListSignOffsFile(source: string): ParseResult<WordListSignOffs> {
  return parseJsonFile(source, wordListSignOffsSchema);
}
