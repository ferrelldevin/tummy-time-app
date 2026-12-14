# The owner sign-in screens

This chapter covers the web half of ADR 0014: the screens for a family's owner (email and password, or "sign in with"), the screen where the owner shares the family code with helpers, and the Account screen that changes with the role. The API half is chapter 15, and this branch is built on top of it; read ADR 0014 first, then chapter 4 (the family code sign-in this builds on). Section 5 tells you how to run it.

**Where this stands.** Built in a branch for Devin's review, against the shared contract in `packages/shared/src/owner.ts`. The screens were first written while the server was still being built; the branch now also holds the server code (chapter 15), merged in, so both halves meet here. Checked by unit tests with axe on every new screen and role, and by unit tests of the demo's pretend server. The browser tests run in CI on every push. Not yet checked on a real phone or with a screen reader by a person.

## 1. What was built

| Screen | Address | Who sees it | What it does |
|---|---|---|---|
| Welcome | `/welcome` | Signed out | Create a family, Sign in, a "Sign in with" button per configured provider, then "Got a family code?", then a quiet "Start without an email" |
| Create a family | `/create-family` | Anyone | Email and a new password make a family owned by this person |
| Your family is ready | (same address) | Right after | "Share with a caregiver" or "Go to the log" |
| Sign in | `/sign-in` | Anyone | Email and password, "Forgot your password?", providers, and the family code one tap away |
| Sign in with a family code | `/sign-in/family-code` | Helpers, and families with no email | The chapter 4 screen, moved |
| Start without an email | `/create-account` | Anyone | The chapter 4 code-only sign-up, renamed |
| Forgot your password? | `/forgot-password` | Anyone | Says reset mail is not ready yet (no mail service), or sends the link |
| Choose a new password | `/reset-password#token=…` | From the emailed link | Sets a new password with the link's token |
| Share with a caregiver | `/account/share` | Owner | The family code, set or change the PIN, phones using the code, make a new code |
| Change your password | `/account/password` | Owner with an email sign-in | Current password, new password |
| Add your own sign-in | `/account/add-sign-in` | Family with no owner | Email, a new password and the family PIN make this person the owner |
| Your account | `/account` | Signed in | Changes by role (below) |

The three roles, as the server reports them in `GET /api/me`:

| Role | Who | Account screen shows |
|---|---|---|
| `owner` | Signed in with email and password or a provider | How you sign in, Link buttons for providers not linked yet, Change your password, Share with a caregiver, delete with the password |
| `helper` | Signed in with the code of a family that has an owner | Who manages the family, sign out. No delete, no sharing |
| `family` | Signed in with the code of a family with no owner yet | The old screen (delete with the PIN) plus "Add your own sign-in" (also with the PIN) |

Supporting pieces:

| Piece | Where |
|---|---|
| The role and sharing state, kept in memory | `apps/web/src/session.tsx` |
| Show/hide password field | `apps/web/src/components/PasswordField.tsx` |
| Email and password checks, error words | `apps/web/src/pages/account/forms.tsx` |
| Auth options, provider buttons, `?signin=` results | `apps/web/src/pages/account/owner-shared.tsx` |
| Every new sentence | `apps/web/src/strings/en.ts` (`account.*`) |
| The demo's pretend server | `apps/web/src/demo/demo-server.ts` |

## 2. Why this way

