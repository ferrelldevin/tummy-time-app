# Handoff: where the TeleTummy work stands

Read this first when you pick the work up in Claude Code on your own computer. It is updated at each merge and each change to the public demo, so a PR's state here can lag a few minutes behind GitHub; GitHub wins. Pull `main` before you start (`git pull`), because this file changes often.

A few words used below: **the studio design** is the look Devin picked in a design page (colours, font, shapes, icons); **the Lift logo** is the app's logo; **lesson 4e** is the lesson for babies with oxygen or a feeding tube; **Argos** is the picture-compare service for the review board; **the call** is Devin's client meeting. Other terms are in `docs/knowledge/glossary.md`.

## Where things stand

- **Live now:** the public demo runs `main` at `3b64118`, published Dec 27 (ET) on Devin's "Publish them" as `gh-pages` `ed773ca`. On top of the Dec 26 publish (`99f25aa`: the studio design, one-row Home 114, install card 109, update on open 99, fuller sample family 113, clearer week chart 115 and the Dec 24 fixes 130, 131, 133, 139) it adds 132 (sign-in and Log race), 134 (the timer opens after Lesson 1a) and 140 (studio corners on buttons and labels). The automatic live check passed on the first try (12 of 12), and `demo-verified` now points to `ed773ca`.
- **Not live yet:** Devin merged 141 (Lesson 4d) and 142 (Lesson 5b) on Dec 26 (ET), and 143 (server audit fixes; server only, so the demo build does not change for it). 141 and 142 go live at the next publish, only when Devin asks.
- **Sample family (demo only, made up):** sign in with a family code; the code and PIN are on About (Draft badge, then About this app). Pick a caregiver when asked: four weeks with Jordan, Nana and Alex.
- **Public demo:** https://ferrelldevin.github.io/tummy-time-app/ (the root of the `gh-pages` branch). About shows "Version:" and the `main` commit it was built from.
- **Restore points:** `restore/demo-live-2026-12-27` (the demo built from `99f25aa`, live until the Dec 27 publish), `restore/demo-live-2026-12-26` (the demo built from `d084a48`, live until the Dec 26 publish), `restore/demo-live-2026-12-15` (the demo before this rebuild) and `demo-verified` (the newest version that passed the live check).
- **One-step revert:** GitHub, Actions, "Restore the demo", Run workflow, type `restore/demo-live-2026-12-27` to go back to the demo before the Dec 27 publish (or leave `demo-verified` for the newest checked one), Run workflow. Works from the GitHub phone app. Details: `docs/demo.md`, "Putting back a checked demo".
- **Automatic live check:** each publish of `gh-pages` runs "Live demo check" (phone, iPhone WebKit and desktop, day and night). A pass moves `demo-verified`; a fail puts the last verified version back by itself.

## Merged into main for this rebuild

Each was checked by CI and reviewed by a reviewer that did not write it; the review summary is a comment on the PR.

