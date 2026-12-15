import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  CAREGIVERS_MAX,
  apiErrorSchema,
  caregiverSchema,
  caregiversResponseSchema,
  logEntrySchema,
  meResponseSchema,
  type Caregiver,
  type CaregiverListItem,
  type MeResponse,
} from "@tummy/shared";
import { SAME_SITE } from "../same-site.js";
import {
  accountIdFor,
  authTestApp,
  cookieHeader,
  me,
  okPin,
  sessionToken,
  signIn,
  signUp,
  type AuthTestApp,
} from "../auth/helpers.js";
import { deleteLog, editLog, newId, putLog, sampleEntry } from "../logs/helpers.js";

/**
 * Who is using the family code, and who logged each tummy time (ADR 0015), through the real
 * routes and the real database. Every name here is made up ("Sam", "Nana"), and every family is
 * removed afterwards.
 */

let t: AuthTestApp;
beforeAll(async () => {
  t = await authTestApp();
});
afterAll(async () => {
  await t.close();
});

const PASSWORD = "quiet harbor lantern ninety";
let emailCounter = 0;
function newEmail(): string {
  emailCounter += 1;
  return `cg-${String(Date.now())}-${String(emailCounter)}@example.test`;
}

function post(url: string, payload: object | undefined, token: string) {
  return t.app.inject({
    method: "POST",
    url,
    headers: { ...SAME_SITE, ...cookieHeader(token) },
    ...(payload === undefined ? {} : { payload }),
  });
}
function errorCode(res: { json: () => unknown }): string {
  return apiErrorSchema.parse(res.json()).error.code;
}
async function meOf(token: string): Promise<MeResponse> {
  const res = await me(t, token);
  expect(res.statusCode).toBe(200);
  return meResponseSchema.parse(res.json());
}
async function list(token: string): Promise<CaregiverListItem[]> {
  const res = await t.app.inject({
    method: "GET",
    url: "/api/caregivers",
    headers: cookieHeader(token),
  });
  expect(res.statusCode, res.body).toBe(200);
  return caregiversResponseSchema.parse(res.json()).caregivers;
}
async function add(token: string, name: string, relationship = "grandparent"): Promise<Caregiver> {
  const res = await post("/api/caregivers", { name, relationship }, token);
  expect(res.statusCode, res.body).toBe(200);
  return caregiverSchema.parse(res.json());
}
async function phone(familyCode: string, pin: string): Promise<string> {
  const res = await signIn(t, familyCode, pin);
  expect(res.statusCode, res.body).toBe(200);
  const session = sessionToken(res);
  if (session === undefined) throw new Error("no session");
  return session;
}

interface OwnerFamily {
  owner: string;
  familyCode: string;
  pin: string;
  accountId: string;
}
async function ownerFamily(): Promise<OwnerFamily> {
  const res = await t.app.inject({
    method: "POST",
    url: "/api/auth/owner/sign-up",
    headers: SAME_SITE,
    payload: { email: newEmail(), password: PASSWORD },
  });
  expect(res.statusCode, res.body).toBe(201);
  const familyCode = res.json<{ familyCode: string }>().familyCode;
  const owner = sessionToken(res);
  const accountId = await accountIdFor(t.raw, familyCode);
  if (owner === undefined || accountId === undefined) throw new Error("no owner");
  t.made.push(accountId);
  const pin = okPin();
  expect((await post("/api/family/pin", { pin }, owner)).statusCode).toBe(200);
  return { owner, familyCode, pin, accountId };
}

