import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  authOptionsResponseSchema,
  familyCodeResponseSchema,
  familyCodeRotateBodySchema,
  familyCodeRotateResponseSchema,
  familyPinBodySchema,
  familyPinResponseSchema,
  formatFamilyCode,
  ownerAddBodySchema,
  ownerAddResponseSchema,
  ownerSignInBodySchema,
  ownerSignUpBodySchema,
  ownerSignUpResponseSchema,
  passwordChangeBodySchema,
  passwordChangeResponseSchema,
  passwordForgotBodySchema,
  passwordForgotResponseSchema,
  passwordResetBodySchema,
  passwordResetResponseSchema,
  providerLinkBodySchema,
  providerLinkResponseSchema,
  providerParamsSchema,
  providerStartQuerySchema,
  signInFinishResponseSchema,
  type ProviderResult,
  type SignInProvider,
} from "@tummy/shared";
import { forAccount, type AccountScope } from "../db/account-scope.js";
import { ApiError, defineRoute, redirectResponse } from "../http/api-rules.js";
import { credentialStore } from "./credential-store.js";
import { codeLookup, generateFamilyCode } from "./family-code.js";
import { defineAccountRoute } from "./guard.js";
import { decryptCode, emailLookup, encryptCode, subjectLookup } from "./keys.js";
import { OIDC_COOKIE, OIDC_COOKIE_ATTRIBUTES, OIDC_COOKIE_MAX_AGE_MS } from "./oidc.js";
import { isWeakPassword } from "./password-rules.js";
import { isCommonPin } from "./pin-rules.js";
import { RECENT_SIGN_IN_MS, startSession, type AuthDeps } from "./routes.js";
import { sessionCookie, type ActiveSession } from "./sessions.js";

/**
 * The owner sign-in and family sharing (ADR 0014, Block 11).
 *
 * - The owner signs up and in with an email and password, or with Google or Microsoft when the
 *   server has them configured. The email is kept only as a keyed hash: never readable.
 * - The family code and PIN still work. In a family that has an owner, a code session is a
 *   helper: it can log tummy time and read lessons, but not change the family.
 * - Only the owner can see or change the family code, set the PIN, or delete the family.
 *
 * Every route is added with defineRoute() or defineAccountRoute(), and reaches account rows only
 * through forAccount() and the pre-sign-in queries in src/auth/credential-store.ts.
 */

/** A reset link works for 30 minutes, once (ADR 0014). */
export const RESET_LINK_LIFETIME_MS = 30 * 60 * 1000;

const CREATE_TRIES = 3;

/** Where the web app reads `?signin=` after a "sign in with" round trip. */
function resultPage(mode: "sign-in" | "link" | "again" | null, result: ProviderResult): string {
  return `${mode === "link" || mode === "again" ? "/account" : "/sign-in"}?signin=${result}`;
}

/** The query a provider may send back. Every field is optional; unknown fields are a 400. */
const callbackQuerySchema = z.strictObject(
  Object.fromEntries(
    [
      "code",
      "state",
      "iss",
      "scope",
      "authuser",
      "hd",
      "prompt",
      "session_state",
      "client_info",
      "error",
      "error_description",
      "error_uri",
      "error_subcode",
    ].map((name) => [name, z.string().max(4096).optional()]),
  ),
);

