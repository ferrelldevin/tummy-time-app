import type { FastifyInstance } from "fastify";
import {
  STUDY_MAX_AGE_MS,
  STUDY_MAX_FUTURE_MS,
  isKnownStudyEvent,
  studyContentIndex,
  studyEventsEnvelopeSchema,
  studyEventWireSchema,
  studyEventsResultSchema,
  studyStatusSchema,
  type StudyEventWire,
} from "@tummy/shared";
import type { Clock } from "../auth/clock.js";
import { defineAccountRoute, type GuardDeps } from "../auth/guard.js";
import type { NewStudyEvent } from "../db/account-scope.js";
import { ApiError, defineRoute } from "../http/api-rules.js";
import type { StudySettings } from "./config.js";

/**
 * Research events (Block 10, ADR 0012).
 *
 * - GET /api/study/status answers { enabled } and nothing else. No sign-in needed: it says only
 *   whether the study is on.
 * - POST /api/study/events stores a batch of events for the signed-in account's participants.
 *   While the study is off it answers 404 and stores nothing. While on, each event is checked
 *   again here, on its own (the phone checked it first). An event that fails the list, whose
 *   participant is not this account's, has withdrawn, or had not consented yet at that time,
 *   or whose time is outside the window, is refused and counted; the rest are stored. A resent
 *   event ID is stored once.
 */

export interface StudyRouteDeps extends GuardDeps {
  clock: Clock;
  study: StudySettings;
}

/** One event as one row. Each event's fields go into the few columns the data map allows. */
export function toRow(event: StudyEventWire): Omit<NewStudyEvent, "serverTime"> {
  const base = {
    id: event.id,
    participantId: event.participantId,
    type: event.type,
    phoneTime: new Date(event.phoneTime),
  };
  switch (event.type) {
    case "visit_start":
      return { ...base, value: event.appVersion };
    case "visit_end":
      return { ...base, lessonId: event.lessonId ?? null, screen: event.screen ?? null };
    case "screen_view":
      return {
        ...base,
        lessonId: event.lessonId,
        contentVersion: event.contentVersion,
        screen: event.screen,
      };
    case "lesson_start":
    case "lesson_finish":
    case "activity_offered":
      return { ...base, lessonId: event.lessonId, contentVersion: event.contentVersion };
    case "check_answer":
      return {
        ...base,
        lessonId: event.lessonId,
        contentVersion: event.contentVersion,
        itemId: event.itemId,
        value: event.choice,
      };
    case "activity_choice":
      return {
        ...base,
        lessonId: event.lessonId,
        contentVersion: event.contentVersion,
        value: event.choice,
      };
    case "activity_how":
      return {
        ...base,
        lessonId: event.lessonId,
        contentVersion: event.contentVersion,
        value: event.how,
      };
    case "checkin_result":
      return { ...base, lessonId: event.lessonId, value: event.result };
    case "log_session":
      return { ...base, value: String(event.durationSeconds) };
    case "pathway_chosen":
      return { ...base, value: event.pathways.length > 0 ? event.pathways.join(",") : null };
    case "media_action":
      return {
        ...base,
        lessonId: event.lessonId,
        contentVersion: event.contentVersion,
        value: event.action,
      };
  }
}

export function registerStudyRoutes(app: FastifyInstance, deps: StudyRouteDeps): void {
  defineRoute(app, {
    method: "GET",
    url: "/api/study/status",
    response: studyStatusSchema,
    handler: () => ({ enabled: deps.study.enabled }),
  });

  defineAccountRoute(
    app,
    { db: deps.db, sessions: deps.sessions },
    {
      method: "POST",
      url: "/api/study/events",
      body: studyEventsEnvelopeSchema,
      response: studyEventsResultSchema,
      handler: async ({ body, account }) => {
        if (!deps.study.enabled) {
          // Nothing is ever written while off. (A request with no session or a broken envelope
          // is refused before this line, with 401 or 400, so "off" is only certain to look
          // like 404 to a signed-in phone sending a well-formed batch.)
          throw new ApiError(404, "not_found");
        }
        const now = deps.clock.now();
        // Each event is checked on its own: one the server does not know (for example from a
        // newer phone during a deploy) is refused and counted, and the rest are still stored.
        const valid: StudyEventWire[] = [];
        for (const raw of body.events) {
          const parsed = studyEventWireSchema.safeParse(raw);
          if (!parsed.success) continue;
          // Every lesson, screen, check, picture, choice and tag must be one the lesson files
          // have (open item A): a slug field can then carry no word a caregiver typed.
          if (!isKnownStudyEvent(parsed.data, studyContentIndex)) continue;
          const t = new Date(parsed.data.phoneTime).getTime();
          if (t > now.getTime() + STUDY_MAX_FUTURE_MS || t < now.getTime() - STUDY_MAX_AGE_MS) {
            continue;
          }
          valid.push(parsed.data);
        }
        // One ID twice in one batch counts once.
        const unique = [...new Map(valid.map((e) => [e.id, e])).values()];
        const { stored, alreadyStored } = await account.study.insertEvents(unique.map(toRow), now);
        return { stored, alreadyStored, refused: body.events.length - stored - alreadyStored };
      },
    },
  );
}