| PR | What |
|---|---|
| 93 | Five-tab pill bar, Timer in the middle |
| 91 | Build stamp on About; Call 911 kept separate |
| 92 | Crying coach redesign |
| 90 | Home in the studio order (Start tummy time first, Next lesson, Today, When to call, Your lessons) |
| 108 | Quiet notices: no coloured side stripes, a guard test stops them coming back |
| 89 | One "Draft" badge in the top bar with a popover; footer removed; one Draft tag on every draft lesson |
| 111 | Slimmer buttons (40 px and 48 px drawn, tap area still 44 px or more) |
| 99 | Installed demo picks up a new version when opened (Devin OK'd its stored key) |
| 109 | Install card at a sensible moment, per-platform steps page; first-load JS 144.1 KB of 150 KB. The conflict fix from merging main back in was checked by a session that did not write it. One Lighthouse phone run scored 0.88 against 0.90; a local side-by-side showed this build slightly faster than `main`, and the one re-run passed |
| 113 | Sample family: four made-up weeks (sessions grow, three days off), Jordan, Nana and Alex; older saved demos upgrade once and keep what the viewer added |
| 114 | Home: lesson card first, Start tummy time and Baby crying in one row (Devin's feedback; changes the Home order from 90) |
| 115 | Log week chart: clearer total and key lines; sample family days that differ (Devin's OK) |
| 53 | Dependabot stops offering Node, `@types/node` and PostgreSQL major versions, and moves the CodeQL init and analyze actions together as one group |
| 130 | Live check waits for the first open to finish before its reload test (step 3; walkthrough 51). Merged Dec 24 (ET) on Devin's "merge what is safe" |
| 131 | Who is logging: no stray bullets beside the caregiver cards (walkthrough 53). Merged Dec 24 (ET) on Devin's "merge what is safe" |
| 133 | Review follow-ups (step 8): Draft badge focus after a scroll, stricter side-stripe guard, class-guard note (walkthrough 56). Its three guard design calls stay open in the PR. Merged Dec 24 (ET) on Devin's "merge what is safe" |
| 139 | README and runbook fixes from a new-student setup dry run (issue 21 still needs a person). Merged Dec 24 (ET) on Devin's "merge what is safe" |
| 136 | HANDOFF update for the Dec 24 merges |
| 132 | Issue 110: tapping Log during sign-in ends on Who is using this phone. Merged by Devin, Dec 26 (ET) |
| 134 | The timer opens after Lesson 1a, "What Is Tummy Time?" (ADR 0024, still marked Proposed; its five PR questions are not closed out). Merged by Devin, Dec 26 (ET) |
| 140 | Buttons and labels take the design studio's corners (16 px and 8 px), not pills. Merged by Devin, Dec 26 (ET) |
| 143 | Server audit fixes: a bad reset link fails before the password hash; owner-only and cross-site tests cover every route (walkthrough 62; the sign-in limit scope question stays open there). Merged by Devin, Dec 26 (ET) |
| 145 | HANDOFF update for the Dec 26 publish |
| 141 | Lesson 4d "When You Do Not Feel Confident", placeholder for the clinician's review (walkthrough 60). Merged by Devin, Dec 26 (ET) |
| 142 | Lesson 5b "Celebrating Small Wins", placeholder for the clinician's review (walkthrough 61). 4d and 5b end on the same line; worth varying one before that review. Merged by Devin, Dec 26 (ET) |

Closed without merging (Devin's call): 35, 37, 44, 83 and 86 (Node, `@types/node` and PostgreSQL majors; these will be a planned upgrade with its own ADR) and 52 (`main` already lets written lessons open past planned ones, ADR 0017). The CodeQL bumps 84 and 85 should be replaced by one grouped Dependabot PR on its next run.

## In progress (open PRs)

| PR | Branch | What | State |
|---|---|---|---|
| 94 | `claude/visual-gate` | Picture-compare gate plus iPhone 13 and iPhone SE WebKit runs | After the call: regenerate baselines on final main (label `update-visual-baselines`), then merge |
| 105 | `claude/call-911-button` | Call 911 change | On hold |
| 100 | `claude/argos-visual-review` | Review board (Argos) | Owned by the review-board work; rebases once main is final |
| 80 | `claude/project-thread-0gg8at` | Oat and sage palette, fewer capsule shapes | Draft; looks replaced by the studio design now on `main`. Ask Devin before closing |
| 135 | `claude/large-text-bars` | Draft offer: one-row header and two-row tab bar at 200% text | Draft; second review: merge after one tap on the Draft badge at 200% text on a real iPhone |
| 144 | `claude/audit-web-fixes` | Audit fixes: latest sign-in answer wins, time limit on the first check, say when the log cannot open | Draft; two review findings open (PR body), not merged on purpose |
| 129 | `claude/project-thread-ei4bhe` | Docs: HANDOFF, decision records and team plan update (overlaps this file) | Open |
| 58 | `claude/claude-code-review` | Advisory Claude code review on pull requests | Draft; waits on "Merge 58" |
| 146 | `claude/handoff-merges-dec26` | Earlier HANDOFF update for 141, 142 and 143 | Its content is folded into this file; close as replaced |
| 138 | `claude/update-switch-before-tap` | Draft offer for issue 137: ask for the switch to a new version before a tapped move, so the swap is not stalled (ADR 0025, Proposed; threat model 17) | Draft; second review: merge only after an update check on a real iPhone and Android phone |

## Team on GitHub

- **Devin** (`ferrelldevin`): lead, approves merges to `main`.
- **Mohamed** (`MeeksonJr`): collaborator with Write access. Assigned: #21 (new-student setup test from the README alone; reopened because the earlier pass was a dry run) and #20 (VoiceOver and TalkBack checks on real phones).
- Team board: https://github.com/users/ferrelldevin/projects/1 (private; Mohamed is a member with Write).

## Waiting on Devin

Open questions are kept outside this repo (see `CLAUDE.md`): they live in the open-questions list of the internal TeleTummy project. PR 94's own questions are listed in that PR.

## Next steps, in order

1. Done: CI, size check included, is green on `main` at `c4d8b5f` (after 141, 142 and 143). New merges need checks green and an independent review (Devin's standing OK for this rebuild; anything else waits for his approval).
2. Done: `main` at `3b64118` published as `gh-pages` `ed773ca` (Dec 27, ET); the live check passed on the first try and `demo-verified` moved. Checked by hand on the live link: Home and the locked Timer at phone width (500 px), Home at desktop width (1400 px), day mode, and About shows `Version: 3b64118`. Night mode was covered only by the live check (phone, iPhone WebKit and desktop), not by eye. Earlier publishes: `99f25aa` as `76a116f` (Dec 26), `d084a48` as `c5b2181` (Dec 15).
3. Done (PR 130): live check first-try failures. The Dec 26 publish passed the live check on its first try (12 of 12, no retries). The run history shows no Pages build running when the files failed; the "no service worker" test reloaded the page while its first open was still loading, and the browser counts each stopped file as a failed load (no HTTP error was ever recorded). The fix waits for the first open to finish before reloading. Once it failed both tries, so the check took a good demo (`18693a3`) down and put the older verified version (`35a3f4e`) back. Waiting for Pages to finish deploying was not built; see walkthrough chapter 51.
4. Sample family owner sign-in: ask Devin whether to add a second made-up family that signs in with an email, or keep the one family (its "Add your own sign-in" flow is part of the demo).
5. PR 94: add the `update-visual-baselines` label on final `main`, let it regenerate pictures, review them, merge.
6. Side-by-side check of every screen against the picks saved in the design studio page (ask in the internal project for its link).
7. Review board: logo options, icon choice, photo and tour redo plans.
8. Done (PR 133 merged): follow-ups noted in PR review comments: badge focus, the side-stripe guard gaps, and the Home class-guard comment. Still open, each a design call (walkthrough 56, section 5): `border-image`, near-across gradient angles, and whether a `3px 2px 0` diagonal hard shadow counts as a stripe.

## How to run the checks

The tests need PostgreSQL. First follow "Running it" in `README.md` (`.env` from `.env.example`, the database users from `docs/runbook.md` section 2), then run `pnpm db:migrate`. Then, in a terminal in the repo folder:

```
pnpm install --frozen-lockfile
pnpm build:shared
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check:size
pnpm build:demo
```

`pnpm check:size` reads `apps/web/dist`, which only `pnpm build` makes, so keep that order.

Browser tests: `pnpm test:e2e` and `pnpm test:e2e:demo` (they need Playwright's browsers: `pnpm --filter @tummy/web exec playwright install`).

## How to publish the demo

Only when Devin asks. From a checkout of `main`: run `pnpm build:demo`, then on the `gh-pages` branch replace every file with `apps/web/dist-demo/` but keep the `pr-preview/` folder, commit and push as a new commit (never a force push). Full steps: `docs/demo.md`.

## Rules that always apply

`CLAUDE.md` at the repo root: made-up data only, never weaken a test, every PR says what, why, how it was checked and credits, the writer never reviews their own change, Devin approves merges to `main` (for this rebuild he has said: merge when checks are green and an independent review is clean).
