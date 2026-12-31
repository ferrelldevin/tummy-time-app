import { CAREGIVERS_MAX, FAMILY_CODE_ALPHABET } from "@tummy/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEMO_FAMILY_CODE,
  DEMO_PIN,
  handle,
  loadState,
  refreshSampleWeek,
  upgradeSampleFamily,
  resetDemoServer,
} from "./demo-server";
import type { DemoState } from "./demo-server";
import { SAMPLE_CAREGIVERS, sampleLog } from "./sample-data";

const base = "https://demo.invalid";
async function call(method: string, path: string, body?: unknown) {
  const init = body === undefined ? undefined : { body: JSON.stringify(body) };
  const res = handle(method, new URL(path, base), init);
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

describe("demo server", () => {
  beforeEach(() => {
    localStorage.clear();
    resetDemoServer();
  });

  it("is signed out at the start, and the sample family can sign in and read its week", async () => {
    expect((await call("GET", "/api/me")).status).toBe(401);
    const signIn = await call("POST", "/api/auth/sign-in/finish", {
      familyCode: "demq 2345 test",
      pin: DEMO_PIN,
    });
    expect(signIn.body).toEqual({ signedIn: true });
    const logs = await call("GET", "/api/logs?since=0");
    expect((logs.body.entries as unknown[]).length).toBeGreaterThan(5);
    expect(DEMO_FAMILY_CODE).toHaveLength(12);
  });

  it("refuses a wrong PIN", async () => {
    const res = await call("POST", "/api/auth/sign-in/finish", {
      familyCode: DEMO_FAMILY_CODE,
      pin: "000000",
    });
    expect(res.status).toBe(401);
  });

  it("draws family code letters evenly: a byte that would favor some letters is thrown away", async () => {
    // 255 is past the largest multiple of the alphabet's length, so it must be redrawn. Without
    // that, 255 % 31 would make the 8th letter likelier than the rest.
    const draws = [255, 0];
    const spy = vi.spyOn(crypto, "getRandomValues").mockImplementation(((a: Uint8Array) => {
      a.fill(draws.shift() ?? 0);
      return a;
    }) as typeof crypto.getRandomValues);
    const made = await call("POST", "/api/auth/sign-up/finish", { pin: "135792" });
    spy.mockRestore();
    expect(made.body.familyCode).toBe(FAMILY_CODE_ALPHABET.charAt(0).repeat(12));
  });

  it("creates an account with an empty log, saves and deletes a time with rising revs", async () => {
    const made = await call("POST", "/api/auth/sign-up/finish", { pin: "135792" });
    expect(made.body.familyCode).toMatch(/^[2-9A-HJKMNP-Z]{12}$/);
    const id = "11111111-2222-4333-8444-555555555555";
    const put = await call("PUT", `/api/logs/${id}`, {
      startedAt: new Date().toISOString(),
      durationSeconds: 300,
    });
    expect(put.body.rev).toBe(1);
    const del = await call("DELETE", `/api/logs/${id}`);
    expect(del.body.rev).toBe(2);
    expect(del.body.deletedAt).not.toBeNull();
    const pull = await call("GET", "/api/logs?since=1");
    expect(pull.body).toMatchObject({ latestRev: 2, more: false });
  });

  it("an edit (If-Match: *) changes a live entry, and never brings back a deleted one (ADR 0016)", async () => {
    await call("POST", "/api/auth/sign-up/finish", { pin: "135792" });
    const id = "11111111-2222-4333-8444-555555555556";
    const now = new Date().toISOString();
    // The same headers object apiCall sends.
    const edit = (durationSeconds: number, ifMatch = "*") => {
      const res = handle("PUT", new URL(`/api/logs/${id}`, base), {
        headers: { "if-match": ifMatch, "content-type": "application/json" },
        body: JSON.stringify({ startedAt: now, durationSeconds }),
      });
      return res.status;
    };
    // Nothing there yet: an edit creates nothing.
    expect(edit(120)).toBe(412);
    expect((await call("GET", "/api/logs?since=0")).body.entries).toEqual([]);
    await call("PUT", `/api/logs/${id}`, { startedAt: now, durationSeconds: 60 });
    expect(edit(120)).toBe(200);
    // Only "*" can match.
    expect(edit(180, '"1"')).toBe(412);
    await call("DELETE", `/api/logs/${id}`);
    expect(edit(240)).toBe(412);
    const after = (await call("GET", "/api/logs?since=0")).body.entries as {
      durationSeconds: number;
      deletedAt: string | null;
    }[];
    expect(after).toHaveLength(1);
    expect(after[0]?.durationSeconds).toBe(120);
    expect(after[0]?.deletedAt).not.toBeNull();
    // A plain PUT (Undo) still brings it back.
    const back = await call("PUT", `/api/logs/${id}`, { startedAt: now, durationSeconds: 120 });
    expect(back.body.deletedAt).toBeNull();
  });

  it("forgets the signed-in family on sign out", async () => {
    await call("POST", "/api/auth/sign-up/finish", { pin: "135792" });
    await call("POST", "/api/auth/sign-out");
    expect((await call("GET", "/api/me")).status).toBe(401);
  });

  it("answers latestRev the way the real API does: highest rev in the page, or since", async () => {
    await call("POST", "/api/auth/sign-in/finish", { familyCode: DEMO_FAMILY_CODE, pin: DEMO_PIN });
    const all = await call("GET", "/api/logs?since=0");
    const revs = (all.body.entries as { rev: number }[]).map((e) => e.rev);
    expect(all.body.latestRev).toBe(Math.max(...revs));
    const none = await call("GET", `/api/logs?since=${String(Math.max(...revs) + 5)}`);
    expect(none.body).toMatchObject({ entries: [], latestRev: Math.max(...revs) + 5 });
  });

  it("refuses what the real API refuses: a bad since, a bad ID, a start time out of range", async () => {
    await call("POST", "/api/auth/sign-up/finish", { pin: "135792" });
    expect((await call("GET", "/api/logs?since=abc")).status).toBe(400);
    const now = new Date().toISOString();
    const upper = "11111111-2222-4333-8444-55555555555A";
    expect(
      (await call("PUT", `/api/logs/${upper}`, { startedAt: now, durationSeconds: 60 })).status,
    ).toBe(400);
    const id = "11111111-2222-4333-8444-555555555555";
    const old = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000).toISOString();
    expect(
      (await call("PUT", `/api/logs/${id}`, { startedAt: old, durationSeconds: 60 })).status,
    ).toBe(400);
  });

  it("moves the sample week forward on a later day, with new revs, and keeps added entries", () => {
    const day1 = new Date(2026, 0, 10, 12);
    const day4 = new Date(2026, 0, 13, 12);
    const entries = sampleLog(day1).map((e, i) => ({ ...e, rev: i + 1, deletedAt: null }));
    const added = {
      id: "11111111-2222-4333-8444-555555555555",
      startedAt: day1.toISOString(),
      durationSeconds: 60,
      caregiverId: null,
      rev: entries.length + 1,
      deletedAt: null,
    };
    const before: DemoState = {
      accounts: {
        [DEMO_FAMILY_CODE]: { pin: DEMO_PIN, rev: added.rev, entries: [...entries, added] },
      },
      session: null,
      sampleDay: "2026-01-10",
    };
    const after = refreshSampleWeek(before, day4);
    const account = after.accounts[DEMO_FAMILY_CODE];
    expect(after.sampleDay).toBe("2026-01-13");
    expect(account?.entries.find((e) => e.id === added.id)).toEqual(added);
    const first = account?.entries.find((e) => e.id === entries[0]?.id);
    expect(first?.startedAt).toBe(sampleLog(day4)[0]?.startedAt);
    expect(first?.rev).toBeGreaterThan(added.rev);
    expect(account?.rev).toBe(added.rev + entries.length);
    // Same day again: nothing moves.
    expect(refreshSampleWeek(after, day4)).toBe(after);
  });

  it("leaves a sample entry the viewer changed where they put it", () => {
    const day1 = new Date(2026, 0, 10, 12);
    const day4 = new Date(2026, 0, 13, 12);
    const [first, ...rest] = sampleLog(day1).map((e, i) => ({
      ...e,
      rev: i + 1,
      deletedAt: null,
    }));
    if (!first) throw new Error("the sample week is empty");
    const entries = [first, ...rest];
    const edited = { ...first, durationSeconds: 600, rev: entries.length + 1 };
    const before: DemoState = {
      accounts: {
        [DEMO_FAMILY_CODE]: {
          pin: DEMO_PIN,
          rev: edited.rev,
          entries: [edited, ...entries.slice(1)],
        },
      },
      session: null,
      sampleDay: "2026-01-10",
    };
    const account = refreshSampleWeek(before, day4).accounts[DEMO_FAMILY_CODE];
    expect(account?.entries.find((e) => e.id === edited.id)).toEqual(edited);
    // The untouched ones still move.
    expect(account?.entries.find((e) => e.id === entries[1]?.id)?.startedAt).toBe(
      sampleLog(day4)[1]?.startedAt,
    );
  });

  it("moves the whole week when nothing matches the last layout (time zone changed, bad day)", () => {
    const day1 = new Date(2026, 0, 10, 12);
    const day4 = new Date(2026, 0, 13, 12);
    // Laid out in another time zone: every stored time is five hours off what this phone computes.
    const shifted = sampleLog(day1).map((e, i) => ({
      ...e,
      startedAt: new Date(Date.parse(e.startedAt) + 5 * 3600_000).toISOString(),
      rev: i + 1,
      deletedAt: null,
    }));
    for (const sampleDay of ["2026-01-10", "2026-13-45"]) {
      const before: DemoState = {
        accounts: {
          [DEMO_FAMILY_CODE]: { pin: DEMO_PIN, rev: shifted.length, entries: shifted },
        },
        session: null,
        sampleDay,
      };
      const account = refreshSampleWeek(before, day4).accounts[DEMO_FAMILY_CODE];
      expect(account?.entries.map((e) => e.startedAt)).toEqual(
        sampleLog(day4).map((e) => e.startedAt),
      );
    }
  });

  it("saves a moved sample week at once, so the same revs are never handed out twice", () => {
    const day1 = new Date(2026, 0, 10, 12);
    const entries = sampleLog(day1).map((e, i) => ({ ...e, rev: i + 1, deletedAt: null }));
    const old: DemoState = {
      accounts: { [DEMO_FAMILY_CODE]: { pin: DEMO_PIN, rev: entries.length, entries } },
      session: DEMO_FAMILY_CODE,
      sampleDay: "2026-01-10",
    };
    localStorage.setItem("tummy-demo-server", JSON.stringify(old));
    const day2 = loadState(new Date(2026, 0, 11, 12));
    const saved = JSON.parse(localStorage.getItem("tummy-demo-server") ?? "{}") as DemoState;
    expect(saved.sampleDay).toBe("2026-01-11");
    expect(saved.accounts[DEMO_FAMILY_CODE]?.rev).toBe(day2.accounts[DEMO_FAMILY_CODE]?.rev);
    // The next day starts from the saved revs, not from day 1's.
    const day3 = loadState(new Date(2026, 0, 12, 12));
    expect(day3.accounts[DEMO_FAMILY_CODE]?.rev).toBe(entries.length * 3);
  });
});

