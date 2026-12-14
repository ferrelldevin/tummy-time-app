import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  CAREGIVERS_MAX,
  apiErrorSchema,
  caregiverSchema,
  caregiversResponseSchema,
  logEntrySchema,
  meResponseSchema,
  type Caregiver,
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
import { newId, putLog, sampleEntry } from "../logs/helpers.js";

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
async function list(token: string): Promise<Caregiver[]> {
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
      { email: newEmail(), password: PASSWORD },
      family.token,
    );
    expect(res.statusCode, res.body).toBe(200);
    const after = await meOf(family.token);
    expect(after.role).toBe("owner");
    expect(after.caregiver).toMatchObject({ id: mine.id, isOwner: true });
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