- **Build against the contract, not the server.** The request and answer shapes live in `packages/shared`. Both halves import the same Zod schemas, so if the server and the screens disagree, the type checker or a schema check says so. That is what let two people build the two halves at once.
- **The owner's way in comes first, the family code stays.** Devin chose email and password or "sign in with", and the client asked to keep the family code. So Welcome leads with the owner path, and the family code is the clear second path for grandparents and sitters, who never have to manage a sign-in. A family that wants no email at all can still start with just a code.
- **The role decides what to show; the server decides what is allowed.** The phone never sends its role. The Account screen hides the delete button from a helper so they are not offered something that will fail, but the server refuses a helper's delete either way. Hiding a button is not security.
- **Passwords: long, not complicated.** The rule is 15 to 128 characters with no "one number, one symbol" rules (NIST SP 800-63B-4). The screen counts characters the same way the API does, with `passwordLength` from the shared package, so an accented letter counts once. The hint suggests a short phrase. Paste is allowed and there is no length cap on the input, so password managers work and a long password is never cut short without a word.
- **The password is typed twice.** Many sign-up forms drop the second box when there is a "show" button. We kept it because there is no reset mail yet: a typo when making the family would lock the owner out, and only the team could help.
- **The right `autocomplete` values.** `email` and `new-password` when making a sign-in, `username` and `current-password` when signing in. This is how a password manager knows to offer a new strong password, or which saved one to fill.
- **"Sign in with" is a link, not a fetch.** The provider round trip leaves our site and comes back. A plain link does a full page load; the server's redirect does the rest. The answer comes back as `?signin=<result>`, which the screen shows once and takes out of the address. Linking a provider from Account was a link too at first; after the Block 11 security review it became a button that sends a request, so the server can ask for the password first (ADR 0018, chapter 24). Signing in with a provider is still a plain link.
- **The reset token leaves the address at once.** The API puts the token after `#`, which the browser never sends to a server or in a Referer header. The screen reads it into memory and replaces the address, so Back, history and a screenshot do not show it either. A token after `?` is treated as a bad link.
- **Add your own sign-in asks for the family PIN.** The new owner can delete the family, make a new code and change the PIN. Deleting already needed the PIN typed again, so becoming the owner needs it too; otherwise anyone holding a phone left signed in could take the family over. The PIN field is the same `PinField` as on the delete form, with `current-password` so a password manager can fill it. A wrong PIN, or too many wrong tries, goes on that field in the same words as the other PIN screens. The demo's pretend server asks for the PIN in the same way.
- **A 401 during sync is checked before anything is deleted.** Add your own sign-in ends the family-code token and sets a new owner cookie. A log sync request already on its way with the old cookie gets 401. Before, that 401 signed the phone out and deleted the log copy, unsent changes included. Now the session layer (`confirmSyncUnauthorized` in `session.tsx`) asks `GET /api/me` first: a 200 means the cookie was only replaced, so nothing is deleted and sync starts again with a new engine (`local-data.ts` forgets the stopped one, and `useLogSync` follows the new one); a 401 signs out and deletes, as before; no answer (no network, nothing within 20 s, or an error) keeps everything and asks again on a timer that waits longer each time (about 8 s, 16 s, 32 s, up to 5 minutes, the same waits as the sync engine, from `log/retry.ts`), and at once when the phone is back online or in front. The timer stops when an answer comes, on sign-out and when the app closes. Without it, a phone left open and online could keep a really ended session's data until someone switched apps. One more guard: if the server keeps saying 401 to sync but 200 to `/api/me`, each new engine after the first waits longer before it starts, so the phone can never ask in a tight loop. The tests are in `pages/log/log.test.tsx`, next to "when the server answers 401 to sync"; the timer tests use Vitest's fake timers for `setTimeout` only, so the in-memory IndexedDB (which runs on `setImmediate`) still works.
- **"Not known yet" is not "the wrong role".** Opened with no signal, the app can still show account screens from the phone's copy of the log, but the role comes only from the server. Until it answers, Share, Change password and Add your own sign-in show their "you need a connection" sentence (`roleKnown` and `RoleNotKnownYet` in `ShareWithCaregiver.tsx`). Without this, the real owner was told "Only the person who manages this family can share it". When the phone is back online the app asks again and the screen appears.
- **Make a new code asks first.** It signs out every phone that used the old code, so the screen says that before doing it. Once the sign-in is more than 10 minutes old, it also asks for the owner's password (ADR 0018). That is also the only way to remove one helper: helpers have no names, so they are signed out together and the owner shares the new code with the people who should stay.
- **The demo has no fake Google.** The pretend server offers no providers and no reset mail, exactly like a real server where nothing is configured. A demo that showed a working "Sign in with Google" would promise something the lab has not set up.

