import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  STUDY_BATCH_SIZE,
  STUDY_MAX_AGE_MS,
  STUDY_MAX_FUTURE_MS,
  studyEventsResultSchema,
  studyStatusSchema,
  type StudyEventBody,
  type StudyEventWire,
} from "@tummy/shared";
import { SAME_SITE } from "../same-site.js";
import {
  authTestApp,
  cookieHeader,
  signUp,
  type AuthTestApp,
  type SignedUp,
} from "../auth/helpers.js";
import { loadStudySettings } from "../../src/study/config.js";

/**
 * Research events (Block 10, ADR 0012), through the real app, sign-in guard and database.
 * Every account, participant and event here is made up and removed afterwards.
 */

/** A participant row, as consent will make one in Block 15. Made directly for these tests. */
async function addParticipant(t: AuthTestApp, accountId: string, withdrawn = false) {
  const res = await t.raw.query<{ id: string }>(
    `INSERT INTO study_participants (account_id, consent_version, consented_at, relationship, withdrawn_at)
     VALUES ($1, 1, $2, 'mother', $3) RETURNING id`,
    // Consented a day before the test clock's "now", so the events below come after consent.
    [accountId, new Date(t.clock.now().getTime() - 86_400_000), withdrawn ? new Date() : null],
  );
  const id = res.rows[0]?.id;
  if (!id) throw new Error("no participant");
  return id;
}

function event(
  t: AuthTestApp,
  participantId: string,
  extra: Record<string, unknown> = {},
): StudyEventWire {
  return {
    type: "lesson_start",
    lessonId: "why-tummy-time",
    contentVersion: 1,
    id: randomUUID(),
    participantId,
    phoneTime: new Date(t.clock.now().getTime() - 60_000).toISOString(),
    ...extra,
  };
}

function post(t: AuthTestApp, token: string, events: unknown[]) {
  return t.app.inject({
    method: "POST",
    url: "/api/study/events",
    headers: { ...SAME_SITE, ...cookieHeader(token) },
    payload: { events },
  });
}

async function countRows(t: AuthTestApp, table: "study_events" | "study_participants") {
  const res = await t.raw.query<{ n: string }>(`SELECT count(*) AS n FROM ${table}`);
  return Number(res.rows[0]?.n);
}

describe("the study switch", () => {
  it("is off unless both settings are given", () => {
    expect(loadStudySettings({}).enabled).toBe(false);
    expect(loadStudySettings({ STUDY_ENABLED: "true" }).enabled).toBe(false);
    expect(loadStudySettings({ STUDY_ENABLED: "true" }).warning).toMatch(/stays OFF/);
    expect(loadStudySettings({ STUDY_IRB_APPROVAL: "IRB-1234" }).enabled).toBe(false);
    expect(loadStudySettings({ STUDY_ENABLED: "false", STUDY_IRB_APPROVAL: "IRB-1" }).enabled).toBe(
      false,
    );
    expect(
      loadStudySettings({ STUDY_ENABLED: "true", STUDY_IRB_APPROVAL: "IRB-1234" }).enabled,
    ).toBe(true);
  });

  it("refuses a value that is not true or false", () => {
    expect(() => loadStudySettings({ STUDY_ENABLED: "yes" })).toThrow(/STUDY_ENABLED/);
  });
});

describe("study routes while the study is off (the default)", () => {
  let t: AuthTestApp;
  let a: SignedUp;
  beforeAll(async () => {
    t = await authTestApp();
    a = await signUp(t);
  });
  afterAll(async () => {
    await t.close();
  });

  it("status says off", async () => {
    const res = await t.app.inject({ method: "GET", url: "/api/study/status" });
    expect(res.statusCode).toBe(200);
    expect(studyStatusSchema.parse(res.json())).toEqual({ enabled: false });
  });

  it("refuses events as if the route did not exist, and stores nothing", async () => {
    const participant = await addParticipant(t, a.accountId);
    const before = await countRows(t, "study_events");
    const res = await post(t, a.token, [event(t, participant)]);
    expect(res.statusCode).toBe(404);
    expect(await countRows(t, "study_events")).toBe(before);
  });
});

