import {
  EMAIL_MAX_LENGTH,
  FAMILY_CODE_ALPHABET,
  FAMILY_CODE_LENGTH,
  LOG_EDIT_IF_MATCH,
  LOG_PAGE_SIZE,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PIN_PATTERN,
  BABIES_MAX,
  BABIES_SHOWING_MAX,
  CAREGIVERS_MAX,
  addCaregiverBodySchema,
  babyParamsSchema,
  caregiverParamsSchema,
  formatFamilyCode,
  isAllowedStartTime,
  logIdSchema,
  logsQuerySchema,
  normalizeFamilyCode,
  passwordLength,
  putBabyBodySchema,
  putLogBodySchema,
} from "@tummy/shared";
import type {
  Baby,
  Caregiver,
  CaregiverListItem,
  CaregiverRelationship,
  FamilyRole,
  LogEntry,
} from "@tummy/shared";
import { SAMPLE_CAREGIVERS, sampleLog } from "./sample-data";

/**
 * DEMO BUILD ONLY (DEMO=1, see docs/demo.md). A pretend API that lives in the browser, so the demo runs from
 * any static host with no server and no database. It answers the same paths, with the same
 * shapes (the shared Zod schemas), as apps/api, so every screen runs its real code.
 *
 * What it is not: secure. PINs and the owner's made-up email (ADR 0014) are kept in plain text
 * in this browser's localStorage, there is no rate limit and no cookie. Passwords are never
 * saved: they live in this page's memory only (see passwords below), because a visitor may type
 * a real one despite the note asking for a made-up one. That is fine for made-up sample data in a demo and is never
 * shipped in the real build: main.tsx loads this file only when the build-time constant
 * __DEMO__ is true, and Vite drops the import from every other build.
 */

const STORAGE_KEY = "tummy-demo-server";

/** The sample family shown on the demo sign-in screen. Made up. */
export const DEMO_FAMILY_CODE = "DEMQ2345TEST";
export const DEMO_PIN = "246810";

interface DemoAccount {
  /** Null for a family an owner made, until the owner sets a PIN (ADR 0014). */
  pin: string | null;
  rev: number;
  entries: LogEntry[];
  /** The owner's sign-in email, if the family has one. Made-up demo data. No password here. */
  owner?: { email: string } | null;
  /** Who uses the family (ADR 0015). Missing in demo data saved before caregivers existed. */
  caregivers?: DemoCaregiver[];
  /** Baby profiles (ADR 0026): icon and color only. Missing in demo data saved before them. */
  babies?: Baby[];
}

/** A caregiver as the demo keeps it: the same fields the API sends (made-up names only). */
interface DemoCaregiver {
  id: string;
  name: string;
  relationship: CaregiverRelationship;
  isOwner: boolean;
  basicsDone: boolean;
}

export interface DemoState {
  /** Keyed by family code (a new code moves the family to its new key). */
  accounts: Record<string, DemoAccount>;
  /** Family code this browser is signed in as, or null. Stands in for the session cookie. */
  session: string | null;
  /** True when this browser signed in as the family's owner, not with the code. */
  ownerSession?: boolean;
  /** The local day ("YYYY-MM-DD") the sample log was last placed on, so it can move forward. */
  sampleDay?: string;
  /** The caregiver this browser picked on the "Who is using this phone?" screen (code sessions). */
  caregiverId?: string | null;
}