## 3. Each step, in order

1. **Read the contract.** `owner.ts` lists every route, body and answer, and the new error codes in `api-error.ts`. Each error code gets plain words in the string catalog.
2. **Keep the role in the session.** `session.tsx` already asked `/api/me`; it now keeps `role`, `codePhones`, `pinSet` and `ownerSignIn` in memory too, and forgets them on every sign-out.
3. **Teach the test stub the new answers.** `test/api-stub.ts` answers `/api/auth/options`, takes any `/api/me` field, and treats the owner sign-in like the code sign-in.
4. **Shared form pieces.** `PasswordField` (like `PinField`), and `emailProblem`, `newPasswordProblem`, `currentPasswordProblem` in `forms.tsx`.
5. **Screens, one at a time,** each with its tests: Welcome, Create a family, Sign in, Forgot, Reset, Share, Change password, Add your own sign-in (email, password and the family PIN), then Account by role. Every form follows chapter 4's pattern: words for each problem, a summary at the top, focus on the first problem or on the summary when the server answered.
6. **Move the family code sign-in** to `/sign-in/family-code`, because `/sign-in` is where a provider round trip comes back to. Update the two old tests whose behavior really changed.
7. **Load the rare screens on demand.** Forgot, Reset, Share, Change password and Add your own sign-in are their own files, so first load stays well under the 150 KB budget.
8. **The pretend server.** Every new route in `demo-server.ts`, in the same `localStorage` blob, then a test that drives the real screens against it: make a family, set a PIN, sign in as a helper.
9. **Browser tests and docs.** The e2e specs follow the new addresses and labels; `docs/demo.md` and this chapter.

## 4. Build it yourself

To add a third provider later (say Apple, once the lab has a membership), the screens need almost nothing:

1. The API adds `"apple"` to `signInProviders` in `packages/shared/src/owner.ts`.
2. Add `apple: "Apple"` to `account.providers` in `strings/en.ts`. The type checker tells you if you forget, because `providerName` reads that list by the provider's name.
3. Nothing else: Welcome, Sign in and Account already show a button for each provider `/api/auth/options` lists.

To see how a screen reacts to a role, open `pages/account/owner.test.tsx` and find "helper: who manages the family". It sets `me: helperMe` on the stub and checks what the Account screen shows and hides. Change `helperMe` to `ownerMe` and watch which checks fail.

## 5. Open it and follow along

Runs in: a terminal, in the repo folder

```bash
pnpm install
pnpm build:demo
DEMO=1 pnpm --filter @tummy/web exec vite preview --port 4175
```

Open `http://127.0.0.1:4175` and tap Log.

1. **Owner.** Create a family with a made-up email such as `sam@example.test` and a phrase of at least 15 characters. Tap "Share with a caregiver": the code is there, with a note that it does not work until there is a PIN. Set one.
2. **Helper.** Go to Account, sign out, then "Sign in with a family code" with that code and PIN. Account now says someone else manages the family, with no delete button.
3. **Family with no owner.** Reset the demo on About and sign in with the sample family code. Account offers "Add your own sign-in". It asks for the sample PIN again (in `docs/demo.md`); try a wrong one first to see the message.

The tests:

```bash
pnpm --filter @tummy/web exec vitest run src/pages/account src/demo
```

## 6. What is still not proven

- **The real server, in a browser.** The server code is now in this branch and the browser tests run in CI, but the unit tests here use a stand-in API, and no person has walked through these screens against the real server yet.
- **"Sign in with" end to end.** Needs the lab's Google and Microsoft clients (Devin's step), then a real round trip in a browser.
- **A person on a real phone.** VoiceOver and TalkBack have not been run on the new screens, and the password hint has not been read by a caregiver.

Written with AI assistance. Waiting for review by Devin Ferrell.
