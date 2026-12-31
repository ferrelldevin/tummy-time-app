import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  BABIES_MAX,
  BABIES_SHOWING_MAX,
  BABY_ICONS,
  apiErrorSchema,
  babiesResponseSchema,
  babySchema,
  logEntrySchema,
  logsPageSchema,
  type Baby,
  type BabyColor,
  type BabyIcon,
} from "@tummy/shared";
import { SAME_SITE } from "../same-site.js";
import {
  accountIdFor,
  authTestApp,
  cookieHeader,
  okPin,
  sessionToken,
  signIn,
  signUp,
  type AuthTestApp,
} from "../auth/helpers.js";
import { editLog, getLogs, newId, putLog, sampleEntry } from "../logs/helpers.js";

/**
 * Baby profiles (ADR 0026) through the real routes and the real database. Babies are an icon and
 * a color only. Every family here is made up and removed afterwards.
 */

let t: AuthTestApp;
beforeAll(async () => {
  t = await authTestApp();
});
afterAll(async () => {
  await t.close();
});

function send(
  method: "PUT" | "POST" | "DELETE" | "GET",
  url: string,
  token: string,
  payload?: object,
) {
  return t.app.inject({
    method,
    url,
    headers: method === "GET" ? cookieHeader(token) : { ...SAME_SITE, ...cookieHeader(token) },
    ...(payload === undefined ? {} : { payload }),
  });
}
function errorCode(res: { json: () => unknown }): string {
  return apiErrorSchema.parse(res.json()).error.code;
}
async function putBaby(token: string, id: string, icon: BabyIcon, color: BabyColor = "sage") {
  return send("PUT", `/api/babies/${id}`, token, { icon, color });
}
async function addBaby(token: string, icon: BabyIcon, color: BabyColor = "sage"): Promise<Baby> {
  const res = await putBaby(token, newId(), icon, color);
  expect(res.statusCode, res.body).toBe(200);
  return babySchema.parse(res.json());
}
async function babies(token: string): Promise<Baby[]> {
  const res = await send("GET", "/api/babies", token);
  expect(res.statusCode, res.body).toBe(200);
  return babiesResponseSchema.parse(res.json()).babies;
}
async function allLogs(token: string) {
  const res = await getLogs(t, token);
  expect(res.statusCode).toBe(200);
  return logsPageSchema.parse(res.json());
}

const PASSWORD = "quiet harbor lantern ninety";
let emailCounter = 0;
/** A family with an owner, and a helper phone signed in with the family code. */
async function ownerFamily(): Promise<{ owner: string; helper: string }> {
  emailCounter += 1;
  const res = await t.app.inject({
    method: "POST",
    url: "/api/auth/owner/sign-up",
    headers: SAME_SITE,
    payload: {
      email: `baby-${String(Date.now())}-${String(emailCounter)}@example.test`,
      password: PASSWORD,
    },
  });
  expect(res.statusCode, res.body).toBe(201);
  const familyCode = res.json<{ familyCode: string }>().familyCode;
  const owner = sessionToken(res);
  const accountId = await accountIdFor(t.raw, familyCode);
  if (owner === undefined || accountId === undefined) throw new Error("no owner");
  t.made.push(accountId);
  const pin = okPin();
  expect((await send("POST", "/api/family/pin", owner, { pin })).statusCode).toBe(200);
  const signedIn = await signIn(t, familyCode, pin);
  const helper = sessionToken(signedIn);
  if (helper === undefined) throw new Error("no helper");
  return { owner, helper };
}