describe("demo server: the owner sign-in and family sharing (ADR 0014)", () => {
  const OWNER = { email: "Sam@Example.test", password: "green boats sing at noon" };

  beforeEach(() => {
    localStorage.clear();
    resetDemoServer();
  });

  async function ownerFamily() {
    const made = await call("POST", "/api/auth/owner/sign-up", OWNER);
    expect(made.status).toBe(201);
    return made.body.familyCode as string;
  }

  it("offers email and password only: no providers and no reset mail", async () => {
    expect((await call("GET", "/api/auth/options")).body).toEqual({
      emailPassword: true,
      providers: [],
      passwordReset: false,
    });
    expect((await call("POST", "/api/auth/password/forgot", { email: OWNER.email })).body).toEqual({
      error: { code: "not_available", message: expect.any(String) as string },
    });
    const reset = await call("POST", "/api/auth/password/reset", {
      token: "A".repeat(43),
      password: OWNER.password,
    });
    expect(reset.status).toBe(400);
    expect((reset.body.error as { code: string }).code).toBe("invalid_link");
  });

  it("owner sign-up makes a family with no PIN, answers the code in groups, and signs in as owner", async () => {
    const code = await ownerFamily();
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{4} [2-9A-HJKMNP-Z]{4} [2-9A-HJKMNP-Z]{4}$/);
    expect((await call("GET", "/api/me")).body).toEqual({
      signedIn: true,
      phonesSignedIn: 1,
      role: "owner",
      codePhones: 0,
      pinSet: false,
      ownerSignIn: { email: true, providers: [] },
      caregiver: null,
    });
    expect((await call("GET", "/api/family/code")).body).toEqual({ familyCode: code });
  });

  it("refuses a short password, one with the app's name or the email in it, and a taken email", async () => {
    const short = await call("POST", "/api/auth/owner/sign-up", {
      ...OWNER,
      password: "too short",
    });
    expect((short.body.error as { code: string }).code).toBe("weak_password");
    const named = await call("POST", "/api/auth/owner/sign-up", {
      ...OWNER,
      password: "my teletummy password",
    });
    expect((named.body.error as { code: string }).code).toBe("weak_password");
    const withEmail = await call("POST", "/api/auth/owner/sign-up", {
      ...OWNER,
      password: "sam@example.test is me",
    });
    expect((withEmail.body.error as { code: string }).code).toBe("weak_password");
    await ownerFamily();
    const again = await call("POST", "/api/auth/owner/sign-up", {
      email: " sam@EXAMPLE.test ",
      password: "another long phrase here",
    });
    expect(again.status).toBe(409);
    expect((again.body.error as { code: string }).code).toBe("email_taken");
  });

  it("owner sign-in: a wrong password is refused, the right one signs in as owner", async () => {
    await ownerFamily();
    await call("POST", "/api/auth/sign-out");
    const wrong = await call("POST", "/api/auth/owner/sign-in", { ...OWNER, password: "wrong" });
    expect(wrong.status).toBe(401);
    const right = await call("POST", "/api/auth/owner/sign-in", {
      email: "sam@example.test",
      password: OWNER.password,
    });
    expect(right.body).toEqual({ signedIn: true });
    expect((await call("GET", "/api/me")).body.role).toBe("owner");
  });

  it("the code opens nothing until the owner sets a PIN; then it signs in a helper who cannot manage", async () => {
    const code = await ownerFamily();
    await call("POST", "/api/auth/sign-out");
    const before = await call("POST", "/api/auth/sign-in/finish", {
      familyCode: code,
      pin: "482916",
    });
    expect(before.status).toBe(401);

    await call("POST", "/api/auth/owner/sign-in", OWNER);
    expect((await call("POST", "/api/family/pin", { pin: "12345" })).status).toBe(400);
    expect((await call("POST", "/api/family/pin", { pin: "482916" })).body).toEqual({
      pinSet: true,
    });
    await call("POST", "/api/auth/sign-out");

    const helper = await call("POST", "/api/auth/sign-in/finish", {
      familyCode: code,
      pin: "482916",
    });
    expect(helper.body).toEqual({ signedIn: true });
    expect((await call("GET", "/api/me")).body).toMatchObject({
      role: "helper",
      codePhones: 1,
      pinSet: true,
      ownerSignIn: null,
    });
    for (const [method, path] of [
      ["GET", "/api/family/code"],
      ["POST", "/api/family/code/rotate"],
      ["POST", "/api/me/password"],
    ] as const) {
      expect((await call(method, path, {})).status, path).toBe(403);
    }
    expect((await call("POST", "/api/family/pin", { pin: "111111" })).status).toBe(403);
    expect((await call("DELETE", "/api/me", { pin: "482916" })).status).toBe(403);
    expect((await call("POST", "/api/auth/owner/add", { ...OWNER, pin: "482916" })).status).toBe(
      403,
    );
    expect((await call("POST", "/api/auth/sign-out-everywhere")).status).toBe(403);
    // A helper still reads and adds tummy times.
    expect((await call("GET", "/api/logs?since=0")).status).toBe(200);
  });

  it("a family with no owner can add one; that phone is then the owner's", async () => {
    await call("POST", "/api/auth/sign-in/finish", { familyCode: DEMO_FAMILY_CODE, pin: DEMO_PIN });
    expect((await call("GET", "/api/me")).body).toMatchObject({ role: "family", pinSet: true });
    expect((await call("GET", "/api/family/code")).status).toBe(403);
    // The family PIN is asked again, as by the real API: none, or a wrong one, adds nothing.
    expect((await call("POST", "/api/auth/owner/add", OWNER)).status).toBe(400);
    const wrong = await call("POST", "/api/auth/owner/add", { ...OWNER, pin: "135790" });
    expect(wrong.status).toBe(401);
    expect((wrong.body.error as { code: string }).code).toBe("sign_in_failed");
    expect((await call("GET", "/api/me")).body.role).toBe("family");
    const added = await call("POST", "/api/auth/owner/add", { ...OWNER, pin: DEMO_PIN });
    expect(added.body).toEqual({ ownerAdded: true });
    expect((await call("GET", "/api/me")).body.role).toBe("owner");
    // From now on the code signs in helpers.
    await call("POST", "/api/auth/sign-out");
    await call("POST", "/api/auth/sign-in/finish", { familyCode: DEMO_FAMILY_CODE, pin: DEMO_PIN });
    expect((await call("GET", "/api/me")).body.role).toBe("helper");
  });

  it("changes the password only with the current one", async () => {
    await ownerFamily();
    const wrong = await call("POST", "/api/me/password", {
      currentPassword: "nope",
      newPassword: "a brand new long phrase",
    });
    expect(wrong.status).toBe(401);
    const weak = await call("POST", "/api/me/password", {
      currentPassword: OWNER.password,
      newPassword: "short",
    });
    expect((weak.body.error as { code: string }).code).toBe("weak_password");
    const ok = await call("POST", "/api/me/password", {
      currentPassword: OWNER.password,
      newPassword: "a brand new long phrase",
    });
    expect(ok.body).toEqual({ changed: true });
    await call("POST", "/api/auth/sign-out");
    expect((await call("POST", "/api/auth/owner/sign-in", OWNER)).status).toBe(401);
    expect(
      (
        await call("POST", "/api/auth/owner/sign-in", {
          email: OWNER.email,
          password: "a brand new long phrase",
        })
      ).status,
    ).toBe(200);
  });

  it("a new code replaces the old one: the old code opens nothing, the new one works", async () => {
    const old = await ownerFamily();
    await call("POST", "/api/family/pin", { pin: "482916" });
    const id = "11111111-2222-4333-8444-555555555555";
    await call("PUT", `/api/logs/${id}`, {
      startedAt: new Date().toISOString(),
      durationSeconds: 60,
    });
    const rotated = await call("POST", "/api/family/code/rotate");
    const fresh = rotated.body.familyCode as string;
    expect(fresh).not.toBe(old);
    // The owner stays signed in, with the same log.
    expect((await call("GET", "/api/family/code")).body).toEqual({ familyCode: fresh });
    expect(((await call("GET", "/api/logs?since=0")).body.entries as unknown[]).length).toBe(1);
    await call("POST", "/api/auth/sign-out");
    expect(
      (await call("POST", "/api/auth/sign-in/finish", { familyCode: old, pin: "482916" })).status,
    ).toBe(401);
    expect(
      (await call("POST", "/api/auth/sign-in/finish", { familyCode: fresh, pin: "482916" })).body,
    ).toEqual({ signedIn: true });
  });

  it("the owner deletes the family with the password, not the PIN", async () => {
    await ownerFamily();
    await call("POST", "/api/family/pin", { pin: "482916" });
    expect((await call("DELETE", "/api/me", { pin: "482916" })).status).toBe(401);
    expect((await call("DELETE", "/api/me", {})).status).toBe(401);
    expect((await call("DELETE", "/api/me", { password: OWNER.password })).body).toEqual({
      deleted: true,
    });
    expect((await call("GET", "/api/me")).status).toBe(401);
    expect((await call("POST", "/api/auth/owner/sign-in", OWNER)).status).toBe(401);
  });
  it("never writes a password to this browser's storage", async () => {
    const stored = () => localStorage.getItem("tummy-demo-server") ?? "";
    await call("POST", "/api/auth/owner/sign-up", OWNER);
    expect(stored()).toContain("sam@example.test");
    expect(stored()).not.toContain(OWNER.password);
    const newPassword = "quiet rivers hum all night";
    expect(
      (await call("POST", "/api/me/password", { currentPassword: OWNER.password, newPassword }))
        .status,
    ).toBe(200);
    expect(stored()).not.toContain(newPassword);
    expect(stored()).not.toContain("password");
  });

  it("drops a password left in demo data saved by an earlier build", () => {
    const old = loadState();
    const withPassword = {
      ...old,
      accounts: {
        ...old.accounts,
        ABCDEFGHJKMN: {
          pin: null,
          rev: 0,
          entries: [],
          owner: { email: "old@example.test", password: OWNER.password },
        },
      },
    };
    localStorage.setItem("tummy-demo-server", JSON.stringify(withPassword));
    const loaded = loadState();
    expect(loaded.accounts.ABCDEFGHJKMN?.owner).toEqual({ email: "old@example.test" });
    expect(localStorage.getItem("tummy-demo-server")).not.toContain(OWNER.password);
  });
});

