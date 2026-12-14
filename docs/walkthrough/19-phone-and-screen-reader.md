# Real phones and screen readers

This chapter fixes the gaps that only show on a real phone or with a screen reader: a notice VoiceOver can skip, words read out on every visit, a Windows contrast theme that hides which answer is picked, a notch that covers the header, hover looks that stick after a tap, a screen that goes dark mid-timer, a bright flash at night, and keyboard keys that say the wrong thing. Read chapter 18 (polish) first. Section 5 tells you how to run it.

**Where this stands.** Machine checks only: unit tests (878 in the web app, 174 in the shared package), lint, types, the build and the size check. The browser tests were updated where they read changed text but were not run here; CI runs them. **A person has not done the phone and screen reader pass yet.** That pass is a checklist in `docs/testing/manual-phone-and-screen-reader-pass.md`, written for Devin or a nurse helping test.

## 1. What was built

| Change | Where | What it fixes |
|---|---|---|
| Offline notice in a live region that is always there | `components/AppShell.tsx`, `components/StateViews.tsx` | VoiceOver skips a `role="status"` box that arrives with text already in it, so "You are offline" could appear without being read |
| Home says nothing about the server unless it is down | `pages/Home.tsx`, `health-status.ts`, `strings/en.ts` | "Checking the server..." and "Server is reachable" were read out on every visit: developer words and noise |
| Forced colors block | `styles.css` (`@media (forced-colors: active)`) | In a Windows contrast theme a picked choice looked like any other, every choice showed a tick, and the week chart bars and lesson progress vanished |
| Safe areas | `index.html` (`viewport-fit=cover`), `styles.css` | The bottom bar's safe-area padding never worked, and nothing kept the header clear of the notch |
| Hover only where there is hover | `styles.css` (`@media (hover: hover)`) | On an iPhone a tapped button or card kept its hover look |
| Screen stays on while the timer runs | `log/useScreenWakeLock.ts`, `App.tsx` (`KeepScreenOnWhileTiming`; it was in `pages/log/StartTummyTime.tsx` until chapter 22) | The phone went dark while a caregiver watched the clock |
| Night launch | `index.html` (`<meta name="color-scheme">`) | A phone in dark mode flashed white before the app drew |
| Video plays inline, captions label in the catalog | `components/LessonVideo.tsx`, `strings/en.ts` | An iPhone jumped to full screen as soon as a video started; "English" was typed in the component |
| Overscroll stays inside | `styles.css` (`.app-scroll`) | A pull past the end bounced or refreshed the page behind the app |
| Enter key names | `components/TextField.tsx`, `PasswordField.tsx`, `PinField.tsx`, the sign-in, Add a time and account forms | The keyboard's Enter key said "return" everywhere; on fields with more to fill it now says Next and moves on |
| Skip link moves focus only | `components/SkipLink.tsx` | `href="#main"` added a history entry, so Back had to be pressed twice on Android |
| Lists keep "list, 4 items" in Safari | 16 `<ul>`/`<ol>` that `list-style: none` strips (log, lessons, steps, ideas, week chart, Home links, style guide), `eslint.config.js`, `src/list-semantics.test.ts` | VoiceOver on an iPhone read these lists as plain text: no "list", no count, no "2 of 4" |
| Manual checklist | `docs/testing/manual-phone-and-screen-reader-pass.md` | Machines cannot hear a screen reader or see a notch |

## 2. Why this way

**A live region must be on the page before its words.** Screen readers watch a live region for changes. A region that is added with its text already inside is not a change, so VoiceOver often says nothing. The update notice already did this right: an empty `role="status"` box that is always there, with the notice put inside it. The offline notice now works the same way, and the `Alert` inside it takes `live={false}` so it adds no second region (which some screen readers would read twice).