describe("adding and changing a baby", () => {
  it("adds a baby, answers it, lists it, and a resend changes nothing but the words sent", async () => {
    const { token } = await signUp(t);
    expect(await babies(token)).toEqual([]);
    const id = newId();
    const first = await putBaby(token, id, "fox", "sun");
    expect(first.statusCode, first.body).toBe(200);
    const fox = babySchema.parse(first.json());
    expect(fox).toMatchObject({ id, icon: "fox", color: "sun", hidden: false });
    expect(await babies(token)).toEqual([fox]);
    // Changing the color keeps the same baby.
    const again = babySchema.parse((await putBaby(token, id, "fox", "teal")).json());
    expect(again).toMatchObject({ id, icon: "fox", color: "teal", createdAt: fox.createdAt });
    expect(await babies(token)).toHaveLength(1);
  });

  it("refuses a name or any word not on the lists, and any extra field", async () => {
    const { token } = await signUp(t);
    const id = newId();
    expect(
      (await send("PUT", `/api/babies/${id}`, token, { icon: "olivia", color: "sage" })).statusCode,
    ).toBe(400);
    expect(
      (await send("PUT", `/api/babies/${id}`, token, { icon: "fox", color: "pink" })).statusCode,
    ).toBe(400);
    expect(
      (
        await send("PUT", `/api/babies/${id}`, token, {
          icon: "fox",
          color: "sage",
          name: "Olivia",
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (await send("PUT", "/api/babies/not-a-uuid", token, { icon: "fox", color: "sage" }))
        .statusCode,
    ).toBe(400);
    expect(await babies(token)).toEqual([]);
  });

  it("uses an icon once among showing babies: 409 icon_taken, for a new baby and for a change", async () => {
    const { token } = await signUp(t);
    await addBaby(token, "whale");
    const res = await putBaby(token, newId(), "whale", "sky");
    expect(res.statusCode).toBe(409);
    expect(errorCode(res)).toBe("icon_taken");
    const cat = await addBaby(token, "cat");
    const change = await putBaby(token, cat.id, "whale");
    expect(change.statusCode).toBe(409);
    expect((await babies(token)).map((b) => b.icon)).toEqual(["whale", "cat"]);
  });

  it(`shows at most ${String(BABIES_SHOWING_MAX)} babies; hiding one makes room`, async () => {
    const { token } = await signUp(t);
    const added: Baby[] = [];
    for (const icon of BABY_ICONS) added.push(await addBaby(token, icon));
    expect(added).toHaveLength(BABIES_SHOWING_MAX);
    // Every icon is in use, so a 13th is refused by the limit before the icon.
    const over = await putBaby(token, newId(), "fox");
    expect(over.statusCode).toBe(400);
    expect(errorCode(over)).toBe("too_many_babies");
    const first = added[0];
    if (!first) throw new Error("none added");
    expect((await send("POST", `/api/babies/${first.id}/hide`, token)).statusCode).toBe(200);
    expect((await putBaby(token, newId(), first.icon)).statusCode).toBe(200);
    // Now the hidden one cannot come back: the family shows 12 again.
    const back = await send("POST", `/api/babies/${first.id}/show`, token);
    expect(back.statusCode).toBe(400);
    expect(errorCode(back)).toBe("too_many_babies");
  });

  it(`keeps at most ${String(BABIES_MAX)} babies in all, hidden ones counted`, async () => {
    const { token } = await signUp(t);
    for (let i = 0; i < BABIES_MAX; i += 1) {
      const baby = await addBaby(token, "frog");
      expect((await send("POST", `/api/babies/${baby.id}/hide`, token)).statusCode).toBe(200);
    }
    const res = await putBaby(token, newId(), "frog");
    expect(res.statusCode).toBe(400);
    expect(errorCode(res)).toBe("too_many_babies");
  });
});

describe("a change sent with If-Match: *", () => {
  it("changes a baby the family has, never adds one, and cannot bring back a deleted baby", async () => {
    const { token } = await signUp(t);
    const change = (id: string, icon: BabyIcon, ifMatch = "*") =>
      t.app.inject({
        method: "PUT",
        url: `/api/babies/${id}`,
        headers: { ...SAME_SITE, ...cookieHeader(token), "if-match": ifMatch },
        payload: { icon, color: "teal" },
      });
    const dog = await addBaby(token, "dog");
    const changed = await change(dog.id, "cat");
    expect(changed.statusCode, changed.body).toBe(200);
    expect(babySchema.parse(changed.json())).toMatchObject({
      id: dog.id,
      icon: "cat",
      color: "teal",
    });
    // A new ID: nothing is added.
    const fresh = await change(newId(), "fox");
    expect(fresh.statusCode).toBe(412);
    expect(errorCode(fresh)).toBe("precondition_failed");
    // Only "*" can match.
    expect((await change(dog.id, "fox", '"abc"')).statusCode).toBe(412);
    // Deleted on another phone, then a late change arrives: it stays deleted.
    expect((await send("DELETE", `/api/babies/${dog.id}`, token)).statusCode).toBe(200);
    expect((await change(dog.id, "fox")).statusCode).toBe(412);
    expect(await babies(token)).toEqual([]);
  });

  it("a change to an icon another showing baby has answers 409 and changes nothing", async () => {
    const { token } = await signUp(t);
    await addBaby(token, "cat");
    const dog = await addBaby(token, "dog");
    const res = await t.app.inject({
      method: "PUT",
      url: `/api/babies/${dog.id}`,
      headers: { ...SAME_SITE, ...cookieHeader(token), "if-match": "*" },
      payload: { icon: "cat", color: "sun" },
    });
    expect(res.statusCode).toBe(409);
    expect(errorCode(res)).toBe("icon_taken");
    expect((await babies(token)).find((b) => b.id === dog.id)).toEqual(dog);
  });

  it("answers another family's baby exactly like an ID nobody has", async () => {
    const a = await signUp(t);
    const b = await signUp(t);
    const theirs = await addBaby(b.token, "whale");
    const res = await t.app.inject({
      method: "PUT",
      url: `/api/babies/${theirs.id}`,
      headers: { ...SAME_SITE, ...cookieHeader(a.token), "if-match": "*" },
      payload: { icon: "fox", color: "sage" },
    });
    expect(res.statusCode).toBe(412);
    expect(await babies(b.token)).toEqual([theirs]);
  });
});

describe("hiding and deleting", () => {
  it("hiding keeps the times and frees the icon; showing again fails if the icon was taken", async () => {
    const { token } = await signUp(t);
    const bear = await addBaby(token, "bear");
    const logId = newId();
    expect((await putLog(t, token, logId, { ...sampleEntry(t), babyId: bear.id })).statusCode).toBe(
      200,
    );
    const hidden = babySchema.parse(
      (await send("POST", `/api/babies/${bear.id}/hide`, token)).json(),
    );
    expect(hidden.hidden).toBe(true);
    const entry = (await allLogs(token)).entries.find((e) => e.id === logId);
    expect(entry).toMatchObject({ babyId: bear.id, deletedAt: null });
    await addBaby(token, "bear", "lilac");
    const back = await send("POST", `/api/babies/${bear.id}/show`, token);
    expect(back.statusCode).toBe(409);
    expect(errorCode(back)).toBe("icon_taken");
  });

  it("deleting a baby deletes its times with a new rev, clears their baby, and every phone hears", async () => {
    const { token } = await signUp(t);
    const snail = await addBaby(token, "snail");
    const other = await addBaby(token, "dog");
    const mine = newId();
    const theirs = newId();
    const alreadyDeleted = newId();
    await putLog(t, token, mine, { ...sampleEntry(t), babyId: snail.id });
    await putLog(t, token, theirs, { ...sampleEntry(t, 20), babyId: other.id });
    await putLog(t, token, alreadyDeleted, { ...sampleEntry(t, 10), babyId: snail.id });
    await send("DELETE", `/api/logs/${alreadyDeleted}`, token);
    const before = await allLogs(token);

    const res = await send("DELETE", `/api/babies/${snail.id}`, token);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toEqual({ deleted: true });
    expect((await babies(token)).map((b) => b.id)).toEqual([other.id]);

    // A phone that had seen everything before hears of both changed times, and nothing else.
    const after = logsPageSchema.parse((await getLogs(t, token, before.latestRev)).json());
    const changed = new Map(after.entries.map((e) => [e.id, e]));
    expect([...changed.keys()].sort()).toEqual([mine, alreadyDeleted].sort());
    expect(changed.get(mine)).toMatchObject({ babyId: null });
    expect(changed.get(mine)?.deletedAt).not.toBeNull();
    // The one deleted before keeps the time it was deleted.
    const wasDeletedAt = before.entries.find((e) => e.id === alreadyDeleted)?.deletedAt;
    expect(changed.get(alreadyDeleted)).toMatchObject({ babyId: null, deletedAt: wasDeletedAt });
    // The other baby's time is untouched.
    expect(after.entries.some((e) => e.id === theirs)).toBe(false);
    // A second delete answers 404.
    expect((await send("DELETE", `/api/babies/${snail.id}`, token)).statusCode).toBe(404);
  });

  it("only the family's manager hides, shows or deletes; a helper may add and change", async () => {
    const f = await ownerFamily();
    const kid = await addBaby(f.helper, "elephant");
    expect((await putBaby(f.helper, kid.id, "elephant", "clay")).statusCode).toBe(200);
    for (const [method, url] of [
      ["POST", `/api/babies/${kid.id}/hide`],
      ["POST", `/api/babies/${kid.id}/show`],
      ["DELETE", `/api/babies/${kid.id}`],
    ] as const) {
      const res = await send(method, url, f.helper);
      expect(res.statusCode, url).toBe(403);
    }
    expect((await send("POST", `/api/babies/${kid.id}/hide`, f.owner)).statusCode).toBe(200);
    expect((await send("DELETE", `/api/babies/${kid.id}`, f.owner)).statusCode).toBe(200);
  });
});

describe("another family's baby", () => {
  it("is never read, changed, hidden or deleted; hide, show and delete answer like an ID nobody has", async () => {
    const a = await signUp(t);
    const b = await signUp(t);
    const theirs = await addBaby(b.token, "penguin", "sky");
    const nobody = newId();
    // A PUT with their ID is refused like a missing row would be for any other write.
    expect((await putBaby(a.token, theirs.id, "fox")).statusCode).toBe(404);
    for (const id of [theirs.id, nobody]) {
      expect((await send("POST", `/api/babies/${id}/hide`, a.token)).statusCode).toBe(404);
      expect((await send("POST", `/api/babies/${id}/show`, a.token)).statusCode).toBe(404);
      expect((await send("DELETE", `/api/babies/${id}`, a.token)).statusCode).toBe(404);
    }
    expect(await babies(a.token)).toEqual([]);
    expect(await babies(b.token)).toEqual([theirs]);
  });

  it("as a time's baby is stored as no baby: the time is kept, the same as for an ID nobody has", async () => {
    const a = await signUp(t);
    const b = await signUp(t);
    const theirs = await addBaby(b.token, "squirrel");
    for (const babyId of [theirs.id, newId()]) {
      const id = newId();
      const res = await putLog(t, a.token, id, { ...sampleEntry(t), babyId });
      expect(res.statusCode, res.body).toBe(200);
      expect(logEntrySchema.parse(res.json())).toMatchObject({ id, babyId: null });
    }
  });
});

describe("which baby a time was for", () => {
  it("a missing babyId leaves the baby as it is; null clears it; an edit can change it", async () => {
    const { token } = await signUp(t);
    const bunny = await addBaby(token, "bunny");
    const fish = await addBaby(token, "fish");
    const id = newId();
    const saved = logEntrySchema.parse(
      (await putLog(t, token, id, { ...sampleEntry(t), babyId: bunny.id })).json(),
    );
    expect(saved.babyId).toBe(bunny.id);
    // An edit of the minutes only, as the phone sends it: the baby stays.
    const minutes = logEntrySchema.parse(
      (await editLog(t, token, id, sampleEntry(t, 30, 420))).json(),
    );
    expect(minutes).toMatchObject({ durationSeconds: 420, babyId: bunny.id });
    // Undo (a PUT without the baby) keeps it too.
    await send("DELETE", `/api/logs/${id}`, token);
    const undone = logEntrySchema.parse(
      (await putLog(t, token, id, sampleEntry(t, 30, 420))).json(),
    );
    expect(undone).toMatchObject({ deletedAt: null, babyId: bunny.id });
    // Changing the baby.
    const moved = logEntrySchema.parse(
      (await editLog(t, token, id, { ...sampleEntry(t, 30, 420), babyId: fish.id })).json(),
    );
    expect(moved.babyId).toBe(fish.id);
    // Clearing it.
    const cleared = logEntrySchema.parse(
      (await editLog(t, token, id, { ...sampleEntry(t, 30, 420), babyId: null })).json(),
    );
    expect(cleared.babyId).toBeNull();
  });

  it("a new time with no baby has none; every answer says babyId", async () => {
    const { token } = await signUp(t);
    const id = newId();
    const res = await putLog(t, token, id, sampleEntry(t));
    expect(res.json()).toHaveProperty("babyId", null);
    expect((await allLogs(token)).entries[0]).toHaveProperty("babyId", null);
  });
});
