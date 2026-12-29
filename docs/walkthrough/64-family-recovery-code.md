# A one-time recovery code for families with no owner

A family that starts "without an email" signs in with a 12-character family code and a 6-digit PIN. Until now, losing either one meant losing the family's log for good. This chapter adds a recovery code: shown once at sign-up, used once to set a new PIN and see the family code again, then replaced by a new one. ADR 0025 has the decision; this chapter is how it was built.

**Where this stands.** A draft pull request. It adds one stored field, `accounts.recovery_lookup`, so the data map changes and the merge waits for Devin's OK on that field. Checked with every unit test (shared, API against a real PostgreSQL database, web), types, lint, formatting, the size budget and the demo build. An independent security review ran on the diff. Not tried on a real server or a real phone.

## 1. What was built

| Part | Change | Where |
|---|---|---|
| Code rules | 24 characters from the family code alphabet, six groups of four, read the same way as a family code | `packages/shared/src/recovery-code.ts` |
| Request shapes | `recoverBodySchema`, `recoverResponseSchema`, `newRecoveryCodeBodySchema`, `newRecoveryCodeResponseSchema`; `recoveryCode` in the sign-up answer and in `/api/me` | `packages/shared/src/auth.ts`, `owner.ts` |
| Stored field | `accounts.recovery_lookup`: a keyed hash, unique, only 64 hex characters allowed; two audit types | `apps/api/src/db/schema.ts`, `apps/api/drizzle/0004_recovery_code.sql`, `docs/data-map.md` |
| Key | Its own HMAC key from the server secret | `apps/api/src/auth/keys.ts` |
| Making codes | `generateRecoveryCode()`, `readRecoveryCode()` | `apps/api/src/auth/recovery-code.ts` |
| Sign-up | Makes a code with the family and answers it once | `apps/api/src/auth/family-code-pin.ts` |
| Use once | One `UPDATE` matches the code and swaps in the next | `apps/api/src/auth/credential-store.ts` (`useRecoveryCode`) |
| Routes | `POST /api/auth/recover`, `POST /api/auth/recovery-code` | `apps/api/src/auth/routes.ts` |
| Owner added | Clears the code | `apps/api/src/db/account-scope.ts` (`owner.add`) |
| Screens | "Your recovery code" after the family code; "Get back into your family"; "You are back in"; Account > "Make a new recovery code" | `apps/web/src/pages/account/RecoveryCode.tsx`, `Recover.tsx`, `NewRecoveryCode.tsx`, `CreateAccount.tsx`, `SignIn.tsx`, `Account.tsx`, `App.tsx` |
| Words | All new words in the string catalog | `apps/web/src/strings/en.ts` |
| Demo | The pretend server does the same | `apps/web/src/demo/demo-server.ts` |
| Tests | Shared rules, API routes (once only, two phones at once, owner families, lockout, old families), screens with axe, demo | `packages/shared/test/recovery-code.test.ts`, `apps/api/test/auth/recovery.test.ts`, `apps/web/src/pages/account/recovery.test.tsx`, `apps/web/src/demo/demo-server.test.ts` |

## 2. Why this way

### How long, and how it is stored

Two rules from NIST SP 800-63B-4 decide the shape. A one-time code (NIST calls it a "look-up secret") must be stored hashed. If it has fewer than 112 bits of randomness, it must also be salted and hashed with a slow password hash, and failed tries must be limited.

A salted hash cannot be looked up: to check a code you need to know which family's salt to use, and the family is exactly what was lost. So the code is made long enough to skip the salt: 24 characters from a 31-character alphabet is 24 × log2(31), about 119 bits. Then a plain approved hash is allowed, and the same code always gives the same hash, so the database can find the family by it. We use HMAC-SHA-256 with a key, the same way the family code is stored, so a stolen database alone does not let anyone test guesses either.

### Used once, even with two phones

The check and the swap are one SQL statement:

```sql
UPDATE accounts
   SET recovery_lookup = <next>, pin_hash = <new>, failed_attempts = 0, locked_until = NULL
 WHERE recovery_lookup = <typed>
   AND NOT EXISTS (SELECT 1 FROM logins WHERE logins.account_id = accounts.id)
RETURNING id, code_encrypted;
```

PostgreSQL locks the row while it updates it. If two requests send the same code at once, the second one waits, then finds that `recovery_lookup` no longer matches, and updates nothing. A test sends two at once and expects one 200 and one 401.

### What happens after

It is treated like a password reset (ADR 0014): every phone of the family is signed out, then this phone signs in. A lost or taken phone loses its way in, and each phone shows that something changed. The family code comes back from `code_encrypted`. Families made before that field existed get a new family code instead.

### All or nothing

The first version swapped the code in one statement and then did the rest (a new family code for old families, signing out every phone, the audit row) as separate steps. The independent review found the root problem: if any later step failed, the old code was already spent and the family never saw the new one. A family that had also lost its family code would be locked out for good. The fix is one transaction around all of it, the same way `owner/add` and the password reset already work, with the new session started after the commit. The screen was changed the same way: it now shows the codes the moment the server answers, and clears the phone's copy of the log afterwards, so a slow or failing clean-up can never hide them.

### Guessing

Three things keep the answer from telling anything: the new PIN is hashed with Argon2id before the lookup, every time, so a wrong code takes as long as a right one; a code that matches nothing, a used code and a family with an owner all answer 401 `sign_in_failed`; and the route has the sign-in rate limit.

### Two screens at sign-up, not one

