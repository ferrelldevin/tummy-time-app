# Polish before showing the client

This chapter is the pass a senior team makes before a client sees an app: check every screen at real phone sizes, audit accessibility to WCAG 2.2 AA, read every sentence against the style guide, look at what happens when things fail, check every library's license, and fix what turns up at its cause. Read chapters 9 (the demo) and 17 (caregivers) first. Section 5 tells you how to run it.

**Where this stands.** Built in a draft pull request on top of the caregivers one. Checked by unit tests (743), lint, types, the license check, and the browser tests in CI, which now include the demo on three phone sizes and a screenshot of every screen. The screenshots are kept by CI but have not been looked through by a person yet. Not yet checked on a real phone or with a screen reader by a person.

## 1. What was built

| Change | Where | What it fixes |
|---|---|---|
| The demo browser tests run in CI | `.github/workflows/ci.yml`, job `demo-e2e` | `pnpm test:e2e:demo` existed but nothing ran it, so three of its tests had been failing unseen |
| A third phone size, 430 by 932 | `apps/web/playwright.demo.config.ts` | Large phones were never tested |
| The screen tour | `apps/web/e2e-demo/tour.spec.ts` | A picture of every screen, signed out and signed in, day and night, with axe, a sideways-scroll check and a 44 px tap-target check on each |
| A busy state on every button | `apps/web/src/components/Button.tsx` | A natively disabled button drops keyboard focus to the top of the page (WCAG 2.4.3) |
| A crash screen | `apps/web/src/components/ErrorBoundary.tsx` | Any screen that throws, or a code file missing after an update, gave a blank white page |
| Timer save failure | `apps/web/src/pages/log/StartTummyTime.tsx` | "Please try again" after Stop could not work, because the timer had stopped. Now it says the time and offers Add a time |
| Today on Home while loading | `apps/web/src/pages/Home.tsx`, `pages/log/TodayCard.tsx` | A heading with nothing under it |
| Dialog body, live regions, question hints | `components/Dialog.tsx`, `components/Alert.tsx`, `pages/start/GettingStarted.tsx` | Screen readers could skip a dialog's sentence, read a message twice, or skip a question's hint |
| First guided lesson screen focus | `pages/GuidedLesson.tsx` | Going Back focused a hidden heading, so a keyboard user saw no focus ring |
| Bar colour, transcript toggle, short screens | `design/tokens.css`, `styles.css` | Week chart bars at 2.08:1 (now 3.15:1), a 26 px toggle, a bottom bar that could take half a short screen |
| Wording | `apps/web/src/strings/en.ts` | See section 2 |
| License check | `scripts/license-rules.mjs` (the lists), `scripts/check-licenses.mjs`, `pnpm check:licenses` | Nothing stopped a package with an unsuitable license from coming in |

## 2. Why this way

**Reach screens the way a person does.** The demo keeps the current screen in memory instead of the address bar (chapter 9), so it runs inside any host's frame. That means `page.goto("/lessons")` always opens Home. The first version of the tour did exactly that and failed. Rather than add a back door to the router for tests, the tour taps each screen's link, which also proves every screen can be reached.

**Busy, not disabled.** While a form is sending, a second press must do nothing. The easy way is the HTML `disabled` attribute, but the browser then takes focus away from the button, and focus lands on the page itself. A screen reader user hears nothing, and the next Tab starts at the top. `aria-disabled="true"` says the same thing to assistive technology, keeps focus where it is, and the button's own click handler ignores the press. Putting this in `Button` once fixed all twenty buttons and stops the mistake coming back.

**A guard on the form too.** `disabled` used to stop an Enter key in a text field as well, because the browser will not submit a form through a disabled button. With `aria-disabled` the browser can still submit, so the button alone is not enough. Every form with a busy button now goes through `useSubmitOnce` (`apps/web/src/useSubmitOnce.ts`). It stops the browser's own submit, sets a flag before the first `await`, and clears it in `finally`, so a second submit while one is running does nothing and a failed one never leaves the form stuck. The tests fire two submits back to back on Add a time and on sign-in and expect one save.