**Silence is the right status when all is well.** A parent does not need to know there is a server. Home keeps an empty live region and fills it only when the server cannot be reached while the phone is online, with words that match the offline notice: "We can't connect right now. You can keep using what is already on your phone." Offline, the app shell's own notice already says it, so Home stays quiet. The check runs again when the connection comes back; without that, a failure from while the phone was offline stayed on screen once it was back online. The test for that was run against the code without the fix and failed, which is how we know it tests the right thing.

**Forced colors repaint, so meaning must survive a repaint.** A Windows contrast theme replaces every color with a few system colors and drops backgrounds and shadows. Three things broke:
- The tick in an unpicked choice was hidden with `color: transparent`. The theme repaints text colors, so the tick showed on every choice. The fix is in the normal styles, not only the theme block: the tick is hidden with `visibility: hidden` and shown on the picked choice. Hiding it by meaning, not by color, is the root fix.
- A picked choice was marked by a fill and an inner shadow, both dropped. It now gets a thick `Highlight` border in the theme. A border, not an outline: the focus ring is an outline from a more specific rule, and a picked choice with focus would lose its mark.
- Week chart bars and the progress fill are drawn by their background alone. In the theme they keep `forced-color-adjust: none` and a system color (`CanvasText`, today's bar `Highlight`), and their tracks get a border.

**`viewport-fit=cover` is what turns the insets on.** `env(safe-area-inset-bottom)` is always 0 unless the viewport is allowed to cover the whole screen. With it on, the page runs under the status bar and round the notch in an installed app, so every side needs padding somewhere. The shell pads the top, the scroll area and the bottom bar pad the sides, the test-site strip adds the side insets to its own padding, and the skip link moves in from the corner. The bottom bar keeps the bottom inset itself, so its color runs under the home indicator. `env()` falls back to 0, so a phone with no notch, or a browser tab, looks exactly as before.

**Hover is a mouse idea.** iOS keeps `:hover` on a tapped element until something else is tapped. Wrapping each hover rule in `@media (hover: hover)` keeps it for mice and trackpads and drops it on touch screens. A test reads `styles.css` and fails on any `:hover` rule outside such a block, so a new one cannot slip in.

**A wake lock, and quiet when there is none.** The Screen Wake Lock API keeps the screen on. The browser drops the lock on its own when the app is hidden, so the hook asks again when the app is visible again. Some phones do not have the API, and any phone may refuse (low battery). Then nothing is shown: the timer works the same, and a message would only add worry.

**No inline style for the night launch.** The audit suggested a small inline `<style>` in `index.html` for the dark background. The page's security policy (`style-src 'self'` in `infra/nginx-security-headers.conf`) refuses inline styles, so it would work in development and do nothing on the real site. The real cause of the flash is that the browser does not know the page has a dark theme until the stylesheet arrives, so it paints the empty page white. `<meta name="color-scheme" content="light dark">` tells it at once. The built stylesheet is linked in the head and already sets the night ground color, and the browser waits for it before drawing the page.

**"Next" must mean next.** `enterKeyHint` only changes the label on the phone keyboard's Enter key. On an iPhone, pressing a key labeled "next" still sends Enter, and Enter in a form sends the form, half filled. So `TextField` makes Enter on a "next" field move to the next typed field instead (not while an input method is still building a word, and not on the last field). The last field says "go" for sign-in and create, "done" for saving, and "send" for the reset mail. The delete-account forms were left as they are: a friendlier Enter key is not something to add to a delete.

**The skip link moves focus, not the address.** A plain `#main` link adds an entry to the history, so leaving the screen took one more Back press on Android, and the router could count the jump as a new screen. The click now stops the browser's jump and focuses the target. The `href` stays, so a browser running no script still jumps.

**A list with no bullets needs `role="list"` in Safari.** WebKit treats a `<ul>` or `<ol>` whose markers are hidden by CSS as layout, not a list, unless it sits inside a `<nav>` or has an explicit `role="list"`. Apple keeps this on purpose ([WebKit bug 122320](https://bugs.webkit.org/show_bug.cgi?id=122320), comment 16; [Scott O'Hara, "Fixing" Lists](https://www.scottohara.me/blog/2019/01/12/lists-and-safari.html)). So every list that one of our rules gives `list-style: none` now carries `role="list"`. The bottom bar is left alone: it is inside a `<nav>`, and WebKit keeps those. The lint rule `jsx-a11y/no-redundant-roles` calls that role redundant, so its options now allow exactly `role="list"` on `ul` and `ol`, with the reason written beside it; every other redundant role is still an error. `src/list-semantics.test.ts` reads every stylesheet in `src/`, finds each rule that hides markers, and fails if a screen writes a list with that class and no `role="list"`. Run against the code before the fix, it listed all 16 lists. It cannot see markers hidden another way (an `<li>` set to `display: flex`), so the phone pass still checks that VoiceOver says "list".

**What was left alone.** A phone link on the 911 line of When to call was suggested too. It is medical wording, so it waits for the client's or a clinician's OK.

## 3. Step by step

1. Read each audit finding in the code before changing anything. All of them were real. One suggestion (the inline style) would have been blocked by the security policy, so the night launch uses the meta tag alone.
2. Offline notice: an empty `.offline-slot` live region in `AppShell`, and `OfflineNotice` takes `live`. Test: `components/AppShell.test.tsx` goes offline and checks the words land in the region that was already there.
3. Home: the server line, the re-check on `online`, the new string, and the browser test in `e2e/home.spec.ts` that read "Server is reachable". Tests in `App.test.tsx`.
4. CSS: hover blocks, the forced colors block and the tick, the safe-area padding with `viewport-fit=cover`, `overscroll-behavior`. `src/styles.test.ts` reads the CSS with a small parser that knows which `@media` block each rule sits in. It was run against the old CSS first: 18 of its checks failed there.
5. Night launch: the meta tag, and tests in `src/install/manifest.test.ts` (the meta is there, the night `theme-color` matches the night token, no inline style).
6. Wake lock: `useScreenWakeLock` with tests that use a pretend `navigator.wakeLock`, and a test on Start tummy time that Start asks and Stop lets go.
7. Video, Enter keys and the skip link, each with tests.
8. Wrote the manual checklist and this chapter.

## 4. Build it yourself

- **Live region:** render `<div role="status">` always, and put the message inside it when needed. Never render the region and its words together.
- **Forced colors:** open your app in Chrome DevTools, Rendering panel, "Emulate CSS media feature forced-colors: active". Anything that disappears was drawn by background or shadow alone.
- **Safe areas:** add `viewport-fit=cover` to the viewport meta, then pad with `env(safe-area-inset-top, 0)` and friends. Test in Safari's Responsive Design Mode with an iPhone that has a notch.
- **A CSS test without a browser:** strip comments, walk the text counting `{` and `}`, and keep a stack of the at-rules you are inside. That is enough to ask "is this rule inside `@media (hover: hover)`?".
- **Wake lock:** `navigator.wakeLock.request("screen")` returns a sentinel; call `release()` when done, and ask again on `visibilitychange`.

## 5. Run it

Runs in: Git Bash (or any terminal), from the repo root

```bash
pnpm install
pnpm --filter @tummy/shared build
pnpm lint && pnpm typecheck
pnpm --filter @tummy/web exec vitest run
pnpm --filter @tummy/web build && pnpm check:size
```

To see the fixes on a phone, put the test site on the home screen and follow `docs/testing/manual-phone-and-screen-reader-pass.md`.

## 6. What is not done

- **The manual pass has not been run.** Nobody has yet used the app on a real iPhone with VoiceOver or a real Android phone with TalkBack.
- The browser tests were updated but not run here; CI runs them.
- Fixed after the first pass: the bottom bar's "this screen" pill was drawn by a background alone, so in a contrast theme only the heavier word weight showed which screen you were on. The forced-colors block now gives it a border in the system highlight color.
- The 911 phone link waits for the client's or a clinician's OK.

Written with AI assistance. Waiting for review by Devin Ferrell.
