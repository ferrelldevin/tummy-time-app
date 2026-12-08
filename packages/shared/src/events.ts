import { z } from "./zod.js";

/**
 * Research events (Block 10, ADR 0012, docs/data-map.md "study_events").
 *
 * The one list of what the app may record for a study. It comes from the Data dictionary tab of
 * the requirements trace Sheet and is a draft until the client confirms it; changing it is an
 * edit here and in the Sheet, not a rebuild.
 *
 * Nothing here is ever recorded while the study is switched off (see apps/web/src/study/ and
 * apps/api/src/study/). Every value is a fixed choice, a number, an ID or a content version.
 * Never free text, a name, an exact date, a device ID or a network address:
 * test/events.test.ts fails the build if any string field takes free text.
 */

/** A UUID in its lowercase, dashed form. */
const uuid = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
  .pipe(z.uuid());

/** A lesson, item or tag ID as the content files spell them: lowercase words joined by dashes. */
const slug = z
  .string()
  .max(64)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

/** A content version from a lesson's front matter. */
const contentVersion = z.number().int().min(1).max(9999);

/** A screen's place in a guided lesson, counted from 1. */
const screen = z.number().int().min(1).max(12);

/**
 * The app's version from package.json, for example "0.1.0": three numbers and nothing else,
 * so this field cannot carry letters at all.
 */
const appVersion = z
  .string()
  .max(20)
  .regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/);

export const activityHowChoices = ["really-well", "okay", "a-little-hard", "had-to-stop"] as const;
export const checkInResults = ["shown", "yes", "not-yet", "closed", "try-now"] as const;
export const mediaActions = ["play", "replay", "transcript", "audio"] as const;

/**
 * A study participant's answers (docs/data-map.md, "study_participants"): fixed choices and
 * ranges only. The age and birth ranges match the "Getting started" choices on the phone.
 */
export const relationshipChoices = [
  "mother",
  "father",
  "other-parent",
  "grandparent",
  "other-family",
  "other-caregiver",
] as const;
export const firstChildChoices = ["yes", "no", "prefer-not"] as const;
export const childrenCountChoices = ["1", "2", "3-plus"] as const;
export const infantAgeBands = ["0-1m", "1-2m", "2-4m", "4-6m", "6m-plus"] as const;
export const bornEarlyBands = ["on-time", "34-36", "28-33", "before-28", "not-sure"] as const;
export const languageChoices = ["en", "es"] as const;

/** What the phone sends for each event, besides the shared fields below. */
export const studyEventSchemas = {
  visit_start: z.strictObject({ type: z.literal("visit_start"), appVersion }),
  visit_end: z.strictObject({
    type: z.literal("visit_end"),
    lessonId: slug.optional(),
    screen: screen.optional(),
  }),
  screen_view: z.strictObject({
    type: z.literal("screen_view"),
    lessonId: slug,
    contentVersion,
    screen,
  }),
  lesson_start: z.strictObject({ type: z.literal("lesson_start"), lessonId: slug, contentVersion }),
  lesson_finish: z.strictObject({
    type: z.literal("lesson_finish"),
    lessonId: slug,
    contentVersion,
  }),
  check_answer: z.strictObject({
    type: z.literal("check_answer"),
    lessonId: slug,
    contentVersion,
    /** The quick check or picture, as the lesson file names it. */
    itemId: slug,
    /** The choice picked, as the lesson file names it. Right or wrong comes from the content. */
    choice: slug,
  }),
  activity_offered: z.strictObject({
    type: z.literal("activity_offered"),
    lessonId: slug,
    contentVersion,
  }),
  activity_choice: z.strictObject({
    type: z.literal("activity_choice"),
    lessonId: slug,
    contentVersion,
    choice: z.enum(["did-it", "later"]),
  }),
  activity_how: z.strictObject({
    type: z.literal("activity_how"),
    lessonId: slug,
    contentVersion,
    how: z.enum(activityHowChoices),
  }),
  checkin_result: z.strictObject({
    type: z.literal("checkin_result"),
    lessonId: slug,
    result: z.enum(checkInResults),
  }),
  log_session: z.strictObject({
    type: z.literal("log_session"),
    durationSeconds: z.number().int().min(1).max(7200),
  }),
  pathway_chosen: z.strictObject({
    type: z.literal("pathway_chosen"),
    pathways: z.array(slug).max(10),
  }),
  media_action: z.strictObject({
    type: z.literal("media_action"),
    lessonId: slug,
    contentVersion,
    action: z.enum(mediaActions),
  }),
} as const;