**Fixes after review.** An independent review asked for three more changes, made before merging. The license lists moved to `scripts/license-rules.mjs` with exact names, because a prefix match let in look-alike packages; a test covers it. The "Add a time yourself" link after a failed save now comes from a state value, not from the start of the message's words, so rewording the message cannot break it. A test checks that Back to the first guided lesson screen moves focus to the heading.

**One problem, no lead-in.** The form error box said "Problem: Please fix this: We could not reach the server." A server failure is not something a person can fix, and "Problem:" already labels the box. One problem is now said on its own. A list of two or more keeps "Please fix these:".

**Words.** The style guide uses "your baby's care team" for the family's own clinicians. Draft labels used "the care team" for the client's reviewers, so a parent could read "The care team will check them" as a promise from their own baby's doctors. Those now say "a clinician". "Coming soon" and "More lessons are on the way" were promises about time, which the project rules keep out of anything meant for the client. "Not a test" used a word the guide lists to avoid. Exclamation marks came off the guided lesson buttons to keep the calm tone. "For good" became "forever", because idioms do not translate.

**Licenses.** Everything that ships to a phone is MIT, ISC, BSD or Apache-2.0. Three build tools use other licenses: axe-core and lightningcss (MPL-2.0, a per-file copyleft that only applies if we change their files), caniuse-lite (CC-BY-4.0, which asks for credit) and argparse (Python-2.0). None of them ships. The check lists these by name, so a new one fails CI until someone looks at it.

**What was left alone, and why.**
- Lesson titles in `content/lessons/*.md` use Title Case and words like "Preterm Infants" that the guide avoids. They come from the client's lesson map, so changing them is the client's call.
- The "Server is reachable" line on Home is jargon for a parent, but Block 1's browser test checked it. Changing it is a small decision for Devin. (Chapter 19 made the change, under his standing go-ahead to fix gaps that are not game-breaking; he can still change the new wording.)
- "We cannot send reset emails yet" stays: it is true until the ODU mail account exists.

## 3. Step by step

1. Added the `demo-e2e` job and the large-phone project, then the tour. The first CI run failed in three demo tests that had never run before, which is the reason to add them.
2. Read the failures one at a time. The family code field was found with a loose label match that also matched the Welcome screen's "Got a family code?" section, before the next screen had loaded. The fix finds the text box by role and exact name. A scroll check assumed the last question never fits on screen, which is false on a tall phone; it now runs only when there is something to scroll.
3. Two read-only audits ran side by side, one for accessibility and one for wording and states. Each finding was checked in the code before it was fixed.
4. Fixed the causes listed in section 1. Two unit tests that checked the `disabled` attribute now check `aria-disabled` and that a second press does nothing, which is a stronger test than before.
5. Added the license check and credited the build-only packages in `CREDITS.md`.

## 4. Build it yourself

- Write a component rule once rather than fixing twenty call sites: `Button` takes `busy`, and the page code only says `busy={saving}`.
- When a test fails for the first time in CI, ask whether the test or the app is wrong. Here both kinds happened: two were test mistakes, and the tests that run in the real app found nothing wrong with the app.
- An error boundary must be a class component: React only has `getDerivedStateFromError` on classes. Keep its screen plain, with no app shell, because the shell may be what failed.

## 5. Run it

Runs in: Git Bash (or any terminal), from the repo root

```bash
pnpm install
pnpm lint && pnpm typecheck && pnpm test
pnpm check:licenses
pnpm test:e2e:demo     # needs Chromium: pnpm --filter @tummy/web exec playwright install chromium
```

The screenshots land in `apps/web/tour-shots/`, one PNG per screen, named by phone size, theme and screen. Each size also writes a `small-targets.json`, which is empty when every control is at least 44 px. In CI, open the pull request's checks, then the "Demo build on three phone sizes" run, and download the `screen-tour` artifact.

## 6. What is not done

- A person has not looked through the screenshots.
- No real phone, and no real screen reader (VoiceOver or TalkBack), yet.
- Fonts are not preloaded. The first screen can redraw once when the font arrives. First-load JavaScript is 138.5 KB of the 150 KB budget.

Written with AI assistance. Waiting for review by Devin Ferrell.