function localDay(d: Date): string {
  return `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Noon on a "YYYY-MM-DD" local day, the inverse of localDay for laying out the sample log. */
function dayAt(day: string): Date | null {
  const [y, m, d] = day.split("-").map(Number);
  if (!y || !m || !d) return null;
  const at = new Date(y, m - 1, d, 12);
  // A malformed day such as "2026-13-45" would roll over to another date: treat it as unknown.
  return localDay(at) === day ? at : null;
}

/**
 * Keeps the sample log ending yesterday when someone comes back on a later day: each sample
 * entry that is still there is moved to its new time and given a new rev, so a phone that
 * already synced it pulls the change like any other edit. Entries a viewer added, and sample
 * entries a viewer changed, stay as they are.
 */
export function refreshSampleWeek(s: DemoState, now: Date): DemoState {
  const today = localDay(now);
  if (s.sampleDay === today) return s;
  const account = s.accounts[DEMO_FAMILY_CODE];
  if (!account) return { ...s, sampleDay: today };
  let rev = account.rev;
  const fresh = new Map(sampleLog(now).map((e) => [e.id, e]));
  // Where the sample log was laid out last time, so an entry the viewer edited is left alone.
  const before = s.sampleDay ? dayAt(s.sampleDay) : null;
  const laidOut = new Map((before ? sampleLog(before) : []).map((e) => [e.id, e]));
  const matchesLayout = (e: LogEntry) => {
    const was = laidOut.get(e.id);
    return was?.startedAt === e.startedAt && was.durationSeconds === e.durationSeconds;
  };
  // If no live sample entry sits where the last layout says (a demo saved before sampleDay
  // existed, or the phone's time zone changed since), there is no usable record: move them all.
  // A viewer who moved every single sample entry looks the same and loses those edits; fine for a demo.
  const known = account.entries.some(
    (e) => fresh.has(e.id) && e.deletedAt === null && matchesLayout(e),
  );
  const entries = account.entries.map((e) => {
    const moved = fresh.get(e.id);
    if (!moved || e.deletedAt !== null) return e;
    if (known && !matchesLayout(e)) return e;
    rev += 1;
    return { ...e, startedAt: moved.startedAt, rev };
  });
  return {
    ...s,
    sampleDay: today,
    accounts: { ...s.accounts, [DEMO_FAMILY_CODE]: { ...account, rev, entries } },
  };
}

/** Ids the sample log uses for its entries (see sample-data.ts): a small number at the end. */
function isSampleEntryId(id: string): boolean {
  return /^0d3e5a10-0000-4000-8000-0{9}[0-9a-f]{3}$/.test(id);
}

/**
 * True when the saved sample entries are the ones this build lays out: the same ids, and at least
 * one live entry with the length this build gives it. A saved demo from a build with another
 * sample plan (every day the same, for one) fails this and is brought up to the current plan.
 */
function sampleLayoutIsCurrent(account: DemoAccount, now: Date): boolean {
  // Only ids and lengths are compared, and neither depends on the day, so any day will do.
  const expected = new Map(sampleLog(now).map((e) => [e.id, e]));
  // A retired sample entry (deleted by an upgrade, below) is ignored: only a live one the
  // current plan does not make shows an older plan.
  const saved = account.entries.filter(
    (e) => isSampleEntryId(e.id) && (expected.has(e.id) || e.deletedAt === null),
  );
  if (saved.length !== expected.size || saved.some((e) => !expected.has(e.id))) return false;
  const live = saved.filter((e) => e.deletedAt === null);
  return (
    live.length === 0 || live.some((e) => expected.get(e.id)?.durationSeconds === e.durationSeconds)
  );
}

/**
 * A demo saved by an earlier build holds an older sample family (one week and two caregivers, or
 * a plan where every day looked the same). Puts the current sample log and caregivers in its
 * place, so a returning viewer sees the same family as a new one. What the viewer added is kept:
 * their own log entries, and any caregiver or owner sign-in they made, and the sample entries
 * they deleted stay deleted. Sample entries they edited are replaced. Every new entry gets a rev
 * above the family's last one, so a phone that already synced pulls the change. Answers the same
 * object when the saved family is already current. Exported for its unit test.
 */
export function upgradeSampleFamily(s: DemoState, now: Date): DemoState {
  const account = s.accounts[DEMO_FAMILY_CODE];
  if (!account) return s;
  const have = new Set((account.caregivers ?? []).map((c) => c.id));
  if (SAMPLE_CAREGIVERS.every((c) => have.has(c.id)) && sampleLayoutIsCurrent(account, now)) {
    return s;
  }
  let rev = account.rev;
  const sample = sampleLog(now);
  const sampleIds = new Set(sample.map((e) => e.id));
  const kept = account.entries.filter((e) => !isSampleEntryId(e.id));
  // Sample entries an earlier plan made that this one does not are marked deleted with a new
  // rev, not dropped: a phone that already synced them only learns they are gone from that.
  const retired = account.entries
    .filter((e) => isSampleEntryId(e.id) && !sampleIds.has(e.id))
    .map((e) => {
      if (e.deletedAt !== null) return e;
      rev += 1;
      return { ...e, deletedAt: now.toISOString(), rev };
    });
  // A sample entry the viewer deleted stays deleted, as refreshSampleWeek leaves it.
  const deleted = new Map(
    account.entries
      .filter((e) => sampleIds.has(e.id) && e.deletedAt !== null)
      .map((e) => [e.id, e]),
  );
  const fresh = sample.map((e) => {
    const gone = deleted.get(e.id);
    if (gone) return gone;
    rev += 1;
    return { ...e, rev, deletedAt: null };
  });
  const added = SAMPLE_CAREGIVERS.filter((c) => !have.has(c.id)).map((c) => ({
    ...c,
    isOwner: false,
    basicsDone: true,
  }));
  return {
    ...s,
    sampleDay: localDay(now),
    accounts: {
      ...s.accounts,
      [DEMO_FAMILY_CODE]: {
        ...account,
        rev,
        entries: [...kept, ...retired, ...fresh],
        caregivers: [...(account.caregivers ?? []), ...added],
      },
    },
  };
}

/**
 * Reads the saved demo, moving the sample log forward if the day changed. A moved log is saved
 * at once: otherwise the next visit would hand out the same rev numbers again with other times,
 * and a phone that already pulled them would never see the change. Exported for its unit test.
 */
export function loadState(now = new Date()): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      const fresh = refreshSampleWeek(
        upgradeSampleFamily(withCaregiverFields(withoutPasswords(parsed)), now),
        now,
      );
      if (fresh !== parsed) localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
  } catch {
    // Storage blocked or unreadable: start fresh in memory.
  }
  return seed(now);
}

/**
 * Drops a password left in demo data saved by an earlier build, so it is not kept or saved again.
 * Answers the same object when there was none.
 */
function withoutPasswords(saved: DemoState): DemoState {
  const hasPassword = Object.values(saved.accounts).some((a) => a.owner && "password" in a.owner);
  if (!hasPassword) return saved;
  const accounts = Object.fromEntries(
    Object.entries(saved.accounts).map(([code, a]) => [
      code,
      a.owner ? { ...a, owner: { email: a.owner.email } } : a,
    ]),
  );
  return { ...saved, accounts };
}

/**
 * Fills in what demo data saved before caregivers existed lacks (ADR 0015): an empty caregiver
 * list, and no caregiver on each entry. Answers the same object when nothing was missing.
 */
function withCaregiverFields(saved: DemoState): DemoState {
  const missing = Object.values(saved.accounts).some(
    (a) => !a.caregivers || a.entries.some((e) => !("caregiverId" in e)),
  );
  if (!missing) return saved;
  const accounts = Object.fromEntries(
    Object.entries(saved.accounts).map(([code, a]) => [
      code,
      {
        ...a,
        caregivers: a.caregivers ?? [],
        entries: a.entries.map((e) => ({ ...e, caregiverId: e.caregiverId ?? null })),
      },
    ]),
  );
  return { ...saved, accounts };
}

function seed(now = new Date()): DemoState {
  const entries = sampleLog(now).map((e, i) => ({ ...e, rev: i + 1, deletedAt: null }));
  const caregivers = SAMPLE_CAREGIVERS.map((c) => ({ ...c, isOwner: false, basicsDone: true }));
  return {
    accounts: {
      [DEMO_FAMILY_CODE]: { pin: DEMO_PIN, rev: entries.length, entries, caregivers },
    },
    session: null,
    sampleDay: localDay(now),
  };
}

let state: DemoState = loadState();

/**
 * Owner passwords, by email, for this page visit only: never written to localStorage. After a
 * reload the demo has forgotten them, so the first password that passes the length rule for that
 * email becomes its password again. A stand-in that keeps typed passwords off the device.
 */
const passwords = new Map<string, string>();

function passwordMatches(email: string, typed: unknown): boolean {
  const known = passwords.get(email);
  if (known === undefined) {
    if (!passwordOk(typed, email)) return false;
    passwords.set(email, typed);
    return true;
  }
  return typed === known;
}

function save(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Kept in memory for this visit only.
  }
}

/** Puts the demo back to its starting point: the sample family only, signed out. */
export function resetDemoServer(): void {
  state = seed();
  passwords.clear();
  save();
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

function fail(code: string, status: number, message: string): Response {
  return json({ error: { code, message } }, status);
}

/**
 * A made-up family code for the demo. Each character is drawn evenly: a random byte at or above
 * the largest multiple of the alphabet's length is thrown away and drawn again, so `% length`
 * makes no character likelier (the same thing Node's crypto.randomInt does for the real API).
 */
function newFamilyCode(): string {
  const n = FAMILY_CODE_ALPHABET.length;
  const limit = 256 - (256 % n);
  let code = "";
  while (code.length < FAMILY_CODE_LENGTH) {
    for (const b of crypto.getRandomValues(new Uint8Array(FAMILY_CODE_LENGTH))) {
      if (b < limit && code.length < FAMILY_CODE_LENGTH) code += FAMILY_CODE_ALPHABET.charAt(b % n);
    }
  }
  return code;
}

function readBody(init: RequestInit | undefined): unknown {
  if (typeof init?.body !== "string") return undefined;
  try {
    return JSON.parse(init.body) as unknown;
  } catch {
    return undefined;
  }
}

function signedInAccount(): DemoAccount | null {
  return state.session ? (state.accounts[state.session] ?? null) : null;
}

/** The same rules as the real API (ADR 0014), worked out from the session. */
function roleOf(account: DemoAccount): FamilyRole {
  if (state.ownerSession) return "owner";
  return account.owner ? "helper" : "family";
}

/** Trimmed, lower case and NFC, as the API normalizes an email before hashing it. */
function normalEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase().normalize("NFC");
  if (email.length < 3 || email.length > EMAIL_MAX_LENGTH || !/^[^\s@]+@[^\s@]+$/u.test(email)) {
    return null;
  }
  return email;
}

/**
 * A rough stand-in for the API's password check: the length rule, plus refusing the app's name
 * or the email inside the password (the API also checks a list of common passwords).
 */
function passwordOk(password: unknown, email: string): password is string {
  if (typeof password !== "string") return false;
  const length = passwordLength(password);
  if (length < PASSWORD_MIN_LENGTH || length > PASSWORD_MAX_LENGTH) return false;
  const lower = password.toLowerCase();
  return !lower.includes("teletummy") && !lower.includes(email);
}

function emailTaken(email: string): boolean {
  return Object.values(state.accounts).some((a) => a.owner?.email === email);
}

function signIn(code: string, asOwner: boolean): void {
  state.session = code;
  state.ownerSession = asOwner;
  state.caregiverId = null;
  save();
}

function signOut(): void {
  state.session = null;
  state.ownerSession = false;
  state.caregiverId = null;
  save();
}

/** The caregiver using this browser, worked out the way the API does (ADR 0015). */
function currentCaregiver(account: DemoAccount): DemoCaregiver | null {
  const list = account.caregivers ?? [];
  if (state.ownerSession) return list.find((c) => c.isOwner) ?? null;
  return list.find((c) => c.id === state.caregiverId && !c.isOwner) ?? null;
}

function wireCaregiver(c: DemoCaregiver): Caregiver {
  return {
    id: c.id,
    name: c.name,
    relationship: c.relationship,
    isOwner: c.isOwner,
    basicsDone: c.basicsDone,
  };
}

/** One row of the family list: a helper sees the basics for their own row only (as the API). */
function wireListItem(account: DemoAccount, c: DemoCaregiver): CaregiverListItem {
  const wire = wireCaregiver(c);
  const showBasics = roleOf(account) !== "helper" || c.id === currentCaregiver(account)?.id;
  return showBasics ? wire : { ...wire, basicsDone: null };
}

/** Answers one request the way apps/api would. Exported for its unit test. */
export function handle(method: string, url: URL, init?: RequestInit): Response {
  const path = url.pathname.replace(/^.*?\/api\//, "/api/");
  const body = readBody(init);

  if (path === "/api/health") return json({ ok: true });

  if (/^\/api\/auth\/(sign-up|sign-in)\/start$/.test(path) && method === "POST") {
    return json({ method: "family-code-pin" });
  }
  if (path === "/api/auth/sign-up/finish" && method === "POST") {
    const pin = (body as { pin?: unknown } | undefined)?.pin;
    if (typeof pin !== "string" || !/^[0-9]{6}$/.test(pin)) {
      return fail("weak_pin", 400, "Pick a different PIN.");
    }
    const code = newFamilyCode();
    state.accounts[code] = { pin, rev: 0, entries: [], owner: null };
    signIn(code, false);
    return json({ familyCode: code });
  }
  if (path === "/api/auth/sign-in/finish" && method === "POST") {
    const b = body as { familyCode?: unknown; pin?: unknown } | undefined;
    const code = typeof b?.familyCode === "string" ? normalizeFamilyCode(b.familyCode) : "";
    const account = state.accounts[code];
    // A family with no PIN yet opens nothing with its code, with the same answer as a wrong PIN.
    const pin = account?.pin ?? null;
    if (pin === null || pin !== b?.pin) {
      return fail("sign_in_failed", 401, "That family code and PIN do not match.");
    }
    signIn(code, false);
    return json({ signedIn: true });
  }
  if (path === "/api/auth/sign-out-everywhere") {
    // As the API: a helper would sign the owner out too, so only the owner or a no-owner family may.
    const account = signedInAccount();
    if (account && roleOf(account) === "helper") {
      return fail("forbidden", 403, "Only the owner can do that.");
    }
    signOut();
    return json({ signedOut: true });
  }
  if (path === "/api/auth/sign-out") {
    signOut();
    return json({ signedOut: true });
  }

  // The owner sign-in (ADR 0014). No providers and no reset mail in the demo.
  if (path === "/api/auth/options" && method === "GET") {
    return json({ emailPassword: true, providers: [], passwordReset: false });
  }
  if (path === "/api/auth/owner/sign-up" && method === "POST") {
    const b = body as { email?: unknown; password?: unknown } | undefined;
    const email = normalEmail(b?.email);
    if (!email) return fail("bad_request", 400, "Bad request.");
    if (!passwordOk(b?.password, email))
      return fail("weak_password", 400, "Pick another password.");
    if (emailTaken(email)) return fail("email_taken", 409, "That email already has a sign-in.");
    const code = newFamilyCode();
    state.accounts[code] = {
      pin: null,
      rev: 0,
      entries: [],
      owner: { email },
    };
    passwords.set(email, b.password);
    signIn(code, true);
    return json({ familyCode: formatFamilyCode(code) }, 201);
  }
  if (path === "/api/auth/owner/sign-in" && method === "POST") {
    const b = body as { email?: unknown; password?: unknown } | undefined;
    const email = normalEmail(b?.email);
    const found = Object.entries(state.accounts).find(
      ([, a]) => email !== null && a.owner?.email === email,
    );
    if (!found || email === null || !passwordMatches(email, b?.password)) {
      return fail("sign_in_failed", 401, "That email and password do not match.");
    }
    signIn(found[0], true);
    return json({ signedIn: true });
  }
  if (path === "/api/auth/password/forgot" && method === "POST") {
    return fail("not_available", 404, "Reset mail is not set up.");
  }
  if (path === "/api/auth/password/reset" && method === "POST") {
    // The demo never sends a link, so no link can work.
    return fail("invalid_link", 400, "This link does not work.");
  }

  const account = signedInAccount();
  if (path === "/api/me") {
    if (!account) return fail("unauthorized", 401, "Please sign in.");
    const role = roleOf(account);
    if (method === "DELETE") {
      const b = body as { pin?: unknown; password?: unknown } | undefined;
      if (role === "helper") return fail("forbidden", 403, "Only the owner can do that.");
      if (role === "owner") {
        if (!account.owner || !passwordMatches(account.owner.email, b?.password)) {
          return fail("sign_in_failed", 401, "That password is not right.");
        }
      } else if (b?.pin !== account.pin) {
        return fail("sign_in_failed", 401, "That PIN is not right.");
      }
      if (account.owner) passwords.delete(account.owner.email);
      const gone = state.session;
      state.accounts = Object.fromEntries(
        Object.entries(state.accounts).filter(([code]) => code !== gone),
      );
      signOut();
      return json({ deleted: true });
    }
    // One browser is one phone: it is either the owner's phone or a phone using the code.
    return json({
      signedIn: true,
      phonesSignedIn: 1,
      role,
      codePhones: role === "owner" ? 0 : 1,
      pinSet: account.pin !== null,
      ownerSignIn: role === "owner" ? { email: true, providers: [] } : null,
      caregiver: (() => {
        const me = currentCaregiver(account);
        return me ? wireCaregiver(me) : null;
      })(),
    });
  }

  if (path === "/api/auth/owner/add" && method === "POST") {
    if (!account) return fail("unauthorized", 401, "Please sign in.");
    if (roleOf(account) !== "family") return fail("forbidden", 403, "This family has an owner.");
    const b = body as { email?: unknown; password?: unknown; pin?: unknown } | undefined;
    const email = normalEmail(b?.email);
    if (!email || typeof b?.pin !== "string" || !PIN_PATTERN.test(b.pin)) {
      return fail("bad_request", 400, "Bad request.");
    }
    // The family PIN again, as the real API asks (and as deleting does), before anything changes.
    if (b.pin !== account.pin) return fail("sign_in_failed", 401, "That PIN is not right.");
    if (!passwordOk(b.password, email)) return fail("weak_password", 400, "Pick another password.");
    if (emailTaken(email)) return fail("email_taken", 409, "That email already has a sign-in.");
    account.owner = { email };
    passwords.set(email, b.password);
    // The person who added the sign-in is its owner from now on, on this phone too, and the
    // caregiver this phone picked becomes the owner's caregiver (as the API's handCaregiverToOwner).
    const me = currentCaregiver(account);
    if (me && !(account.caregivers ?? []).some((c) => c.isOwner)) me.isOwner = true;
    state.ownerSession = true;
    state.caregiverId = null;
    save();
    return json({ ownerAdded: true });
  }

  // Owner only from here: the password, the family code and the PIN.
  const ownerOnly = /^\/api\/(me\/password|family\/(code|pin|code\/rotate))$/.test(path);
  if (ownerOnly) {
    if (!account) return fail("unauthorized", 401, "Please sign in.");
    if (roleOf(account) !== "owner" || !account.owner || !state.session) {
      return fail("forbidden", 403, "Only the owner can do that.");
    }
    if (path === "/api/me/password" && method === "POST") {
      const b = body as { currentPassword?: unknown; newPassword?: unknown } | undefined;
      if (!passwordMatches(account.owner.email, b?.currentPassword)) {
        return fail("sign_in_failed", 401, "That password is not right.");
      }
      const newPassword = b?.newPassword;
      if (!passwordOk(newPassword, account.owner.email)) {
        return fail("weak_password", 400, "Pick another password.");
      }
      passwords.set(account.owner.email, newPassword);
      return json({ changed: true });
    }
    if (path === "/api/family/code" && method === "GET") {
      return json({ familyCode: formatFamilyCode(state.session) });
    }
    if (path === "/api/family/pin" && method === "POST") {
      const pin = (body as { pin?: unknown } | undefined)?.pin;
      if (typeof pin !== "string" || !PIN_PATTERN.test(pin)) {
        return fail("weak_pin", 400, "Pick a different PIN.");
      }
      account.pin = pin;
      save();
      return json({ pinSet: true });
    }
    if (path === "/api/family/code/rotate" && method === "POST") {
      // The family moves to its new code. Any phone using the old code is signed out; in the
      // demo the only phone is this one, the owner's, which stays signed in.
      const code = newFamilyCode();
      const old = state.session;
      state.accounts = Object.fromEntries(
        Object.entries(state.accounts).filter(([c]) => c !== old),
      );
      state.accounts[code] = account;
      state.session = code;
      save();
      return json({ familyCode: formatFamilyCode(code) });
    }
  }

  // Who is using the family (ADR 0015). The same rules as apps/api/src/caregivers/routes.ts.
  if (path === "/api/caregivers" || path.startsWith("/api/caregivers/")) {
    if (!account) return fail("unauthorized", 401, "Please sign in.");
    const list = (account.caregivers ??= []);
    if (path === "/api/caregivers" && method === "GET") {
      return json({ caregivers: list.map((c) => wireListItem(account, c)) });
    }
    if (path === "/api/caregivers" && method === "POST") {
      const parsed = addCaregiverBodySchema.safeParse(body);
      if (!parsed.success) return fail("bad_request", 400, "Bad request.");
      if (state.ownerSession && list.some((c) => c.isOwner)) {
        return fail("bad_request", 400, "Bad request.");
      }
      // The limit counts helpers only: the owner can always add their own row.
      if (!state.ownerSession && list.filter((c) => !c.isOwner).length >= CAREGIVERS_MAX) {
        return fail(
          "too_many_caregivers",
          400,
          "This family already has as many caregivers as it can hold.",
        );
      }
      const added: DemoCaregiver = {
        id: crypto.randomUUID(),
        name: parsed.data.name,
        relationship: parsed.data.relationship,
        isOwner: state.ownerSession === true,
        basicsDone: false,
      };
      list.push(added);
      if (!state.ownerSession) state.caregiverId = added.id;
      save();
      return json(wireCaregiver(added));
    }
    if (path === "/api/caregivers/me/basics-done" && method === "POST") {
      const me = currentCaregiver(account);
      if (!me) return fail("bad_request", 400, "Bad request.");
      me.basicsDone = true;
      save();
      return json(wireCaregiver(me));
    }
    const choose = /^\/api\/caregivers\/([^/]+)\/choose$/.exec(path);
    if (choose?.[1] && method === "POST") {
      if (state.ownerSession) return fail("forbidden", 403, "Only the owner can do that.");
      const params = caregiverParamsSchema.safeParse({ id: choose[1] });
      if (!params.success) return fail("bad_request", 400, "Bad request.");
      const picked = list.find((c) => c.id === params.data.id && !c.isOwner);
      if (!picked) return fail("not_found", 404, "Not found.");
      state.caregiverId = picked.id;
      save();
      return json(wireCaregiver(picked));
    }
    return fail("not_found", 404, "Not found.");
  }

  // Baby profiles (ADR 0026). The same rules as apps/api/src/babies/routes.ts.
  if (path === "/api/babies" || path.startsWith("/api/babies/")) {
    if (!account) return fail("unauthorized", 401, "Please sign in.");
    const babies = (account.babies ??= []);
    if (path === "/api/babies") {
      return method === "GET" ? json({ babies }) : fail("not_found", 404, "Not found.");
    }
    const match = /^\/api\/babies\/([^/]+?)(?:\/(hide|show))?$/.exec(path);
    const action = match?.[2];
    // Only the four routes the API has; anything else is "not found", before any other check.
    const known =
      match !== null &&
      ((action === undefined && (method === "PUT" || method === "DELETE")) ||
        (action !== undefined && method === "POST"));
    if (!known) return fail("not_found", 404, "Not found.");
    const params = babyParamsSchema.safeParse({ id: match[1] });
    if (!params.success) return fail("bad_request", 400, "Bad request.");
    const id = params.data.id;
    const existing = babies.find((b) => b.id === id);
    const showing = babies.filter((b) => !b.hidden);
    const iconTaken = (icon: string) => showing.some((b) => b.icon === icon && b.id !== id);
    const tooMany = () =>
      fail("too_many_babies", 400, "This family already shows as many babies as it can hold.");
    const taken = () =>
      fail("icon_taken", 409, "Another baby in this family already has that picture.");
    if (method === "PUT") {
      const parsed = putBabyBodySchema.safeParse(body);
      if (!parsed.success) return fail("bad_request", 400, "Bad request.");
      // With If-Match: * it only changes a baby the family has (never adds one back).
      const ifMatch = new Headers(init?.headers).get("if-match");
      if (ifMatch !== null && (ifMatch.trim() !== LOG_EDIT_IF_MATCH || !existing)) {
        return fail("precondition_failed", 412, "That entry is no longer there to change.");
      }
      if (!existing && (babies.length >= BABIES_MAX || showing.length >= BABIES_SHOWING_MAX)) {
        return tooMany();
      }
      if (!existing?.hidden && iconTaken(parsed.data.icon)) return taken();
      const baby: Baby = existing
        ? { ...existing, ...parsed.data }
        : { id, ...parsed.data, hidden: false, createdAt: new Date().toISOString() };
      account.babies = existing ? babies.map((b) => (b.id === id ? baby : b)) : [...babies, baby];
      save();
      return json(baby);
    }
    // Hiding, showing and deleting are the manager's: the owner, or anyone with no owner.
    if (roleOf(account) === "helper") return fail("forbidden", 403, "Only the owner can do that.");
    if (!existing) return fail("not_found", 404, "Not found.");
    if (method === "POST") {
      const hidden = action === "hide";
      if (!hidden && existing.hidden) {
        if (showing.length >= BABIES_SHOWING_MAX) return tooMany();
        if (iconTaken(existing.icon)) return taken();
      }
      const baby: Baby = { ...existing, hidden };
      account.babies = babies.map((b) => (b.id === id ? baby : b));
      save();
      return json(baby);
    }
    // DELETE: each of the baby's times is marked deleted with no baby and a new rev, then the
    // baby goes.
    const now = new Date().toISOString();
    account.entries = account.entries.map((e) => {
      if (e.babyId !== id) return e;
      account.rev += 1;
      return { ...e, babyId: null, deletedAt: e.deletedAt ?? now, rev: account.rev };
    });
    account.babies = babies.filter((b) => b.id !== id);
    save();
    return json({ deleted: true });
  }

  if (path === "/api/logs" && method === "GET") {
    if (!account) return fail("unauthorized", 401, "Please sign in.");
    const query = logsQuerySchema.safeParse(Object.fromEntries(url.searchParams));
    if (!query.success) return fail("bad_request", 400, "Bad request.");
    const since = query.data.since ?? 0;
    const all = account.entries.filter((e) => e.rev > since).sort((a, b) => a.rev - b.rev);
    const newer = all.slice(0, LOG_PAGE_SIZE);
    // Same rule as the real API: the highest rev in this page, or `since` when it is empty.
    const latestRev = newer.at(-1)?.rev ?? since;
    return json({ entries: newer, latestRev, more: all.length > newer.length });
  }

  const logMatch = /^\/api\/logs\/([^/]+)$/.exec(path);
  if (logMatch?.[1]) {
    if (!account) return fail("unauthorized", 401, "Please sign in.");
    const idCheck = logIdSchema.safeParse(logMatch[1]);
    if (!idCheck.success) return fail("bad_request", 400, "Bad request.");
    const id = idCheck.data;
    const existing = account.entries.find((e) => e.id === id);
    if (method === "PUT") {
      const parsed = putLogBodySchema.safeParse(body);
      if (!parsed.success || !isAllowedStartTime(new Date(parsed.data.startedAt), new Date())) {
        return fail("bad_request", 400, "Check the time.");
      }
      // Same rule as the real API (ADR 0016): with If-Match, an edit changes only an entry that
      // is there and not deleted, and only "*" can match; it never creates or brings one back.
      const ifMatch = new Headers(init?.headers).get("if-match");
      if (
        ifMatch !== null &&
        (ifMatch.trim() !== LOG_EDIT_IF_MATCH || existing?.deletedAt !== null)
      ) {
        return fail("precondition_failed", 412, "That entry is no longer there to change.");
      }
      account.rev += 1;
      // The first save tags the entry with who is using this phone; an edit keeps that tag.
      const caregiverId = existing ? existing.caregiverId : (currentCaregiver(account)?.id ?? null);
      // Which baby (ADR 0026): missing keeps it; another family's or a deleted baby is none.
      const { babyId: sent, ...times } = parsed.data;
      const babyId =
        sent === undefined
          ? (existing?.babyId ?? null)
          : sent !== null && (account.babies ?? []).some((b) => b.id === sent)
            ? sent
            : null;
      const entry: LogEntry = {
        id,
        ...times,
        caregiverId,
        babyId,
        rev: account.rev,
        deletedAt: null,
      };
      account.entries = [...account.entries.filter((e) => e.id !== id), entry];
      save();
      return json(entry);
    }
    if (method === "DELETE") {
      if (!existing) return fail("not_found", 404, "Not found.");
      account.rev += 1;
      const entry: LogEntry = {
        ...existing,
        rev: account.rev,
        deletedAt: new Date().toISOString(),
      };
      account.entries = [...account.entries.filter((e) => e.id !== id), entry];
      save();
      return json(entry);
    }
  }
  return fail("not_found", 404, "Not found.");
}

/** Sends every /api/ request on this page to handle() instead of the network. */
export function installDemoServer(): void {
  const realFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(raw, window.location.href);
    if (url.pathname.includes("/api/")) {
      const method = init?.method ?? (input instanceof Request ? input.method : "GET");
      // A short wait so loading states show the way they would on a phone.
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve(handle(method.toUpperCase(), url, init));
        }, 120);
      });
    }
    return realFetch(input, init);
  };
}