describe("a helper says who they are the first time", () => {
  it("starts with no caregiver; adding one ties this phone to it and tags new entries", async () => {
    const f = await ownerFamily();
    const helper = await phone(f.familyCode, f.pin);
    expect((await meOf(helper)).caregiver).toBeNull();

    const nana = await add(helper, "  Nana  ");
    expect(nana).toMatchObject({
      name: "Nana",
      relationship: "grandparent",
      isOwner: false,
      basicsDone: false,
    });
    expect((await meOf(helper)).caregiver).toEqual(nana);

    const id = newId();
    const res = await putLog(t, helper, id, sampleEntry(t));
    expect(res.statusCode).toBe(200);
    expect(logEntrySchema.parse(res.json()).caregiverId).toBe(nana.id);
  });

  it("the phone cannot set who logged an entry; an edit by someone else keeps the first tag", async () => {
    const f = await ownerFamily();
    const helper = await phone(f.familyCode, f.pin);
    const sam = await add(helper, "Sam", "other-caregiver");
    const owner = await add(f.owner, "Alex", "mother");
    expect(owner.isOwner).toBe(true);

    const id = newId();
    const body = { ...sampleEntry(t), caregiverId: owner.id };
    // A strict body: an extra field is refused, so the phone cannot pick the tag.
    expect((await putLog(t, helper, id, body)).statusCode).toBe(400);
    expect((await putLog(t, helper, id, sampleEntry(t))).statusCode).toBe(200);

    // The owner edits Sam's entry: it still says Sam.
    const edited = await putLog(t, f.owner, id, sampleEntry(t, 40, 600));
    expect(edited.statusCode).toBe(200);
    expect(logEntrySchema.parse(edited.json())).toMatchObject({
      durationSeconds: 600,
      caregiverId: sam.id,
    });
  });

  it("a helper may change an entry the owner logged, as they may delete it, and it stays the owner's", async () => {
    // The app's "Change this time" sends a PUT of the same ID. A helper can already delete any
    // entry in the family's log, so changing one is allowed the same way; the tag never moves.
    const f = await ownerFamily();
    const owner = await add(f.owner, "Alex", "mother");
    const helper = await phone(f.familyCode, f.pin);
    await add(helper, "Kai", "other-caregiver");

    const id = newId();
    expect((await putLog(t, f.owner, id, sampleEntry(t))).statusCode).toBe(200);
    const edited = await putLog(t, helper, id, sampleEntry(t, 45, 900));
    expect(edited.statusCode).toBe(200);
    expect(logEntrySchema.parse(edited.json())).toMatchObject({
      durationSeconds: 900,
      caregiverId: owner.id,
    });
    const deleted = await deleteLog(t, helper, id);
    expect(deleted.statusCode).toBe(200);
    expect(logEntrySchema.parse(deleted.json()).caregiverId).toBe(owner.id);
  });

  it("an edit (If-Match: *) by a helper keeps who logged it, and cannot bring back an entry the owner deleted", async () => {
    const f = await ownerFamily();
    const owner = await add(f.owner, "Alex", "mother");
    const helper = await phone(f.familyCode, f.pin);
    await add(helper, "Kai", "other-caregiver");

    const live = newId();
    expect((await putLog(t, f.owner, live, sampleEntry(t))).statusCode).toBe(200);
    const edited = await editLog(t, helper, live, sampleEntry(t, 45, 900));
    expect(edited.statusCode).toBe(200);
    expect(logEntrySchema.parse(edited.json())).toMatchObject({
      durationSeconds: 900,
      caregiverId: owner.id,
    });

    // The owner deletes an entry; the helper's edit of it arrives afterwards and is refused.
    const gone = newId();
    expect((await putLog(t, f.owner, gone, sampleEntry(t))).statusCode).toBe(200);
    expect((await deleteLog(t, f.owner, gone)).statusCode).toBe(200);
    expect((await editLog(t, helper, gone, sampleEntry(t, 45, 900))).statusCode).toBe(412);
    const { rows } = await t.raw.query<{ deleted_at: Date | null; caregiver_id: string }>(
      "SELECT deleted_at, caregiver_id FROM tummy_logs WHERE id = $1",
      [gone],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.deleted_at).not.toBeNull();
    expect(rows[0]?.caregiver_id).toBe(owner.id);
  });

  it("on another phone a helper picks their own name, never the owner's", async () => {
    const f = await ownerFamily();
    const first = await phone(f.familyCode, f.pin);
    const nana = await add(first, "Nana");
    const owner = await add(f.owner, "Alex", "father");

    const second = await phone(f.familyCode, f.pin);
    const names = await list(second);
    expect(names.map((c) => c.name).sort()).toEqual(["Alex", "Nana"]);

    expect((await post(`/api/caregivers/${owner.id}/choose`, undefined, second)).statusCode).toBe(
      404,
    );
    const chose = await post(`/api/caregivers/${nana.id}/choose`, undefined, second);
    expect(chose.statusCode, chose.body).toBe(200);
    expect((await meOf(second)).caregiver?.id).toBe(nana.id);

    // The owner is always themselves.
    expect((await post(`/api/caregivers/${nana.id}/choose`, undefined, f.owner)).statusCode).toBe(
      403,
    );
  });

  it("an owner has one caregiver row", async () => {
    const f = await ownerFamily();
    await add(f.owner, "Alex", "mother");
    const again = await post(
      "/api/caregivers",
      { name: "Someone", relationship: "mother" },
      f.owner,
    );
    expect(again.statusCode).toBe(400);
    expect(errorCode(again)).toBe("bad_request");
  });

  it("refuses names that are empty, too long or hold control characters, and unknown roles", async () => {
    const f = await ownerFamily();
    const helper = await phone(f.familyCode, f.pin);
    for (const payload of [
      { name: "   ", relationship: "grandparent" },
      { name: "x".repeat(41), relationship: "grandparent" },
      { name: "Sam\u0000", relationship: "grandparent" },
      { name: `Sam${String.fromCodePoint(0x202e)}`, relationship: "grandparent" },
      { name: "Sam", relationship: "neighbor" },
      { name: "Sam" },
    ]) {
      const res = await post("/api/caregivers", payload, helper);
      expect(res.statusCode, JSON.stringify(payload)).toBe(400);
    }
    // Zero-width non-joiner and joiner stay allowed: Persian and Indic names need them.
    for (const name of ["\u0645\u06cc\u200c\u0646\u0627", "\u0915\u094d\u200d\u0937"]) {
      const res = await post("/api/caregivers", { name, relationship: "grandparent" }, helper);
      expect(res.statusCode, JSON.stringify(name)).toBe(200);
    }
    // 40 characters, counted as people see them (an emoji is one).
    expect(
      (
        await post(
          "/api/caregivers",
          { name: "😀".repeat(40), relationship: "grandparent" },
          helper,
        )
      ).statusCode,
    ).toBe(200);
  });

  it(`stops at ${String(CAREGIVERS_MAX)} caregivers in a family`, async () => {
    const f = await signUp(t);
    for (let i = 0; i < CAREGIVERS_MAX; i += 1) {
      await add(f.token, `Helper ${String(i)}`, "other-family");
    }
    const over = await post(
      "/api/caregivers",
      { name: "One more", relationship: "other-family" },
      f.token,
    );
    expect(over.statusCode).toBe(400);
    expect(errorCode(over)).toBe("too_many_caregivers");
  });

  it(`a family with ${String(CAREGIVERS_MAX)} helpers never locks its owner out`, async () => {
    const f = await ownerFamily();
    const helper = await phone(f.familyCode, f.pin);
    for (let i = 0; i < CAREGIVERS_MAX; i += 1) {
      await add(helper, `Helper ${String(i)}`, "other-family");
    }
    // A helper adding one more is still refused.
    const over = await post(
      "/api/caregivers",
      { name: "One more", relationship: "other-family" },
      helper,
    );
    expect(over.statusCode).toBe(400);
    expect(errorCode(over)).toBe("too_many_caregivers");
    // The owner adds their own row, and gets past "Who is using this phone?".
    const owner = await add(f.owner, "Alex", "mother");
    expect(owner.isOwner).toBe(true);
    expect((await meOf(f.owner)).caregiver?.id).toBe(owner.id);
    expect(await list(f.owner)).toHaveLength(CAREGIVERS_MAX + 1);
    // And the helpers' limit is unchanged by the owner's row.
    expect(
      (await post("/api/caregivers", { name: "Late", relationship: "other-family" }, helper))
        .statusCode,
    ).toBe(400);
  });

  it("marks the basics done for the person on this phone only", async () => {
    const f = await ownerFamily();
    const helper = await phone(f.familyCode, f.pin);
    expect((await post("/api/caregivers/me/basics-done", undefined, helper)).statusCode).toBe(400);
    await add(helper, "Nana");
    const done = await post("/api/caregivers/me/basics-done", undefined, helper);
    expect(done.statusCode, done.body).toBe(200);
    expect(caregiverSchema.parse(done.json()).basicsDone).toBe(true);
    expect((await meOf(helper)).caregiver?.basicsDone).toBe(true);
    const ownerRow = await add(f.owner, "Alex", "mother");
    expect(ownerRow.basicsDone).toBe(false);
  });
});

