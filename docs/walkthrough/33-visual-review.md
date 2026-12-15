# Visual review: Argos, and letting CI decide who looks

CI already took a picture of every screen, day and night, at three phone sizes. Nobody compared those pictures with the last approved look, so a person had to page through them to notice a change. This chapter sends them to Argos, a visual review service that shows only what changed, and adds a small rule set that decides, from the files a change touches, whether a person needs to look at all.

**Where this stands.** Everything is in place and tested, but uploading is off until the Argos project is connected (`docs/visual-review.md`, "Turning it on").

## 1. What was built

| Change | Where |
|---|---|
| The review lane rules: functional, visual, taste or devin, from the files changed | `scripts/review-lane-rules.mjs` (types in `.d.mts`) |
| A small command that prints the lane, writes it to the job summary and step outputs | `scripts/review-lane.mjs` |
| Tests for the rules | `apps/web/tooling/review-lane-rules.test.ts` |
| One picture of each scene photo and icon, for the `assets` build | `apps/web/e2e-demo/assets.spec.ts` |
| A CI job: list the changed files, pick the lane, mark the commit, upload or skip | `.github/workflows/ci.yml`, job `visual-review` |
| The Argos CLI as a pinned dev dependency, and sharp's libvips allowed for CI tools | `package.json`, `scripts/license-rules.mjs` and its test |
| The rules for people and agents | `docs/visual-review.md`, `docs/adr/0021-visual-review-with-argos.md` |

## 2. Why this way

**Use a tool that already does this.** Baselines, side-by-side diffs, approve and reject, history and a check on each pull request are a product's worth of work. Argos does all of it, takes plain PNG files, and has a free plan. We only feed it the screenshots the tour already makes.

**The lane comes from the files, not from the builder.** If the person who wrote a change also said how much review it needs, the check would be only as strong as their judgment. A pure function over the file list is easy to test and hard to argue with. A change takes the highest lane of any of its files, so one taste file is enough to make it a taste change.

**The checks guard themselves.** Editing the CI file, the lane rules, the screen tour or the license rules is the `devin` lane, and so is deleting a test. That lane leaves a pending `review-lane` status, so a builder will not merge it; Devin does.

**No stored key.** GitHub can hand a job a short-lived OIDC token that proves which repository and run it is. Argos accepts that token when "Enable GitHub Actions OIDC" is on, so there is no secret to leak or rotate. The job asks for `id-token: write`, and only this job has it.

**Stay inside the free plan.** About 80 pictures per upload against 5,000 a month. Only the Pixel 5 size uploads; the other sizes keep their automatic checks. A functional change or a draft uploads nothing and tells Argos "skipped", so its required check still passes.

**Off until connected.** Every Argos step waits for the repository variable `ARGOS_ENABLED`. The lane and its status run either way, so this can merge before the account exists.

## 3. Old -> new

`.github/workflows/ci.yml`, the trigger:

```
on:
  pull_request:
->
on:
  pull_request:
    types: [opened, synchronize, reopened, ready_for_review]
```

`scripts/license-rules.mjs`, the tools-only list:

```
  ["Python-2.0", ["argparse"]],
]);
->
  ["Python-2.0", ["argparse"]],
  ["LGPL-3.0-or-later", []],
]);
```

plus a pattern, `SHARP_LIBVIPS_PLATFORM`, that lets only `@img/sharp-libvips-<os>-<cpu>` use it.

## 4. Build it yourself

1. Write `laneForFile(status, path)` as a list of path patterns, checked from most review to least: check files, then tests (a deleted test counts as a check edit), then new screens, then taste files, then other screen code. Anything left is functional.
2. Write `laneForChange(files)` to take the highest lane and keep the reasons for that lane.
3. Test both with real paths from this repo before wiring anything to CI.
4. In CI, get the file list from GitHub's API (`pulls/N/files` for a pull request, `compare/before...after` for a push to `main`), one `status<TAB>path` line each. Treat a rename as the old path removed plus the new path.
5. Run the command, write the lane to a commit status, then upload or skip.
6. Add the assets spec: open each image file in the browser and screenshot what it draws, because Argos takes PNG and the photos are WebP.

## 5. Run it

```
node scripts/review-lane.mjs files.tsv
pnpm --filter @tummy/web exec vitest run tooling
pnpm test:e2e:demo
```

`files.tsv` holds lines like `modified<TAB>content/lessons/when-to-begin.md`. The demo tour writes its pictures to `apps/web/tour-shots/`, with the asset pictures in `tour-shots/assets/`.

## 6. Left open

- Connecting Argos (Devin's account), then setting `ARGOS_ENABLED` and making the two Argos checks required.
- Checking that the free plan allows reviews through the Argos CLI and API, which the reviewer agent needs.
- A desktop size (1440 px) is not uploaded. Add it if people start using the app on a computer.