The family code is for sharing with helpers. The recovery code is private. On one screen, a screenshot sent to a grandparent would carry both. Two screens cost one tap.

## 3. The steps, in order, old -> new

1. `packages/shared/src/recovery-code.ts` (new). The length and the reading rule:

   ```ts
   export const RECOVERY_CODE_LENGTH = 24;
   export function normalizeRecoveryCode(input: string): string {
     return normalizeFamilyCode(input);
   }
   ```

2. `packages/shared/src/auth.ts`, the sign-up answer. Old:

   ```ts
   export const signUpFinishResponseSchema = z.strictObject({ familyCode: z.string() });
   ```

   New:

   ```ts
   export const signUpFinishResponseSchema = z.strictObject({
     familyCode: z.string(),
     recoveryCode: z.string().optional(),
   });
   ```

3. `apps/api/src/db/schema.ts`, the accounts table. New column and checks:

   ```ts
   recoveryLookup: text("recovery_lookup"),
   uniqueIndex("accounts_recovery_lookup_key").on(t.recoveryLookup),
   check("accounts_recovery_lookup_is_hex_sha256", sql`${t.recoveryLookup} ~ ${HEX_SHA256}`),
   ```

   Then `pnpm --filter @tummy/api db:generate --name recovery_code` wrote `drizzle/0004_recovery_code.sql`.

4. `docs/data-map.md`: the new row and the two audit types. Without this, `test/db/data-map.test.ts` fails, which is the point: the map is the list of what may be stored.

5. `apps/api/src/auth/keys.ts`. Old, four derived keys. New, a fifth:

   ```ts
   recovery: derive(secret, "tummy-time/recovery-code-lookup/v1"),
   ```

6. `apps/api/src/auth/family-code-pin.ts`, sign-up. Old: `createAccount(lookup, pinHash, { id, codeEncrypted })`. New: the same plus `recoveryLookup: recoveryLookup(deps.keys, recovery.normalized)`, and the answer carries `recoveryCode: recovery.shown`.

7. `apps/api/src/auth/credential-store.ts`: new `useRecoveryCode()`, the one-statement swap above.

8. `apps/api/src/auth/routes.ts`: new `POST /api/auth/recover` (hash the PIN, look up, swap, sign every phone out, sign this one in, answer the codes) and `POST /api/auth/recovery-code` (role `family` only, PIN checked with the lockout, new code).

8a. After the review, `routes.ts` again. Old: `useRecoveryCode()`, then the other steps one by one. New:

   ```ts
   const outcome = await deps.db.transaction(async (tx) => {
     const used = await credentialStore(tx).useRecoveryCode(...);
     if (used === null) return null;
     const familyCode = await familyCodeAfterRecovery(deps, forAccount(tx, used.accountId), used);
     await scope.sessions.deleteAll();
     await scope.audit.record("recovery_used");
     return { accountId: used.accountId, familyCode };
   });
   ```

   And a miss is now audited as `recovery_failed`, and `recoveryCode` joined the log redaction list in `src/logging.ts`.

9. `apps/api/src/db/account-scope.ts`, `owner.add()`. Old: insert the login. New: insert the login, then `recovery_lookup = NULL` for the family, in the same transaction the route already opens.

10. `apps/api/test/auth/recovery.test.ts` (new), and `recoveryCode` added to the `/api/me` answers the older tests compare.

11. `apps/web/src/pages/account/CreateAccount.tsx`. Old: after sign-up, `YourFamilyCode`, then the log. New: `YourFamilyCode`, then `YourRecoveryCode`, then the log. The code lives only in the screen's memory.

12. `apps/web/src/pages/account/Recover.tsx` (new, at `/sign-in/recover`), linked from `SignIn.tsx` ("Lost your family code or PIN?"). `NewRecoveryCode.tsx` (new, at `/account/recovery-code`), linked from a card on `Account.tsx` for families with no owner. Both load only when opened, so the first-load file stays inside its size budget.

13. `apps/web/src/demo/demo-server.ts`: the same two routes and the sign-up answer, for the public demo.

## 4. Build it yourself, and run it

The API tests need PostgreSQL (see `docs/runbook.md`). In the repo folder:

```
pnpm install --frozen-lockfile
pnpm build:shared
pnpm --filter @tummy/api exec vitest run test/auth/recovery.test.ts
pnpm --filter @tummy/web exec vitest run src/pages/account/recovery.test.tsx
pnpm test
pnpm typecheck
pnpm lint
```

To try it in the demo: `pnpm build:demo`, open it, choose "Start without an email", save the recovery code, sign out, then "Sign in with a family code" > "Use your recovery code".

## 5. Left for a decision

- **The new stored field.** `accounts.recovery_lookup` needs Devin's OK before merge (the data-map rule).
- **Other phones signed out after recovery.** Chosen to match the password reset. If helpers being signed out is too disruptive, it can change.
- **A lost answer.** If the connection drops after the server saved a recovery, the old code is spent and the new one unseen. A short replay window would fix it but needs another stored field.
- **Telling the family a new code was made.** Anyone with the code and PIN can make one. Showing who and when needs another stored field.
- **Sign-in limit per route.** The two new routes get their own 10-a-minute count per address, like every other route with the sign-in limit. Chapter 62 already left "one shared count per address" for a decision; these two routes would join that list.

## Credits

No new libraries or assets. Rules followed: NIST SP 800-63B-4 (look-up secrets), OWASP Multifactor Authentication Cheat Sheet (recovery codes).