describe("one family cannot see or use another's caregivers", () => {
  it("lists only its own; choosing another family's caregiver answers 404 and changes nothing", async () => {
    const a = await ownerFamily();
    const b = await ownerFamily();
    const aHelper = await phone(a.familyCode, a.pin);
    const bHelper = await phone(b.familyCode, b.pin);
    const nana = await add(aHelper, "Nana");
    await add(bHelper, "Sam");

    expect((await list(bHelper)).map((c) => c.name)).toEqual(["Sam"]);
    const res = await post(`/api/caregivers/${nana.id}/choose`, undefined, bHelper);
    expect(res.statusCode).toBe(404);
    expect((await meOf(bHelper)).caregiver?.name).toBe("Sam");
    expect((await list(aHelper)).map((c) => c.name)).toEqual(["Nana"]);
  });

  it("needs a session", async () => {
    const res = await t.app.inject({ method: "GET", url: "/api/caregivers" });
    expect(res.statusCode).toBe(401);
  });
});

describe("a family made with the code alone gets an owner", () => {
  it("the caregiver this phone picked becomes the owner's row", async () => {
    const family = await signUp(t);
    const mine = await add(family.token, "Alex", "mother");
    const res = await post(
      "/api/auth/owner/add",
      { email: newEmail(), password: PASSWORD, pin: family.pin },
      family.token,
    );
    expect(res.statusCode, res.body).toBe(200);
    // Adding an owner ends the code session and starts an owner session with a new token.
    const ownerToken = sessionToken(res) ?? "";
    expect(ownerToken).not.toBe(family.token);
    const after = await meOf(ownerToken);
    expect(after.role).toBe("owner");
    expect(after.caregiver).toMatchObject({ id: mine.id, isOwner: true });
  });

  it("another code phone that had picked that person lets go of the owner's row", async () => {
    const family = await signUp(t);
    const mine = await add(family.token, "Alex", "mother");
    const other = await phone(family.familyCode, family.pin);
    expect((await post(`/api/caregivers/${mine.id}/choose`, undefined, other)).statusCode).toBe(
      200,
    );
    const keeps = await phone(family.familyCode, family.pin);
    const sam = await add(keeps, "Sam", "father");

    const res = await post(
      "/api/auth/owner/add",
      { email: newEmail(), password: PASSWORD, pin: family.pin },
      family.token,
    );
    expect(res.statusCode, res.body).toBe(200);
    expect((await meOf(sessionToken(res) ?? "")).caregiver).toMatchObject({
      id: mine.id,
      isOwner: true,
    });

    // The other phone is a helper now and is asked "Who is using this phone?" again.
    const otherMe = await meOf(other);
    expect(otherMe.role).toBe("helper");
    expect(otherMe.caregiver).toBeNull();
    const pointer = await t.raw.query(
      "SELECT count(*)::int AS n FROM sessions WHERE account_id = $1 AND caregiver_id = $2",
      [family.accountId, mine.id],
    );
    expect(pointer.rows[0]).toEqual({ n: 0 });
    // A new entry from that phone is not tagged with the owner.
    const id = newId();
    const saved = await putLog(t, other, id, sampleEntry(t));
    expect(saved.statusCode, saved.body).toBe(200);
    expect(logEntrySchema.parse(saved.json()).caregiverId).toBeNull();
    // A phone that had picked someone else keeps them.
    expect((await meOf(keeps)).caregiver?.id).toBe(sam.id);
  });

  it("a code session pointing at the owner's row is never that person", async () => {
    // Belt and braces: even if a session row still points at the owner's caregiver, the server
    // does not count that phone as the owner.
    const f = await ownerFamily();
    const owner = await add(f.owner, "Alex", "mother");
    const helper = await phone(f.familyCode, f.pin);
    await t.raw.query(
      "UPDATE sessions SET caregiver_id = $1 WHERE account_id = $2 AND login_id IS NULL",
      [owner.id, f.accountId],
    );
    expect((await meOf(helper)).caregiver).toBeNull();
    const id = newId();
    const saved = await putLog(t, helper, id, sampleEntry(t));
    expect(saved.statusCode, saved.body).toBe(200);
    expect(logEntrySchema.parse(saved.json()).caregiverId).toBeNull();
  });
});