describe("demo server: who is using the family (ADR 0015)", () => {
  const OWNER = { email: "Sam@Example.test", password: "green boats sing at noon" };
  const JORDAN = SAMPLE_CAREGIVERS[0].id;

  beforeEach(() => {
    localStorage.clear();
    resetDemoServer();
  });

  async function signInWithCode() {
    await call("POST", "/api/auth/sign-in/finish", { familyCode: DEMO_FAMILY_CODE, pin: DEMO_PIN });
  }

  it("a code phone starts as nobody, then picks a made-up sample caregiver", async () => {
    await signInWithCode();
    expect((await call("GET", "/api/me")).body.caregiver).toBeNull();
    const list = await call("GET", "/api/caregivers");
    expect((list.body.caregivers as { name: string }[]).map((c) => c.name)).toEqual([
      "Jordan",
      "Nana",
      "Alex",
    ]);
    expect((await call("POST", `/api/caregivers/${JORDAN}/choose`)).status).toBe(200);
    expect((await call("GET", "/api/me")).body.caregiver).toMatchObject({
      name: "Jordan",
      relationship: "mother",
      isOwner: false,
    });
  });

  it("tags a new entry with who is using the phone, and an edit keeps the first tag", async () => {
    await signInWithCode();
    const added = await call("POST", "/api/caregivers", {
      name: " Abuela ",
      relationship: "grandparent",
    });
    expect(added.body).toMatchObject({ name: "Abuela", basicsDone: false });
    const id = "11111111-2222-4333-8444-555555555555";
    const startedAt = new Date(Date.now() - 60_000).toISOString();
    const saved = await call("PUT", `/api/logs/${id}`, { startedAt, durationSeconds: 120 });
    expect(saved.body.caregiverId).toBe(added.body.id);
    await call("POST", `/api/caregivers/${JORDAN}/choose`);
    const edited = await call("PUT", `/api/logs/${id}`, { startedAt, durationSeconds: 180 });
    expect(edited.body.caregiverId).toBe(added.body.id);
    // The phone cannot set the tag itself: the body is strict.
    const forged = await call("PUT", `/api/logs/${id}`, {
      startedAt,
      durationSeconds: 60,
      caregiverId: JORDAN,
    });
    expect(forged.status).toBe(400);
  });

  it("marks the basics done only for someone who said who they are", async () => {
    await signInWithCode();
    expect((await call("POST", "/api/caregivers/me/basics-done")).status).toBe(400);
    await call("POST", "/api/caregivers", { name: "Kai", relationship: "other-caregiver" });
    expect((await call("POST", "/api/caregivers/me/basics-done")).body.basicsDone).toBe(true);
  });

  it("refuses a bad name or relationship, an unknown pick, and anyone signed out", async () => {
    await signInWithCode();
    for (const body of [
      { name: "", relationship: "mother" },
      { name: "x".repeat(41), relationship: "mother" },
      { name: "Kai", relationship: "boss" },
    ]) {
      expect((await call("POST", "/api/caregivers", body)).status).toBe(400);
    }
    const unknown = "22222222-2222-4333-8444-555555555555";
    expect((await call("POST", `/api/caregivers/${unknown}/choose`)).status).toBe(404);
    await call("POST", "/api/auth/sign-out");
    expect((await call("GET", "/api/caregivers")).status).toBe(401);
  });

  it("an owner gets one row; a helper can never pick it, and the owner cannot pick", async () => {
    await call("POST", "/api/auth/owner/sign-up", OWNER);
    const me = await call("POST", "/api/caregivers", { name: "Sam", relationship: "father" });
    expect(me.body.isOwner).toBe(true);
    expect(
      (await call("POST", "/api/caregivers", { name: "Sam", relationship: "father" })).status,
    ).toBe(400);
    expect((await call("POST", `/api/caregivers/${String(me.body.id)}/choose`)).status).toBe(403);
    await call("POST", "/api/family/pin", { pin: "482916" });
    const code = (await call("GET", "/api/family/code")).body.familyCode as string;
    await call("POST", "/api/auth/sign-out");
    await call("POST", "/api/auth/sign-in/finish", { familyCode: code, pin: "482916" });
    expect((await call("POST", `/api/caregivers/${String(me.body.id)}/choose`)).status).toBe(404);
  });

  /** An owner family with a PIN; this browser ends signed in with its code, as a helper. */
  async function ownerFamilyAsHelper(): Promise<void> {
    await call("POST", "/api/auth/owner/sign-up", OWNER);
    await call("POST", "/api/family/pin", { pin: "482916" });
    const code = (await call("GET", "/api/family/code")).body.familyCode as string;
    await call("POST", "/api/auth/sign-out");
    await call("POST", "/api/auth/sign-in/finish", { familyCode: code, pin: "482916" });
  }

  it("a helper sees who had the basics for their own row only, as the API", async () => {
    await call("POST", "/api/auth/owner/sign-up", OWNER);
    await call("POST", "/api/caregivers", { name: "Sam", relationship: "father" });
    await call("POST", "/api/caregivers/me/basics-done");
    await call("POST", "/api/family/pin", { pin: "482916" });
    const code = (await call("GET", "/api/family/code")).body.familyCode as string;
    await call("POST", "/api/auth/sign-out");
    await call("POST", "/api/auth/sign-in/finish", { familyCode: code, pin: "482916" });
    await call("POST", "/api/caregivers", { name: "Kai", relationship: "other-caregiver" });
    const seen = (await call("GET", "/api/caregivers")).body.caregivers as {
      name: string;
      basicsDone: boolean | null;
    }[];
    expect(seen.map((c) => [c.name, c.basicsDone])).toEqual([
      ["Sam", null],
      ["Kai", false],
    ]);
    await call("POST", "/api/auth/owner/sign-in", OWNER);
    const owner = (await call("GET", "/api/caregivers")).body.caregivers as {
      basicsDone: boolean | null;
    }[];
    expect(owner.map((c) => c.basicsDone)).toEqual([true, false]);
  });

  it(`${String(CAREGIVERS_MAX)} helpers never lock the owner out; a helper's next one is refused`, async () => {
    await ownerFamilyAsHelper();
    for (let i = 0; i < CAREGIVERS_MAX; i += 1) {
      const res = await call("POST", "/api/caregivers", {
        name: `Helper ${String(i)}`,
        relationship: "other-family",
      });
      expect(res.status).toBe(200);
    }
    const over = await call("POST", "/api/caregivers", {
      name: "More",
      relationship: "other-family",
    });
    expect(over.status).toBe(400);
    await call("POST", "/api/auth/owner/sign-in", OWNER);
    const mine = await call("POST", "/api/caregivers", { name: "Sam", relationship: "father" });
    expect(mine.status).toBe(200);
    expect(mine.body.isOwner).toBe(true);
  });

  it("adding an owner sign-in makes this phone's caregiver the owner", async () => {
    await signInWithCode();
    await call("POST", `/api/caregivers/${JORDAN}/choose`);
    expect((await call("POST", "/api/auth/owner/add", { ...OWNER, pin: DEMO_PIN })).status).toBe(
      200,
    );
    expect((await call("GET", "/api/me")).body.caregiver).toMatchObject({
      name: "Jordan",
      isOwner: true,
    });
  });

  it("fills in caregiver fields missing from demo data saved by an earlier build", () => {
    // Written the way a build from before caregivers saved it: no caregiver list on a family, and
    // no caregiverId on any entry. A family the viewer made keeps its entries and gets an empty
    // list; the sample family is brought up to the current sample (see the next test).
    const now = new Date();
    const old = (i: number) => ({
      id: `0d3e5a10-0000-4000-8000-a${String(i).padStart(11, "0")}`,
      startedAt: now.toISOString(),
      durationSeconds: 60,
      rev: i,
      deletedAt: null,
    });
    const saved = {
      accounts: { VIEWERFAMILY: { pin: "135790", rev: 2, entries: [old(1), old(2)] } },
      session: null,
      sampleDay: `${String(now.getFullYear())}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
    };
    localStorage.setItem("tummy-demo-server", JSON.stringify(saved));
    const loaded = loadState().accounts.VIEWERFAMILY;
    expect(loaded?.caregivers).toEqual([]);
    expect(loaded?.entries).toHaveLength(2);
    expect(loaded?.entries.every((e) => e.caregiverId === null)).toBe(true);
  });

  it("brings a sample family saved before caregivers existed up to the current one on load", () => {
    const now = new Date();
    const entries = sampleLog(now)
      .slice(0, 13)
      .map((e, i) => ({
        id: e.id,
        startedAt: e.startedAt,
        durationSeconds: e.durationSeconds,
        rev: i + 1,
        deletedAt: null,
      }));
    const saved = {
      accounts: { [DEMO_FAMILY_CODE]: { pin: DEMO_PIN, rev: entries.length, entries } },
      session: null,
      sampleDay: "2026-01-10",
    };
    localStorage.setItem("tummy-demo-server", JSON.stringify(saved));
    const loaded = loadState(now).accounts[DEMO_FAMILY_CODE];
    expect(loaded?.caregivers?.map((c) => c.name)).toEqual(["Jordan", "Nana", "Alex"]);
    expect(loaded?.entries).toHaveLength(sampleLog(now).length);
    expect(loaded?.entries.every((e) => typeof e.caregiverId === "string")).toBe(true);
  });

  it("replaces the older one-week sample family, keeping what the viewer added", () => {
    // The sample family as the one-week build saved it: two caregivers, the first entries of the
    // sample ids, and one entry and one caregiver the viewer added.
    const now = new Date(2026, 0, 20, 12);
    const oldSample = sampleLog(now)
      .slice(0, 13)
      .map((e, i) => ({
        ...e,
        durationSeconds: 120,
        rev: i + 1,
        deletedAt: i === 0 ? now.toISOString() : null,
      }));
    const mine = {
      id: "0d3e5a10-0000-4000-8000-b00000000001",
      startedAt: now.toISOString(),
      durationSeconds: 300,
      caregiverId: null,
      rev: 14,
      deletedAt: null,
    };
    const helper = {
      id: "0d3e5a10-0000-4000-8000-b00000000002",
      name: "Riley",
      relationship: "other-caregiver",
      isOwner: false,
      basicsDone: false,
    };
    const saved = {
      accounts: {
        [DEMO_FAMILY_CODE]: {
          pin: DEMO_PIN,
          rev: 14,
          entries: [...oldSample, mine],
          caregivers: [
            ...SAMPLE_CAREGIVERS.slice(0, 2).map((c) => ({
              ...c,
              isOwner: false,
              basicsDone: true,
            })),
            helper,
          ],
        },
      },
      session: DEMO_FAMILY_CODE,
      sampleDay: "2026-01-20",
    } as unknown as DemoState;
    const up = upgradeSampleFamily(saved, now);
    const family = up.accounts[DEMO_FAMILY_CODE];
    expect(family?.caregivers?.map((c) => c.name)).toEqual(["Jordan", "Nana", "Riley", "Alex"]);
    const fresh = sampleLog(now);
    expect(family?.entries).toHaveLength(fresh.length + 1);
    expect(family?.entries).toContainEqual(mine);
    // Every sample entry is the current one, with a rev above the family's last.
    const byId = new Map(family?.entries.map((e) => [e.id, e]));
    // The one the viewer deleted stays deleted, untouched.
    const [gone, ...rest] = fresh;
    expect(byId.get(gone?.id ?? "")).toEqual(oldSample[0]);
    for (const e of rest) {
      expect(byId.get(e.id)).toMatchObject({
        startedAt: e.startedAt,
        durationSeconds: e.durationSeconds,
        deletedAt: null,
      });
      expect(byId.get(e.id)?.rev).toBeGreaterThan(14);
    }
    expect(family?.rev).toBe(14 + rest.length);
    expect(up.session).toBe(DEMO_FAMILY_CODE);
    expect(up.sampleDay).toBe("2026-01-20");
    // Already current: nothing changes.
    expect(upgradeSampleFamily(up, now)).toBe(up);
  });
  it("replaces a sample log saved from an older plan, even with all three caregivers there", () => {
    // Saved by the build where every day of a week had the same sessions: the same caregivers, but
    // other lengths and one id this build no longer makes.
    const now = new Date(2026, 0, 20, 12);
    const fresh = sampleLog(now);
    const flat = [
      ...fresh.map((e, i) => ({ ...e, durationSeconds: 6 * 60 + 1, rev: i + 1, deletedAt: null })),
      {
        id: "0d3e5a10-0000-4000-8000-000000000fff",
        startedAt: now.toISOString(),
        durationSeconds: 60,
        caregiverId: null,
        rev: fresh.length + 1,
        deletedAt: null,
      },
    ];
    const saved = {
      accounts: {
        [DEMO_FAMILY_CODE]: {
          pin: DEMO_PIN,
          rev: flat.length,
          entries: flat,
          caregivers: SAMPLE_CAREGIVERS.map((c) => ({ ...c, isOwner: false, basicsDone: true })),
        },
      },
      session: null,
      sampleDay: "2026-01-20",
    } as unknown as DemoState;
    const up = upgradeSampleFamily(saved, now);
    const entries = up.accounts[DEMO_FAMILY_CODE]?.entries ?? [];
    const live = entries.filter((e) => e.deletedAt === null);
    expect(live.map((e) => [e.id, e.durationSeconds])).toEqual(
      fresh.map((e) => [e.id, e.durationSeconds]),
    );
    // The id this plan no longer makes is marked deleted with a new rev, so a phone that synced
    // it pulls the delete.
    const retired = entries.find((e) => e.id === "0d3e5a10-0000-4000-8000-000000000fff");
    expect(retired?.deletedAt).not.toBeNull();
    expect(retired?.rev).toBeGreaterThan(flat.length);
    expect(upgradeSampleFamily(up, now)).toBe(up);
  });
});

describe("demo server: baby profiles (ADR 0026)", () => {
  beforeEach(() => {
    localStorage.clear();
    resetDemoServer();
  });

  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

  async function newFamily() {
    const made = await call("POST", "/api/auth/sign-up/finish", { pin: "135792" });
    expect(made.status).toBe(200);
  }

  it("adds, changes, hides and shows babies by the API's rules, icon once among showing ones", async () => {
    await newFamily();
    expect((await call("GET", "/api/babies")).body).toEqual({ babies: [] });
    const fox = await call("PUT", `/api/babies/${id(1)}`, { icon: "fox", color: "sun" });
    expect(fox.body).toMatchObject({ id: id(1), icon: "fox", color: "sun", hidden: false });
    expect((await call("PUT", `/api/babies/${id(2)}`, { icon: "fox", color: "sky" })).status).toBe(
      409,
    );
    expect(
      (await call("PUT", `/api/babies/${id(2)}`, { icon: "olivia", color: "sky" })).status,
    ).toBe(400);
    expect((await call("POST", `/api/babies/${id(1)}/hide`)).body).toMatchObject({ hidden: true });
    expect((await call("PUT", `/api/babies/${id(2)}`, { icon: "fox", color: "sky" })).status).toBe(
      200,
    );
    // Fox is taken now, so the hidden one cannot come back.
    const back = await call("POST", `/api/babies/${id(1)}/show`);
    expect(back.status).toBe(409);
    expect((await call("POST", `/api/babies/${id(9)}/hide`)).status).toBe(404);
    // Addresses that are not routes answer 404, as the API does.
    expect((await call("PUT", "/api/babies", { icon: "cat", color: "sun" })).status).toBe(404);
    expect((await call("POST", `/api/babies/${id(1)}`)).status).toBe(404);
    expect((await call("GET", `/api/babies/${id(1)}`)).status).toBe(404);
  });

  it("a change with If-Match: * never adds a baby", async () => {
    await newFamily();
    const change = (n: number) =>
      handle("PUT", new URL(`/api/babies/${id(n)}`, base), {
        body: JSON.stringify({ icon: "cat", color: "sun" }),
        headers: { "if-match": "*" },
      });
    expect(change(3).status).toBe(412);
    await call("PUT", `/api/babies/${id(3)}`, { icon: "dog", color: "sun" });
    expect(change(3).status).toBe(200);
    expect((await call("GET", "/api/babies")).body).toMatchObject({ babies: [{ icon: "cat" }] });
  });

  it("keeps a time's baby when the edit leaves it out, and deleting a baby deletes its times", async () => {
    await newFamily();
    await call("PUT", `/api/babies/${id(1)}`, { icon: "cat", color: "sage" });
    const startedAt = new Date(Date.now() - 60_000).toISOString();
    const put = await call("PUT", `/api/logs/${id(5)}`, {
      startedAt,
      durationSeconds: 60,
      babyId: id(1),
    });
    expect(put.body).toMatchObject({ babyId: id(1) });
    const kept = await call("PUT", `/api/logs/${id(5)}`, { startedAt, durationSeconds: 90 });
    expect(kept.body).toMatchObject({ babyId: id(1), durationSeconds: 90 });
    // Not a baby of this family: stored as no baby, never refused.
    const none = await call("PUT", `/api/logs/${id(6)}`, {
      startedAt,
      durationSeconds: 60,
      babyId: id(8),
    });
    expect(none.body).toMatchObject({ babyId: null });
    const before = (kept.body.rev as number) + 1;
    expect((await call("DELETE", `/api/babies/${id(1)}`)).body).toEqual({ deleted: true });
    const changed = await call("GET", `/api/logs?since=${String(before)}`);
    const entries = changed.body.entries as {
      id: string;
      babyId: string | null;
      deletedAt: string | null;
    }[];
    expect(entries.map((e) => e.id)).toEqual([id(5)]);
    expect(entries[0]?.babyId).toBeNull();
    expect(entries[0]?.deletedAt).not.toBeNull();
    expect((await call("GET", "/api/babies")).body).toEqual({ babies: [] });
  });
});