describe("study routes while the study is on (made-up data only)", () => {
  let t: AuthTestApp;
  let a: SignedUp;
  let b: SignedUp;
  let pa: string;
  let pb: string;
  beforeAll(async () => {
    t = await authTestApp({ app: { study: { enabled: true } } });
    a = await signUp(t);
    b = await signUp(t);
    pa = await addParticipant(t, a.accountId);
    pb = await addParticipant(t, b.accountId);
  });
  afterAll(async () => {
    await t.close();
  });

  it("status says on", async () => {
    const res = await t.app.inject({ method: "GET", url: "/api/study/status" });
    expect(res.json()).toEqual({ enabled: true });
  });

  it("needs a signed-in account", async () => {
    const res = await t.app.inject({
      method: "POST",
      url: "/api/study/events",
      headers: SAME_SITE,
      payload: { events: [event(t, pa)] },
    });
    expect(res.statusCode).toBe(401);
  });

  it("stores each kind of event in its columns", async () => {
    const wire = (body: StudyEventBody): StudyEventWire => ({
      ...body,
      id: randomUUID(),
      participantId: pa,
      phoneTime: t.clock.now().toISOString(),
    });
    const events = [
      wire({ type: "visit_start", appVersion: "0.1.0" }),
      wire({
        type: "check_answer",
        lessonId: "why-tummy-time",
        contentVersion: 1,
        itemId: "check-1",
        choice: "choice-2",
      }),
      wire({
        type: "screen_view",
        lessonId: "what-counts-as-tummy-time",
        contentVersion: 1,
        screen: 3,
      }),
      wire({ type: "log_session", durationSeconds: 120 }),
      wire({ type: "pathway_chosen", pathways: ["core", "equipment"] }),
    ];
    const res = await post(t, a.token, events);
    expect(res.statusCode, res.body).toBe(200);
    expect(studyEventsResultSchema.parse(res.json())).toEqual({
      stored: 5,
      alreadyStored: 0,
      refused: 0,
    });
    const rows = await t.raw.query<Record<string, unknown>>(
      "SELECT type, lesson_id, screen, item_id, content_version, value FROM study_events WHERE id = ANY($1) ORDER BY type",
      [events.map((e) => e.id)],
    );
    expect(rows.rows).toEqual([
      {
        type: "check_answer",
        lesson_id: "why-tummy-time",
        screen: null,
        item_id: "check-1",
        content_version: 1,
        value: "choice-2",
      },
      {
        type: "log_session",
        lesson_id: null,
        screen: null,
        item_id: null,
        content_version: null,
        value: "120",
      },
      {
        type: "pathway_chosen",
        lesson_id: null,
        screen: null,
        item_id: null,
        content_version: null,
        value: "core,equipment",
      },
      {
        type: "screen_view",
        lesson_id: "what-counts-as-tummy-time",
        screen: 3,
        item_id: null,
        content_version: 1,
        value: null,
      },
      {
        type: "visit_start",
        lesson_id: null,
        screen: null,
        item_id: null,
        content_version: null,
        value: "0.1.0",
      },
    ]);
  });

  it("stores a resent batch once", async () => {
    const events = [event(t, pa), event(t, pa)];
    expect((await post(t, a.token, events)).json()).toEqual({
      stored: 2,
      alreadyStored: 0,
      refused: 0,
    });
    expect((await post(t, a.token, events)).json()).toEqual({
      stored: 0,
      alreadyStored: 2,
      refused: 0,
    });
  });

  it("refuses events for another account's participant, and stores the rest", async () => {
    const mine = event(t, pa);
    const theirs = event(t, pb);
    const res = await post(t, a.token, [mine, theirs]);
    expect(res.json()).toEqual({ stored: 1, alreadyStored: 0, refused: 1 });
    const found = await t.raw.query("SELECT 1 FROM study_events WHERE id = $1", [theirs.id]);
    expect(found.rowCount).toBe(0);
  });

  it("refuses events for a participant who withdrew", async () => {
    const gone = await addParticipant(t, a.accountId, true);
    expect((await post(t, a.token, [event(t, gone)])).json()).toEqual({
      stored: 0,
      alreadyStored: 0,
      refused: 1,
    });
  });

  it("refuses events with a time too far ahead or too old", async () => {
    const now = t.clock.now().getTime();
    const ahead = event(t, pa, {
      phoneTime: new Date(now + STUDY_MAX_FUTURE_MS + 60_000).toISOString(),
    });
    const old = event(t, pa, {
      phoneTime: new Date(now - STUDY_MAX_AGE_MS - 60_000).toISOString(),
    });
    expect((await post(t, a.token, [ahead, old])).json()).toEqual({
      stored: 0,
      alreadyStored: 0,
      refused: 2,
    });
  });

  it("refuses free text, unknown fields and unknown types one by one, storing the rest", async () => {
    const before = await countRows(t, "study_events");
    const good = event(t, pa);
    const res = await post(t, a.token, [
      { ...event(t, pa), lessonId: "Baby Emma" },
      { ...event(t, pa), note: "she cried" },
      { ...event(t, pa), type: "name_given" },
      good,
    ]);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toEqual({ stored: 1, alreadyStored: 0, refused: 3 });
    expect(await countRows(t, "study_events")).toBe(before + 1);
  });

  it("refuses a broken envelope with 400", async () => {
    for (const payload of [{}, { events: [] }, { events: "x" }, { events: [{}], extra: 1 }]) {
      const res = await t.app.inject({
        method: "POST",
        url: "/api/study/events",
        headers: { ...SAME_SITE, ...cookieHeader(a.token) },
        payload,
      });
      expect(res.statusCode).toBe(400);
    }
  });

  it("refuses an event from before the caregiver consented", async () => {
    const consented = new Date(t.clock.now().getTime() - 10 * 60_000);
    const res0 = await t.raw.query<{ id: string }>(
      `INSERT INTO study_participants (account_id, consent_version, consented_at, relationship)
       VALUES ($1, 1, $2, 'father') RETURNING id`,
      [a.accountId, consented],
    );
    const p = res0.rows[0]?.id ?? "";
    const before = event(t, p, {
      phoneTime: new Date(consented.getTime() - 60_000).toISOString(),
    });
    const after = event(t, p, { phoneTime: new Date(consented.getTime() + 60_000).toISOString() });
    expect((await post(t, a.token, [before, after])).json()).toEqual({
      stored: 1,
      alreadyStored: 0,
      refused: 1,
    });
  });

  it("says nothing about another account's event IDs", async () => {
    const theirs = event(t, pb);
    await post(t, b.token, [theirs]);
    // The same ID, sent by account A for its own participant: refused, not "already stored".
    const res = await post(t, a.token, [{ ...event(t, pa), id: theirs.id }]);
    expect(res.json()).toEqual({ stored: 0, alreadyStored: 0, refused: 1 });
  });

  it("takes a full batch of the largest events under the body limit", async () => {
    // The longest fields the schema allows. Not real lessons, so all are refused, but the
    // batch must still arrive (200), not be cut off by the 16 KB body limit (413).
    const events = Array.from({ length: STUDY_BATCH_SIZE }, () =>
      event(t, pa, {
        type: "check_answer",
        lessonId: "a".repeat(64),
        contentVersion: 9999,
        itemId: "b".repeat(64),
        choice: "c".repeat(64),
      }),
    );
    const res = await post(t, a.token, events);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toEqual({ stored: 0, alreadyStored: 0, refused: STUDY_BATCH_SIZE });
  });

  it("stores a full batch of real events with the longest names the lessons use", async () => {
    const events = Array.from({ length: STUDY_BATCH_SIZE }, () =>
      event(t, pa, {
        type: "check_answer",
        lessonId: "what-counts-as-tummy-time",
        itemId: "picture-5",
        choice: "choice-3",
      }),
    );
    const res = await post(t, a.token, events);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toEqual({ stored: STUDY_BATCH_SIZE, alreadyStored: 0, refused: 0 });
  });

  it("refuses a one-word name in a slug field: only words the lesson files use pass", async () => {
    const res = await post(t, a.token, [
      event(t, pa, { lessonId: "emma" }),
      event(t, pa, { type: "check_answer", itemId: "check-1", choice: "emma" }),
      event(t, pa, { type: "check_answer", itemId: "emma", choice: "choice-1" }),
      event(t, pa, { contentVersion: 99 }),
      event(t, pa, {
        type: "pathway_chosen",
        pathways: ["core", "emma"],
        lessonId: undefined,
        contentVersion: undefined,
      }),
      event(t, pa),
    ]);
    expect(res.json()).toEqual({ stored: 1, alreadyStored: 0, refused: 5 });
  });

  it("the database refuses an ID longer than 64 characters", async () => {
    await expect(
      t.raw.query(
        "INSERT INTO study_events (id, participant_id, type, lesson_id, phone_time) VALUES ($1, $2, 'lesson_start', $3, now())",
        [randomUUID(), pa, "a".repeat(65)],
      ),
    ).rejects.toThrow(/study_events_lesson_id/);
  });

  it("the database refuses free text even if the API let it through", async () => {
    await expect(
      t.raw.query(
        "INSERT INTO study_events (id, participant_id, type, value, phone_time) VALUES ($1, $2, 'log_session', 'Baby Emma', now())",
        [randomUUID(), pa],
      ),
    ).rejects.toThrow(/study_events_value/);
  });

  it("deleting the account deletes its participants and their events", async () => {
    const c = await signUp(t);
    const pc = await addParticipant(t, c.accountId);
    await post(t, c.token, [event(t, pc)]);
    const res = await t.app.inject({
      method: "DELETE",
      url: "/api/me",
      headers: { ...SAME_SITE, ...cookieHeader(c.token) },
      payload: { pin: c.pin },
    });
    expect(res.statusCode, res.body).toBeLessThan(300);
    const left = await t.raw.query("SELECT 1 FROM study_participants WHERE id = $1", [pc]);
    expect(left.rowCount).toBe(0);
    const events = await t.raw.query("SELECT 1 FROM study_events WHERE participant_id = $1", [pc]);
    expect(events.rowCount).toBe(0);
  });
});