function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function registerOwnerRoutes(app: FastifyInstance, deps: AuthDeps): void {
  const guard = { db: deps.db, sessions: deps.sessions };
  const store = credentialStore(deps.db);

  /** Refuses anything but the owner's own session. */
  async function requireOwner(session: ActiveSession): Promise<void> {
    if ((await deps.sessions.role(session)) !== "owner") {
      throw new ApiError(403, "forbidden");
    }
  }

  /**
   * ADR 0018: a change to the family's ways in (a new PIN, a new family code, a provider added
   * to the owner's login) needs the owner now, not only a phone that was left signed in. Within
   * 10 minutes of signing in, the sign-in is that proof. After that, the owner types their
   * password (a wrong one counts toward the lockout, like any sign-in); an owner with no password
   * signs in again.
   */
  async function confirmOwner(
    account: AccountScope,
    session: ActiveSession,
    body: { password?: string | undefined },
  ): Promise<{ loginId: string }> {
    await requireOwner(session);
    const owner = await account.owner.get();
    if (owner === null) throw new ApiError(403, "forbidden");
    if (body.password !== undefined) {
      if (!owner.hasPassword) throw new ApiError(400, "bad_request");
      const check = await deps.checkPassword({ loginId: owner.loginId }, body.password);
      if (check.outcome === "failed") throw new ApiError(401, "sign_in_failed");
      if (check.outcome === "locked") throw new ApiError(429, "account_locked");
      return owner;
    }
    const age = deps.clock.now().getTime() - session.createdAt.getTime();
    if (age <= RECENT_SIGN_IN_MS) return owner;
    throw new ApiError(403, owner.hasPassword ? "password_needed" : "sign_in_again");
  }

  /** A fresh family code for this account, stored as its lookup and encrypted. */
  async function newCode(account: AccountScope): Promise<string> {
    for (let i = 0; i < CREATE_TRIES; i += 1) {
      const code = generateFamilyCode();
      const replaced = await account.family.replaceCode(
        codeLookup(deps.secret, code),
        encryptCode(deps.keys, account.accountId, code),
      );
      if (replaced) return code;
    }
    throw new Error("Could not make a unique family code.");
  }

  /** Makes a new family owned by a new login (email and password, or a provider). */
  async function createOwnerFamily(owner: {
    emailLookup: string | null;
    passwordHash: string | null;
    identity?: { provider: SignInProvider; subjectLookup: string };
  }) {
    for (let i = 0; i < CREATE_TRIES; i += 1) {
      const code = generateFamilyCode();
      const id = randomUUID();
      const result = await store.createOwnerFamily({
        accountId: id,
        codeLookup: codeLookup(deps.secret, code),
        codeEncrypted: encryptCode(deps.keys, id, code),
        ...owner,
      });
      if (result.outcome === "created") {
        await forAccount(deps.db, result.accountId).audit.record("sign_up");
        return { ...result, familyCode: formatFamilyCode(code) };
      }
      if (result.outcome === "taken") return result;
    }
    throw new Error("Could not make a unique family code.");
  }

  // -------------------------------------------------------------------------------------------
  // Which ways in this server offers

  defineRoute(app, {
    method: "GET",
    url: "/api/auth/options",
    response: authOptionsResponseSchema,
    handler: () => ({
      emailPassword: true as const,
      providers: deps.oidc.providers,
      passwordReset: deps.mailer.enabled,
    }),
  });

  // -------------------------------------------------------------------------------------------
  // Email and password

  defineRoute(app, {
    method: "POST",
    url: "/api/auth/owner/sign-up",
    body: ownerSignUpBodySchema,
    response: ownerSignUpResponseSchema,
    status: 201,
    rateLimit: deps.rateLimits.signUp,
    handler: async ({ body, request, reply }) => {
      if (isWeakPassword(body.password, body.email)) {
        throw new ApiError(400, "weak_password");
      }
      const lookup = emailLookup(deps.keys, body.email);
      // Sign-up says when an email is taken (ADR 0014: accepted while there is no mail to send
      // a "you already have a sign-in" note instead). Checked first, to skip the hash.
      if (await store.emailTaken(lookup)) {
        throw new ApiError(409, "email_taken");
      }
      const result = await createOwnerFamily({
        emailLookup: lookup,
        passwordHash: await deps.hasher.hash(body.password),
      });
      if (result.outcome === "taken") {
        throw new ApiError(409, "email_taken");
      }
      await startSession(deps, request, reply, result.accountId, result.loginId);
      return { familyCode: result.familyCode };
    },
  });

  defineRoute(app, {
    method: "POST",
    url: "/api/auth/owner/sign-in",
    body: ownerSignInBodySchema,
    response: signInFinishResponseSchema,
    rateLimit: deps.rateLimits.signIn,
    handler: async ({ body, request, reply }) => {
      const check = await deps.checkPassword(
        { emailLookup: emailLookup(deps.keys, body.email) },
        body.password,
      );
      if (check.outcome === "failed") throw new ApiError(401, "sign_in_failed");
      if (check.outcome === "locked") throw new ApiError(429, "account_locked");
      await startSession(deps, request, reply, check.accountId, check.loginId);
      await deps.sessions.recordSignIn(check.accountId);
      return { signedIn: true as const };
    },
  });

  // A family with no owner gets one: from a family-code phone in that family, with the family
  // PIN typed again (the same check, count and lockout as deleting the family). That phone gets a
  // new owner session; the other phones become helpers.
  defineAccountRoute(app, guard, {
    method: "POST",
    url: "/api/auth/owner/add",
    body: ownerAddBodySchema,
    response: ownerAddResponseSchema,
    rateLimit: deps.rateLimits.signUp,
    handler: async ({ body, account, session, request, reply }) => {
      if ((await deps.sessions.role(session)) !== "family") {
        throw new ApiError(403, "forbidden");
      }
      // The PIN first, before anything is written: the owner can delete the family, make a new
      // code and change the PIN, so becoming one needs at least what deleting needed before.
      const check = await deps.checkPin({ accountId: account.accountId }, body.pin);
      if (check.outcome === "locked") throw new ApiError(429, "account_locked");
      if (check.outcome === "failed") throw new ApiError(401, "sign_in_failed");
      if (isWeakPassword(body.password, body.email)) {
        throw new ApiError(400, "weak_password");
      }
      const passwordHash = await deps.hasher.hash(body.password);
      // One transaction: the login, handing this phone's caregiver to the owner (ADR 0015) and the
      // audit row all happen, or none do. A failure part way can then never leave an owner whose
      // phone is still a code session, or a duplicate caregiver row for the owner.
      const loginId = await deps.db.transaction(async (tx) => {
        const scope = forAccount(tx, account.accountId);
        const added = await scope.owner.add({
          emailLookup: emailLookup(deps.keys, body.email),
          passwordHash,
        });
        if (added.result === "email_taken") throw new ApiError(409, "email_taken");
        if (added.result === "already_owned" || added.loginId === undefined) {
          throw new ApiError(403, "forbidden");
        }
        // Read from the code session before startSession ends it.
        await scope.sessions.handCaregiverToOwner(session.idHash, added.loginId);
        await scope.audit.record("owner_added");
        return added.loginId;
      });
      // Last, once the change is saved: a new token for the new rights, as at every sign-in. The
      // code session's token ends and an owner session starts in its place (threat model #4).
      await startSession(deps, request, reply, account.accountId, loginId);
      return { ownerAdded: true as const };
    },
  });

  defineRoute(app, {
    method: "POST",
    url: "/api/auth/password/forgot",
    body: passwordForgotBodySchema,
    response: passwordForgotResponseSchema,
    rateLimit: deps.rateLimits.signIn,
    handler: async ({ body }) => {
      if (!deps.mailer.enabled) {
        throw new ApiError(404, "not_available");
      }
      const login = await store.findPasswordLogin(emailLookup(deps.keys, body.email));
      if (login !== null) {
        const token = randomBytes(32).toString("base64url");
        const now = deps.clock.now();
        // In the address's #fragment, so the token never reaches a server log or a Referer.
        const link = `${deps.appOrigin}/reset-password#token=${token}`;
        // Neither the reset row nor the email is awaited: the answer must come as fast whether
        // or not the email has a login (threat model 7b), so the request does the same work, one
        // lookup, either way. The email goes only once its link is stored.
        store
          .createReset(
            login.loginId,
            sha256Hex(token),
            now,
            new Date(now.getTime() + RESET_LINK_LIFETIME_MS),
          )
          .then(() =>
            deps.mailer.send({
              to: body.email,
              subject: "Reset your TeleTummy password",
              text:
                "Someone asked to reset the password for the TeleTummy sign-in that uses this " +
                `email.\n\nTo choose a new password, open this link:\n${link}\n\n` +
                "It works once, for 30 minutes. If you did not ask for this, you can ignore " +
                "this email: your password stays the same.\n",
            }),
          )
          .catch(() => {
            // Never the message, the address or the link: only that it failed.
            deps.log?.("a password reset link could not be stored or sent");
          });
      }
      // The same answer either way, so this route does not tell anyone which emails have a login.
      return { sent: true as const };
    },
  });

  defineRoute(app, {
    method: "POST",
    url: "/api/auth/password/reset",
    body: passwordResetBodySchema,
    response: passwordResetResponseSchema,
    rateLimit: deps.rateLimits.signIn,
    handler: async ({ body }) => {
      if (isWeakPassword(body.password)) {
        throw new ApiError(400, "weak_password");
      }
      // The link is checked before the new password is hashed, so a made-up or dead link costs
      // one indexed lookup, not a full Argon2id hash (audit L1). useReset() checks it again under
      // the login's lock, which is what makes the link work only once.
      const tokenHash = sha256Hex(body.token);
      if (!(await store.isResetUsable(tokenHash, deps.clock.now()))) {
        throw new ApiError(400, "invalid_link");
      }
      const passwordHash = await deps.hasher.hash(body.password);
      const used = await store.useReset(tokenHash, passwordHash, deps.clock.now());
      if (used === null) {
        throw new ApiError(400, "invalid_link");
      }
      await forAccount(deps.db, used.accountId).audit.record("password_reset");
      return { reset: true as const };
    },
  });

  defineAccountRoute(app, guard, {
    method: "POST",
    url: "/api/me/password",
    body: passwordChangeBodySchema,
    response: passwordChangeResponseSchema,
    rateLimit: deps.rateLimits.signIn,
    handler: async ({ body, account, session }) => {
      await requireOwner(session);
      const owner = await account.owner.get();
      if (!owner?.hasPassword) {
        throw new ApiError(403, "forbidden");
      }
      const check = await deps.checkPassword({ loginId: owner.loginId }, body.currentPassword);
      if (check.outcome === "failed") throw new ApiError(401, "sign_in_failed");
      if (check.outcome === "locked") throw new ApiError(429, "account_locked");
      if (isWeakPassword(body.newPassword)) {
        throw new ApiError(400, "weak_password");
      }
      await account.owner.setPassword(owner.loginId, await deps.hasher.hash(body.newPassword));
      // Every other phone signed in as the owner signs in again; this one stays.
      await account.sessions.deleteForLogin(owner.loginId, session.idHash);
      await account.audit.record("password_changed");
      return { changed: true as const };
    },
  });

  // -------------------------------------------------------------------------------------------
  // Sharing: the family code and PIN (owner only)

  defineAccountRoute(app, guard, {
    method: "GET",
    url: "/api/family/code",
    response: familyCodeResponseSchema,
    handler: async ({ account, session }) => {
      await requireOwner(session);
      const state = await account.family.state();
      const code =
        state?.codeEncrypted == null
          ? null
          : decryptCode(deps.keys, account.accountId, state.codeEncrypted);
      return { familyCode: code === null ? null : formatFamilyCode(code) };
    },
  });

  defineAccountRoute(app, guard, {
    method: "POST",
    url: "/api/family/pin",
    body: familyPinBodySchema,
    response: familyPinResponseSchema,
    rateLimit: deps.rateLimits.signIn,
    handler: async ({ body, account, session }) => {
      await confirmOwner(account, session, body);
      if (isCommonPin(body.pin)) {
        throw new ApiError(400, "weak_pin");
      }
      await account.family.setPin(await deps.hasher.hash(body.pin));
      // Helpers who knew the old PIN sign in again with the new one.
      await account.sessions.deleteCodeSessions();
      await account.audit.record("pin_set");
      return { pinSet: true as const };
    },
  });

  defineAccountRoute(app, guard, {
    method: "POST",
    url: "/api/family/code/rotate",
    body: familyCodeRotateBodySchema,
    response: familyCodeRotateResponseSchema,
    rateLimit: deps.rateLimits.signIn,
    handler: async ({ body, account, session }) => {
      await confirmOwner(account, session, body);
      const code = await newCode(account);
      await account.sessions.deleteCodeSessions();
      await account.audit.record("code_rotated");
      return { familyCode: formatFamilyCode(code) };
    },
  });

  // -------------------------------------------------------------------------------------------
  // "Sign in with" a provider (each off until configured)

  defineRoute(app, {
    method: "GET",
    url: "/api/auth/providers/:provider/start",
    params: providerParamsSchema,
    querystring: providerStartQuerySchema,
    response: redirectResponse(),
    redirect: true,
    rateLimit: deps.rateLimits.signIn,
    handler: async ({ params, query, request, reply }) => {
      const { provider } = params;
      const mode = query.mode;
      if (!deps.oidc.providers.includes(provider)) {
        return { location: resultPage(mode, "not-allowed") };
      }
      if (mode === "link") {
        // Linking adds a way in to the owner's login, so it starts with the owner confirming it
        // is them (POST .../link below, ADR 0018), never from a plain address.
        return { location: resultPage(mode, "not-allowed") };
      }
      let boundTo: string | undefined;
      if (mode === "again") {
        // Signing in again keeps this phone's copy of the log, so it is only for the owner of the
        // family on this phone, and the callback lets only the same login come back.
        const session = await deps.sessions.resolve(sessionCookie(request));
        if (!session?.loginId) return { location: resultPage(mode, "not-allowed") };
        boundTo = session.idHash;
      }
      try {
        const started = await deps.oidc.start(provider, mode, boundTo);
        void reply.setCookie(OIDC_COOKIE, started.cookie, {
          ...OIDC_COOKIE_ATTRIBUTES,
          maxAge: OIDC_COOKIE_MAX_AGE_MS / 1000,
        });
        return { location: started.url };
      } catch {
        deps.log?.(`${provider} could not be reached to start a sign-in`);
        return { location: resultPage(mode, "failed") };
      }
    },
  });

  defineAccountRoute(app, guard, {
    method: "POST",
    url: "/api/auth/providers/:provider/link",
    params: providerParamsSchema,
    body: providerLinkBodySchema,
    response: providerLinkResponseSchema,
    rateLimit: deps.rateLimits.signIn,
    handler: async ({ params, body, account, session, reply }) => {
      const { provider } = params;
      if (!deps.oidc.providers.includes(provider)) throw new ApiError(404, "not_available");
      await confirmOwner(account, session, body);
      let started: { url: string; cookie: string };
      try {
        // Bound to this session, so the round trip cannot be finished with another one.
        started = await deps.oidc.start(provider, "link", session.idHash);
      } catch {
        deps.log?.(`${provider} could not be reached to start linking`);
        throw new ApiError(503, "not_available");
      }
      void reply.setCookie(OIDC_COOKIE, started.cookie, {
        ...OIDC_COOKIE_ATTRIBUTES,
        maxAge: OIDC_COOKIE_MAX_AGE_MS / 1000,
      });
      return { location: started.url };
    },
  });

  defineRoute(app, {
    method: "GET",
    url: "/api/auth/providers/:provider/callback",
    params: providerParamsSchema,
    querystring: callbackQuerySchema,
    response: redirectResponse(),
    redirect: true,
    rateLimit: deps.rateLimits.signIn,
    handler: async ({ params, query, request, reply }) => {
      const { provider } = params;
      const cookie = new Map(Object.entries(request.cookies)).get(OIDC_COOKIE);
      // One round trip, one use: the cookie goes whatever happens next.
      void reply.clearCookie(OIDC_COOKIE, { ...OIDC_COOKIE_ATTRIBUTES });
      if (!deps.oidc.providers.includes(provider)) {
        return { location: resultPage(null, "not-allowed") };
      }
      const finished = await deps.oidc.finish(provider, cookie, query);
      if (!finished.ok) {
        return { location: resultPage(finished.mode, "failed") };
      }
      const lookup = subjectLookup(deps.keys, provider, finished.issuer, finished.subject);

      if (finished.mode === "link") {
        const session = await deps.sessions.resolve(sessionCookie(request));
        // Only the session that confirmed it is the owner may finish linking (ADR 0018). Without
        // this, someone could start linking from their own fresh family, then finish the round
        // trip with a stolen owner cookie and add their own provider to that owner's sign-in.
        if (!session?.loginId || finished.boundTo === null || finished.boundTo !== session.idHash) {
          return { location: resultPage("link", "not-allowed") };
        }
        const account = forAccount(deps.db, session.accountId);
        const linked = await account.owner.linkIdentity(session.loginId, provider, lookup);
        if (linked !== "linked") {
          return { location: resultPage("link", "already-linked") };
        }
        await account.audit.record("identity_linked");
        return { location: resultPage("link", "linked") };
      }

      if (finished.mode === "again") {
        const session = await deps.sessions.resolve(sessionCookie(request));
        if (!session?.loginId || finished.boundTo === null || finished.boundTo !== session.idHash) {
          return { location: resultPage("again", "not-allowed") };
        }
        const same = await store.findIdentity(lookup);
        if (same?.loginId !== session.loginId) {
          // Another account, or one with no family yet: nothing changes, and no family is made.
          // The phone keeps its sign-in and its copy of the log, which stays with its own family.
          return { location: resultPage("again", "other-account") };
        }
        await startSession(deps, request, reply, same.accountId, same.loginId);
        await deps.sessions.recordSignIn(same.accountId);
        return { location: resultPage("again", "signed-in-again") };
      }

      const known = await store.findIdentity(lookup);
      if (known !== null) {
        await startSession(deps, request, reply, known.accountId, known.loginId);
        await deps.sessions.recordSignIn(known.accountId);
        return { location: resultPage("sign-in", "signed-in") };
      }
      const created = await createOwnerFamily({
        emailLookup: null,
        passwordHash: null,
        identity: { provider, subjectLookup: lookup },
      });
      if (created.outcome === "taken") {
        // Linked by a parallel round trip a moment ago: sign in with that one instead.
        return { location: resultPage("sign-in", "failed") };
      }
      await startSession(deps, request, reply, created.accountId, created.loginId);
      return { location: resultPage("sign-in", "new-family") };
    },
  });
}
