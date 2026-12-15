# Handoff: where the TeleTummy work stands

Read this first when you pick the work up in Claude Code on your own computer. It is updated at each merge and each change to the public demo, so a PR's state here can lag a few minutes behind GitHub; GitHub wins. Pull `main` before you start (`git pull`), because this file changes often.

## Where things stand

- **Goal right now:** the public demo shows the studio design (Oat and sage, Nunito, pill tab bar with Timer in the middle, studio Home order, Lift logo), checked on the live link at phone and desktop widths, light and dark.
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

## In progress (open PRs)

| PR | Branch | What | State |
|---|---|---|---|
| 109 | `claude/install-prompt` | Install card at a sensible moment, per-platform steps page; first-load JS back to one file (143.9 KB of 150 KB) | Reviewed safe; a browser test fixed to reach the steps page from the Draft badge; waiting on CI, then merge |
| 99 | `claude/pwa-update-on-open` | Installed demo picks up a new version when opened | Devin OK'd its stored key; reviewed safe; probe write removed; waiting on CI, then merge |
| 94 | `claude/visual-gate` | Picture-compare gate plus iPhone 13 and iPhone SE WebKit runs | After the call: regenerate baselines on final main (label `update-visual-baselines`), then merge |
| 105 | | Call 911 change | On hold |
| 100 | | Review board (Argos) | Owned by the review-board work; rebases once main is final |

## Waiting on Devin

Open questions are kept outside this repo (see `CLAUDE.md`): they live in the open-questions list of the internal TeleTummy project. PR 94's own questions are listed in that PR.

## Next steps, in order

1. Merge 109 and 99 once each is green and an independent review is clean (Devin's standing OK for this rebuild; anything else waits for his approval). After the last one, confirm the size check passes on `main` in CI.
2. Publish `main` to the public demo (steps below), then open it on the live link: 360, 390 and 440 px and desktop, light and dark, lesson 4e included. Confirm the live check passed and `demo-verified` moved.
3. PR 94: add the `update-visual-baselines` label on final `main`, let it regenerate pictures, review them, merge.
4. Side-by-side check of every screen against the picks saved in the design studio page (ask in the internal project for its link).
5. Review board: logo options, icon choice, photo and tour redo plans.
6. Follow-ups noted in PR review comments: Draft badge focus after a scroll, side-stripe guard gaps, a code comment on the Home class guard.

## How to run the checks

Run in a terminal in the repo folder:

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
