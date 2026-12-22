# Handoff: where the TeleTummy work stands

Read this first when you pick the work up in Claude Code on your own computer. It is updated at each merge and each change to the public demo, so a PR's state here can lag a few minutes behind GitHub; GitHub wins. Pull `main` before you start (`git pull`), because this file changes often.

A few words used below: **the studio design** is the look Devin picked in a design page (colours, font, shapes, icons); **the Lift logo** is the app's logo; **lesson 4e** is the lesson for babies with oxygen or a feeding tube; **Argos** is the picture-compare service for the review board; **the call** is Devin's client meeting. Other terms are in `docs/knowledge/glossary.md`.

## Direction (Devin)

Build the whole application the way the client wants, and build the backend so it moves to an ODU server smoothly. Research, the IRB and Professor Gupta's approvals come later and do not stop the build. Until ODU says otherwise, assume the lab's server works like the lab's past projects (our own containers and PostgreSQL on a Linux machine). Made-up sample data only.

## Where things stand

- **`main` is at `8e13d64`**, one fix ahead of the demo: the week chart keeps its labels and bars together at large text sizes (PR 121). Publishing it needs Devin's ask.
- **Live now:** the public demo runs `main` at `d084a48`: the studio design, the one-row Home (114: lesson card first, Start tummy time and Baby crying side by side), the install card (109), update on open (99), the fuller sample family (113) and the clearer week chart (115). The automatic live check passed on it, and `demo-verified` points to the `gh-pages` commit built from it (`c5b2181`).
- **Sample family (demo only, made up):** sign in with a family code; the code and PIN are on About (Draft badge, then About this app). Pick a caregiver when asked: four weeks with Jordan, Nana and Alex.
- **Public demo:** https://ferrelldevin.github.io/tummy-time-app/ (the root of the `gh-pages` branch). About shows "Version:" and the `main` commit it was built from.
- **Restore point:** `restore/demo-live-2026-12-15` (the demo before this rebuild) and `demo-verified` (the newest version that passed the live check).
- **One-step revert:** GitHub, Actions, "Restore the demo", Run workflow, leave `demo-verified` (or type `restore/demo-live-2026-12-15`), Run workflow. Works from the GitHub phone app. Details: `docs/demo.md`, "Putting back a checked demo".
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

Closed without merging (Devin's call): 35, 37, 44, 83 and 86 (Node, `@types/node` and PostgreSQL majors; these will be a planned upgrade with its own ADR) and 52 (`main` already lets written lessons open past planned ones, ADR 0017). The CodeQL bumps 84 and 85 should be replaced by one grouped Dependabot PR on its next run.

## In progress (open PRs)

| PR | Branch | What | State |
|---|---|---|---|
| 94 | `claude/visual-gate` | Picture-compare gate plus iPhone 13 and iPhone SE WebKit runs | Draft. Regenerate baselines on final `main` (label `update-visual-baselines`), then merge. Its ADR is numbered 0021, the same number as 100's; the second to merge renumbers to 0023 |
| 100 | `claude/argos-visual-review` | Review board (Argos) | Rebases once `main` is final. ADR number clash with 94 (see above) |
| 105 | `claude/call-911-button` | Tap-to-call 911 on When to call | On hold for a clinician's OK on the wording |
| 80 | `claude/project-thread-0gg8at` | Oat and sage palette, fewer capsule shapes | Draft; looks replaced by the studio design now on `main`. Ask Devin before closing |
| 58 | `claude/claude-code-review` | Advisory AI code review on pull requests | Draft. Needs a repo secret Devin would set; Devin decides whether to use it |
| 116, 117, 118, 122 to 128 | Dependabot | Patch and minor updates (Postgres 17.12, Node 22.24, CodeQL group, nginx, Lighthouse action, vite, jsdom, tsx, `@fastify/cookie`, `@types/react`) | All checks green. Waiting for Devin's OK to merge; one at a time, `main` re-checked after each |

Open bug with no owner: #110 (tapping Log while a family code sign-in is still finishing can miss the "Who is using this phone?" screen; seen only on WebKit in CI).

## Team on GitHub

- **Devin** (`ferrelldevin`): lead, approves merges to `main`.
- **Mohamed** (`MeeksonJr`): collaborator with Write access. Assigned: #21 (new-student setup test from the README alone; reopened because the earlier pass was a dry run) and #20 (VoiceOver and TalkBack checks on real phones).
- Team board: https://github.com/users/ferrelldevin/projects/1 (private; Mohamed is a member with Write).

## Waiting on Devin

Open questions are kept outside this repo (see `CLAUDE.md`): they live in the open-questions list of the internal TeleTummy project. PR 94's own questions are listed in that PR.

## Next steps, in order

1. Devin opens the live demo on his own phone (not yet done), then says whether to publish `8e13d64`.
2. Build: the timer opens once the first lesson is finished (the client's ask from the last call, Devin's pick). Before that, Start tummy time says which lesson opens it. Needs an issue, a walkthrough chapter and placeholder wording only.
3. Fix #110 (sign-in race on WebKit) at its root.
4. Fix the live check racing PR preview uploads: wait for Pages to finish deploying before the check, or keep previews off `gh-pages`. Seen again on the `c5b2181` publish.
4a. ODU-ready backend: stand up the test site with the real server from the same Compose files, and write the move-to-campus steps (see `docs/team/plan.md`). Devin picks the provider.
5. Dependabot: merge the green patch and minor PRs once Devin OKs them.
6. PR 94: add the `update-visual-baselines` label on final `main`, review the pictures, merge. Then 100 (renumber its ADR).
7. Side-by-side check of every screen against the picks saved in the design studio page (ask in the internal project for its link).
8. Sample family owner sign-in: ask Devin whether to add a second made-up family that signs in with an email, or keep the one family.
9. Review board: logo options, icon choice, photo and tour redo plans.
10. Follow-ups noted in PR review comments: Draft badge focus after a scroll, side-stripe guard gaps, a code comment on the Home class guard.

Data map gate: an "infant response" field and setup goal and frequency questions came up with the client. None is in `docs/data-map.md`, so none is built until Devin OKs a map change.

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

`CLAUDE.md` at the repo root: made-up data only, never weaken a test, every PR says what, why, how it was checked and credits, the writer never reviews their own change, Devin approves merges to `main`. His standing OK for the December rebuild (merge when checks are green and an independent review is clean) covered that rebuild's PRs; new PRs wait for his OK.