export type StudyEventType = keyof typeof studyEventSchemas;

/** One event as a screen hands it to recordEvent(). */
export const studyEventBodySchema = z.discriminatedUnion("type", [
  studyEventSchemas.visit_start,
  studyEventSchemas.visit_end,
  studyEventSchemas.screen_view,
  studyEventSchemas.lesson_start,
  studyEventSchemas.lesson_finish,
  studyEventSchemas.check_answer,
  studyEventSchemas.activity_offered,
  studyEventSchemas.activity_choice,
  studyEventSchemas.activity_how,
  studyEventSchemas.checkin_result,
  studyEventSchemas.log_session,
  studyEventSchemas.pathway_chosen,
  studyEventSchemas.media_action,
]);
export type StudyEventBody = z.infer<typeof studyEventBodySchema>;

/**
 * Events in the Data dictionary that a later block fires. Listed so the dictionary and the code
 * can be checked against each other: every dictionary event is either above or here.
 */
export const laterStudyEvents = {
  lesson_left: "Block 12 (worked out at the next visit)",
  revisit_after_wrong: "Block 12",
  activity_tolerance: "Block 13",
  activity_stop_reason: "Block 13 (list from the client)",
  activity_confidence: "Block 13",
  activity_minutes: "Block 13",
  badge_earned: "Block 13",
  consent_research: "Block 15",
  consent_future_contact: "Block 15",
  consent_withdrawn: "Block 15",
  assessment_answer: "Block 15",
  exit_survey_answer: "Block 15",
} as const;

/**
 * The most events one POST /api/study/events carries. 25 of the largest possible events stay
 * under the API's 16 KB body limit (apps/api/test/study/study.test.ts sends that batch).
 */
export const STUDY_BATCH_SIZE = 25;

/** How far ahead of the server a phone's clock may run before an event is refused. */
export const STUDY_MAX_FUTURE_MS = 5 * 60 * 1000;

/** How old an event may be when it arrives (a phone can be offline for a long time). */
export const STUDY_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

/** The fields the outbox adds to every event: a random ID for resending, who, and when. */
const wireFields = {
  id: uuid,
  participantId: uuid,
  phoneTime: z.iso.datetime({ offset: true }),
};
const e = studyEventSchemas;

/** One event as the outbox sends it. */
export const studyEventWireSchema = z.discriminatedUnion("type", [
  e.visit_start.extend(wireFields),
  e.visit_end.extend(wireFields),
  e.screen_view.extend(wireFields),
  e.lesson_start.extend(wireFields),
  e.lesson_finish.extend(wireFields),
  e.check_answer.extend(wireFields),
  e.activity_offered.extend(wireFields),
  e.activity_choice.extend(wireFields),
  e.activity_how.extend(wireFields),
  e.checkin_result.extend(wireFields),
  e.log_session.extend(wireFields),
  e.pathway_chosen.extend(wireFields),
  e.media_action.extend(wireFields),
]);
export type StudyEventWire = z.infer<typeof studyEventWireSchema>;

/** POST /api/study/events: what the phone sends. */
export const studyEventsBatchSchema = z.strictObject({
  events: z.array(studyEventWireSchema).min(1).max(STUDY_BATCH_SIZE),
});
export type StudyEventsBatch = z.infer<typeof studyEventsBatchSchema>;

/**
 * What the API accepts as the envelope: up to STUDY_BATCH_SIZE events, each then checked on its
 * own, so one event the server does not know cannot cost the others.
 */
export const studyEventsEnvelopeSchema = z.strictObject({
  events: z.array(z.unknown()).min(1).max(STUDY_BATCH_SIZE),
});

/** POST /api/study/events answer. The phone drops every event it sent once this arrives. */
export const studyEventsResultSchema = z.strictObject({
  stored: z.number().int().min(0),
  alreadyStored: z.number().int().min(0),
  /** Not stored: another account's or a withdrawn participant, a time out of range, or a repeat. */
  refused: z.number().int().min(0),
});
export type StudyEventsResult = z.infer<typeof studyEventsResultSchema>;

