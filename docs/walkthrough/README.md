# Walkthrough: how TeleTummy was built

A study guide for the project, written for a CS student. One chapter per build block. Each chapter answers the same five questions:

1. **What was built?** In plain words.
2. **Why this way?** The reasoning, and what the alternatives were.
3. **What were the steps, in order?** Every one, including the boring ones.
4. **How would I build it myself?** From nothing, with the commands.
5. **How do I open it and follow along?** What to click and run while reading.

## Chapters

| Block | Chapter | Status |
|---|---|---|
| 0 | [Ground rules and records](00-ground-rules.md) | Written |
| 1 | [Scaffold and quality pipeline](01-scaffold.md) | Written |
| 2 | [Design foundations and app shell](02-design-foundations.md) | Written |
| 3 | [Database and API spine](03-database-and-api-spine.md) | Written |
| 4 | [Sign-in and sessions](04-sign-in-and-sessions.md) | Written |
| 5 | [Content pipeline and first lesson](05-content-pipeline.md) | Written |
| 6 | [Tummy time log and sync](06-log-and-sync.md) | Written |
| 7 | [Offline and install](07-offline-and-install.md) | Written |
| 8 | [Deploy, runbook and the daily cleanup](08-deploy-and-runbook.md) | Written. The server files were run in Docker during the review, with a test certificate; nothing has been run on a real server yet |
| Demo | [Client demo: the app with a pretend server](09-client-demo.md) | Written. Draft pull request; checked in a browser at two phone sizes, not yet on a real phone |
| Demo | [Guided lessons: one screen at a time](10-guided-lessons.md) | Written. Draft pull request; checked in a browser at two phone sizes, day and night, 200% text; not yet on a real phone |
| 10 | [Research events: a spine that records nothing until it may](11-research-events.md) | Written. Pull request; unit, API and browser tests; switched off, nothing recorded |
| Plan step 3 and 4 | [Session log and the demo lesson path](12-session-log-and-lesson-path.md) | Written. Draft pull request; unit tests and demo browser tests at two phone sizes; not yet on a real phone |
| Client lesson map | [The lesson path from the client's lesson map](13-client-lesson-map.md) | Written. Pull request into the chapter 12 branch; unit tests and demo browser tests; not yet on a real phone |
| Design pass | [The design pass: a design system with taste](14-design-system.md) | Written. Branch for review; lint, types, unit tests with axe, builds and size checks; not yet seen in a browser, PNG icons not yet re-rendered |
| 11 | [Owner sign-in on the server](15-owner-sign-in-server.md) | Written. Draft pull request; API tests against the real database and a stand-in Google; Google, Microsoft and mail are off until configured |
| 11 | [The owner sign-in screens](16-owner-sign-in-screens.md) | Written. Branch for review; unit tests with axe and demo server tests; browser tests updated but not run; checked against the API's shapes, not run against it or on a real phone |
| 11 | [Who is using the family code](17-caregivers.md) | Written. Draft pull request after the ADR 0015 one; API tests against the real database, unit tests with axe, demo server tests; browser tests pass in CI; not yet on a real phone |
| Polish | [Polish before showing the client](18-polish.md) | Written. Draft pull request after the caregivers one; demo browser tests and the screen tour run in CI; screenshots not yet looked through by a person |
| Polish | [Real phones and screen readers](19-phone-and-screen-reader.md) | Written. Branch for review; unit tests, lint, types, build and size check; browser tests updated, not run here; the manual phone and screen reader pass has not been done by a person yet |
| Session log | [A session log parents can use on its own](20-session-log.md) | Written. Branch for review; unit tests with axe, API tests against the real database, lint, types, build and size check; no browser test needed changing; not yet on a real phone |
| Lesson flow | [Short lesson screens and an unblocked path](21-lesson-flow.md) | Written. Branch for review; unit tests with axe, lint, types, builds and size check; browser tests updated, not run here; not yet on a real phone |
| Coach | [The crying coach from a running timer](22-coach-from-timer.md) | Written. Branch for review; unit tests with axe, lint, types, build and size check; browser tests run in CI; not yet on a real phone |
| 14 | [Sign-offs that stay honest, and the release gate](23-sign-offs-and-release-gate.md) | Written. Branch for review; unit tests for the rules, the content test on the real files, lint, types; release script run by hand; the GitHub workflow has not run on a tag yet |
| 11 review | [Checking the owner sign-in: the Block 11 security review](24-security-review-block-11.md) | Written. Branch for review; API, shared and app unit tests with axe, lint, types; not yet on a real server or phone |
| 14 follow-up | [Signing off words that live in the word list](25-word-list-sign-offs.md) | Written. Branch for review; shared, app and API unit tests, lint, types; release check run by hand |
| 17 | [A plain-language privacy page from the data map](26-privacy-notice.md) | Written. Branch for review; app unit tests, lint, types |
| 17 | [Writing the accessibility statement](27-accessibility-statement.md) | Written. Draft for review; the hand check on real phones is not done |
| 17 | [Handoff: the dependency routine and the list of accounts and secrets](28-handoff-runbook.md) | Written. Docs only; names and ownership are marked gaps |
| Demo polish | [Short learn screens and plain care-team gaps](29-short-learn-screens.md) | Written. Look only; clinical words stay marked gaps |
| Demo polish | [The studio's look, part 1: palette, type, shape and depth](30-studio-tokens.md) | Written. Look only; app unit tests with axe, lint, types, build, size checks |
| Demo polish | [The studio's look, part 2: tab bar, icons, dots, the done bar and Home](31-studio-layout.md) | Written. Layout only; app unit tests with axe, lint, types, build, size checks |
| Demo polish | [Sample photos for the scenes, with the drawings as a safety net](32-sample-scene-photos.md) | Written. Pictures only; app unit tests with axe, lint, types, build, size checks |
| Demo polish | [One small Draft badge in the header, not a notice on every screen](33-one-test-notice.md) | Written. Draft pull request; app unit tests with axe and contrast, lint, types, demo build, size; browser tests at 360, 390 and 430 px run in CI |
| Demo polish | [Home in the studio's saved order, with a test that holds it there, and a leaner top](34-home-order.md) | Written. The studio's saved state checked in with what each key means; Home leads with Start tummy time and Baby crying (Devin's decision), then the next lesson card, today, when to call, your lessons; tests check order and meaning, and the tab bar against the file; lead pills centered and sized to their words, lines centered at 200% text (checked at 360, 390, 430 px); app unit tests with axe, lint, types, build; browser tests in CI |
| Demo polish | [Each build's commit on About](35-version-on-about.md) | Written. Version line only; no new words a caregiver acts on; app and tooling unit tests with axe, lint, types, build, demo build, size checks; browser tests run in CI |
| Demo polish | [The five-tab bottom bar, and a check that measures it](36-five-tab-nav.md) | Written. Unit tests, lint, types, demo build, size checks; the browser layout check runs in CI |
| Demo polish | [The "Baby crying?" coach gets the studio's look](37-crying-coach-design.md) | Written. Look only; app unit tests with axe, lint, types, build, size checks |
| Demo safety | [One step back to a checked demo](39-restore-the-demo.md) | Written. Workflow and script only; script tests on a throwaway repository |
| Standard checks | [Lighthouse budgets for speed and accessibility](40-lighthouse-budgets.md) | Written. CI only; both budgets passed locally and failed on a deliberately broken copy |
| Demo safety | [A check of the live demo after every change](41-live-demo-check.md) | Written. Workflow and browser check only; proved to pass on today's demo and fail on a broken copy |
| Demo safety | [A preview link for every pull request](42-pull-request-previews.md) | Written. Workflow and scripts only; script tests on a throwaway repository |
| Demo fix | [The installed demo picks up a new version when it is opened](43-update-on-open.md) | Written. Demo build only (picked answers now hold back the real app's update too); new demo-only stored item approved by Devin and in the data map; unit tests, lint, types, builds, size checks; three demo browser tests run in CI; not yet on a real phone |
| Demo polish | [Quiet notices: no coloured side stripes](44-quiet-alerts.md) | Written. Look only; app unit tests with axe, a side-stripe guard proved to fail, contrast tests, lint, types, demo build; browser check and pictures run in CI |
| Demo polish | [Adding the app to the home screen: one tap where the browser allows it](46-install-prompt.md) | Written. Branch for review; app unit tests with axe, lint, types, build, size check; demo browser checks in CI; not yet on a real phone. Remembering "Not now" waits on a data map row |
| Demo polish | [Sleeker buttons: less height, the same 44 px tap targets](47-slim-buttons.md) | Written. Looks and tests only; unit tests, lint, types, demo build; the browser check runs in CI |
| Demo polish | [A fuller sample family: four weeks, three caregivers](48-sample-family.md) | Written. Demo build only; made-up data; unit tests, lint, types, demo build; the demo browser checks run in CI |
| Demo polish | [A tighter Home: the lesson card first, two quick actions in one row](49-home-one-row.md) | Written. Layout and tests only; unit tests with axe, lint, types, demo build and demo browser tests; the full browser tests run in CI |
| Demo polish | [Why the live check failed on its first try: a reload that stopped its own files](51-live-check-reload.md) | Written. One live browser test and docs; lint; the live check's self-test runs in CI, the live run on the next publish |
| Bug fix | [Tapping Log while sign-in finishes: the screen follows the session](52-sign-in-log-race.md) | Written. Sign-in and sign-out screens only; no new words or stored fields; unit tests that fail on the old code and pass on the new; lint, types; the new browser tests are written, not yet run; no WebKit test added |
| Demo polish | [Who is logging: no stray bullets beside the caregiver cards](53-who-is-logging-list.md) | Written. One style rule and a list role; unit tests with axe, demo screen tour on three phone sizes |
| Lesson path | [The timer opens after the first lesson](54-timer-after-lesson-1a.md) | Written. Branch for review; no new stored data; unit tests with axe, lint, types, build, size check; browser tests updated but not run here, they run in CI |
| Review follow-ups | [Badge focus after a scroll, side-stripe guard gaps, a note on the Home class guard](56-review-follow-ups.md) | Written. Branch for review; one focus fix, guard and comment changes; unit tests with axe, lint, types, build, size check; not tried on a real phone. Three guard gaps left for a decision |
| Demo polish | [Corners that match the design studio: buttons and labels off the pill](59-studio-corners.md) | Offer (draft PR). Styles and one test; unit tests and lint; browser tests, screenshots and the preview link in CI |
| Lessons | [Lesson 4d: when you do not feel confident](60-lesson-4d-feeling-confident.md) | Written. Branch for review; placeholder lesson, one care-team gap, points to other lessons for safety steps; content, reading level and unit tests, lint on changed files, types; not tried on a real phone |
| Lessons | [Lesson 5b: celebrating small wins and setting the next step](61-lesson-5b-small-wins.md) | Written. Branch for review; placeholder lesson, one care-team gap, praises effort and points to the care team for anything about the baby's growth; content, reading level and unit tests, lint on changed files, types; not tried on a real phone |
| Audit follow-ups | [The reset link is checked before the hash, and tests for no-owner families and every cross-site route](62-audit-api-fixes.md) | Written. Branch for review; one route reordered and tests added; API unit tests on a real database, lint, types; not tried on a real server. The per-address sign-in limit is left for a decision |
| Turtle out | [The turtle drawing comes out of the lessons](68-turtle-out.md) | Written. Draft for review; web tests pass; the photos are samples the client approves |
| Lesson 1a story cards | [Lesson 1a as photo story cards](69-lesson-1a-story-cards.md) | Written. Draft for review; tests for the short lines and the photos; the photos are samples the client approves |
| Locked timer path | [From the locked timer, all the way to the timer](70-locked-timer-path.md) | Written. Draft for review; tests walk the whole path; not yet tried on a real phone |
| Design | [The logo, redrawn: First lift as one shape](66-logo-redrawn.md) | Written. Logo files, three color tokens and tests; no other style changes; unit tests, lint, types, build, size check; day and night pictures of the header, install card and icons; not tried on a real phone |
| Done keeps Draft                   | [A finished lesson keeps its Draft tag](67-done-keeps-draft.md)                                                                | Written. Draft for review; a test checks both tags and axe; not yet tried on a real phone                                                                                                                                                                                                                                                                                                                                                            |
| Design | [The header and the bar: "Worried?" at the top, three tabs below](71-header-and-bar.md) | Written. Draft pull request; unit tests with axe, lint, types; browser tests rewritten and run in GitHub's checks; day and night pictures at 360 wide; not tried on a real phone |
| Design | [Home to Devin's pick, and the log inside the Timer](72-home-and-log-in-timer.md) | Written. Draft pull request on top of the header and bar; unit tests with axe, lint, types; browser tests updated and run in GitHub's checks; day and night pictures at 360 wide; not tried on a real phone |
| Baby profiles, part 1 | [The data map, the table and one list of icons](73-baby-profiles-data.md) | Written. Draft pull request; shared and API unit tests against a real PostgreSQL database; nothing on screen yet |
| Baby profiles, part 4 | [The screens: the baby button, picking a baby, and never one sum](76-baby-profiles-screens.md) | Written. Draft pull request on top of part 3; web unit tests and axe; pictures in real Chrome with one, two and three babies |
| Baby profiles, part 4 follow-up | [Fixes from the picture review, and why two browser tests failed](77-sheet-fixes-and-request-limit.md) | Written. On the same draft pull request; web and API unit tests; the cause shown from a run that logged every request |
| Baby profiles, part 4, second half | [Each baby's own answers](78-baby-profiles-answers.md) | Written. Draft pull request on top of part 4's first half; web unit tests |
| Screen round | [A time's own screen, the next lesson card, 48 px taps, the shortcut, every other screen](79-screen-round.md) | Written. Draft pull request on top of PR 165; unit tests, CI screen tour, two reviews, real-Chrome walk |
| Screen round 3 and WebKit | [The next lesson card like Make it yours, a red Delete, no "Go to Home", the Safari focus ring, the WebKit walk](80-screen-round-3-and-webkit.md) | Written. Draft pull request (PR 166); unit tests, independent review, WebKit walk in CI |
| Baby profiles, part 2 | [The server routes, the baby on each time, and changes that never bring a baby back](74-baby-profiles-server.md) | Written. Draft pull request on top of part 1; shared, API (real PostgreSQL) and web unit tests; nothing on screen yet |
| Baby profiles, part 3 | [The phone keeps the babies and the baby on each time](75-baby-profiles-phone.md) | Written. Draft pull request on top of part 2; web unit tests with IndexedDB; nothing on screen yet |

## Open the project on your own computer

You need Git ([git-scm.com](https://git-scm.com/downloads)) and an editor such as VS Code ([code.visualstudio.com](https://code.visualstudio.com/)).

Runs in: Git Bash (or PowerShell)

```bash
git clone https://github.com/ferrelldevin/tummy-time-app.git
cd tummy-time-app
code .
```

- `git clone` copies the whole repo, with its history, to your computer.
- `cd` moves into the folder.
- `code .` opens the folder in VS Code. The dot means "this folder".

In VS Code, open any `.md` file and press `Ctrl+Shift+V` to read it formatted instead of as raw text.

## Words used in every chapter

| Word              | Meaning                                                                     |
| ----------------- | --------------------------------------------------------------------------- |
| Repo              | The project folder plus its full history, tracked by Git                    |
| Commit            | One saved step in that history, with a message saying what changed          |
| Branch            | A separate line of work, so unfinished changes do not disturb the main copy |
| `main`            | The branch that holds the accepted version                                  |
| Pull request (PR) | A request to merge a branch into `main`, where the change is reviewed first |
| CI                | Continuous integration: checks that run automatically on every pull request |
| ADR               | Architecture decision record: one page on one big decision and why          |
| Block             | One unit of the build plan, with its own steps and checks                   |

Written with AI assistance and reviewed by Devin Ferrell.