describe("who had the basics is part of the owner's view", () => {
  it("a helper sees it for their own row only; the owner sees everyone's", async () => {
    const f = await ownerFamily();
    const nanaPhone = await phone(f.familyCode, f.pin);
    const samPhone = await phone(f.familyCode, f.pin);
    const nana = await add(nanaPhone, "Nana");
    const sam = await add(samPhone, "Sam", "other-caregiver");
    const owner = await add(f.owner, "Alex", "mother");
    expect((await post("/api/caregivers/me/basics-done", undefined, samPhone)).statusCode).toBe(
      200,
    );
    expect((await post("/api/caregivers/me/basics-done", undefined, f.owner)).statusCode).toBe(200);

    const byId = (rows: CaregiverListItem[]) => new Map(rows.map((c) => [c.id, c]));

    // Nana sees every name (to find her own), but the basics for her own row only.
    const seenByNana = byId(await list(nanaPhone));
    expect(seenByNana.get(nana.id)).toMatchObject({ name: "Nana", basicsDone: false });
    expect(seenByNana.get(sam.id)).toMatchObject({ name: "Sam", basicsDone: null });
    expect(seenByNana.get(owner.id)).toMatchObject({ isOwner: true, basicsDone: null });

    // A helper phone that has not said who it is yet sees no one's basics.
    const fresh = await phone(f.familyCode, f.pin);
    expect((await list(fresh)).map((c) => c.basicsDone)).toEqual([null, null, null]);

    // The owner sees everyone's.
    const seenByOwner = byId(await list(f.owner));
    expect(seenByOwner.get(nana.id)?.basicsDone).toBe(false);
    expect(seenByOwner.get(sam.id)?.basicsDone).toBe(true);
    expect(seenByOwner.get(owner.id)?.basicsDone).toBe(true);
  });

  it("in a family with no owner, whoever uses the code sees everyone's", async () => {
    const family = await signUp(t);
    const other = await phone(family.familyCode, family.pin);
    await add(family.token, "Alex", "mother");
    await add(other, "Sam", "father");
    expect((await post("/api/caregivers/me/basics-done", undefined, other)).statusCode).toBe(200);
    expect((await list(family.token)).map((c) => [c.name, c.basicsDone])).toEqual([
      ["Alex", false],
      ["Sam", true],
    ]);
  });
});

describe("deleting the family", () => {
  it("removes its caregivers", async () => {
    const family = await signUp(t);
    await add(family.token, "Alex", "mother");
    const res = await t.app.inject({
      method: "DELETE",
      url: "/api/me",
      headers: { ...SAME_SITE, ...cookieHeader(family.token) },
      payload: { pin: family.pin },
    });
    expect(res.statusCode, res.body).toBe(200);
    const left = await t.raw.query(
      "SELECT count(*)::int AS n FROM caregivers WHERE account_id = $1",
      [family.accountId],
    );
    expect(left.rows[0]).toEqual({ n: 0 });
  });
});