/** GET /api/study/status. Says only whether the study is on: nothing about who approved it. */
export const studyStatusSchema = z.strictObject({ enabled: z.boolean() });
export type StudyStatus = z.infer<typeof studyStatusSchema>;

/**
 * The pathway tags "Getting started" can produce (apps/web/src/plan/pathways.ts, tagsFor).
 * A pathway_chosen event may name only these. A web test checks tagsFor stays inside the list.
 */
export const studyPathwayTags = [
  "core",
  "born-early",
  "starting",
  "crying",
  "going-well",
  "spit-up",
  "equipment",
  "head-turn",
] as const;

/**
 * What the server knows about the lessons, so it can check that an event names a real lesson,
 * screen, quick check, picture and choice (open item A, docs/security-review-stage-b.md).
 * Generated from content/lessons by `pnpm content:versions` into content-index.generated.ts;
 * a web test fails if it is out of date.
 */
/** One version of a lesson, as the server needs it to check an event. */
export interface StudyLessonShape {
  /** How many screens a guided lesson has (0 for a scrolling lesson). */
  screens: number;
  /** For each quick check, how many choices it has. */
  checks: number[];
  /**
   * The most pictures and the most groups in any picture-sort screen of the lesson. A lesson
   * with two sort screens is checked loosely (each limit is the larger of the two); `picture-N`
   * does not say which screen it came from. Recorded in ADR 0012.
   */
  pictures: number;
  groups: number;
}

/**
 * What the server knows about the lessons, so it can check that an event names a real lesson,
 * version, screen, quick check, picture and choice (item A, docs/security-review-stage-b.md).
 * Generated from content/lessons by `pnpm content:versions` into content-index.generated.ts.
 * Every version a lesson has ever had stays in the index, and so does a removed lesson: a phone
 * can hold an event for an older version for up to 90 days.
 */
export interface StudyContentIndex {
  lessons: Record<
    string,
    {
      /** The newest content version. */
      version: number;
      /** Each version that has existed, by its number. */
      versions: Record<string, StudyLessonShape>;
    }
  >;
}

const numbered = (value: string, prefix: string): number | null => {
  const m = new RegExp(`^${prefix}-([1-9][0-9]?)$`).exec(value);
  return m ? Number(m[1]) : null;
};

/**
 * True when every content reference in the event is real: a known lesson and a version it has
 * had; a screen, quick check, picture and choice position that version has; and pathway tags
 * from studyPathwayTags. So no field can carry a word a caregiver typed.
 */
export function isKnownStudyEvent(event: StudyEventBody, index: StudyContentIndex): boolean {
  if (event.type === "pathway_chosen") {
    return event.pathways.every((p) => (studyPathwayTags as readonly string[]).includes(p));
  }
  if (event.type === "visit_start" || event.type === "log_session") return true;
  if (event.type === "visit_end" && event.lessonId === undefined) return event.screen === undefined;
  const lesson = index.lessons[event.lessonId ?? ""];
  if (!lesson) return false;
  // Events without a version (the check-in, the end of a visit) are checked against every
  // version the lesson has had.
  const shapes =
    "contentVersion" in event
      ? [lesson.versions[String(event.contentVersion)]]
      : Object.values(lesson.versions);
  if (shapes.length === 0 || shapes[0] === undefined) return false;
  return shapes.some((shape) => shape !== undefined && fits(event, shape));
}

function fits(event: StudyEventBody, shape: StudyLessonShape): boolean {
  if ("screen" in event && event.screen !== undefined && event.screen > shape.screens) {
    return false;
  }
  if (event.type === "check_answer") {
    const choice = numbered(event.choice, "choice");
    if (choice === null) return false;
    const check = numbered(event.itemId, "check");
    if (check !== null) {
      const choices = shape.checks[check - 1];
      return choices !== undefined && choice <= choices;
    }
    const picture = numbered(event.itemId, "picture");
    return picture !== null && picture <= shape.pictures && choice <= shape.groups;
  }
  return true;
}
