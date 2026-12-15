# Visual review: Argos, and letting CI decide who looks

CI already took a picture of every screen, day and night, at three phone sizes. Nobody compared those pictures with the last approved look, so a person had to page through them to notice a change. This chapter sends them to Argos, a visual review service that shows only what changed, and adds a small rule set that decides, from the files a change touches, whether a person needs to look at all.

**Where this stands.** Everything is in place and tested, but uploading is off until the Argos project is connected (`docs/visual-review.md`, "Turning it on").

## 1. What was built

| Change | Where |
|---|---|
| The review lane rules: functional, visual, taste or devin, from the files changed | `scripts/review-lane-rules.mjs` (types in `.d.mts`) |
| A small command that prints the lane, writes it to the job summary and step outputs | `scripts/review-lane.mjs` |
| Tests for the rules | `apps/web/tooling/review-lane-rules.test.ts` |
| One picture of each scene photo and icon, under `assets/` in Argos | `apps/web/e2e-demo/assets.spec.ts` |
| The Argos reporter and `argosScreenshot` on the Pixel 5 tour, from Argos's Playwright quickstart | `apps/web/playwright.demo.config.ts`, `apps/web/e2e-demo/tour.spec.ts` |
| CI steps: list the changed files, pick the lane, mark the commit, then upload or skip | `.github/workflows/ci.yml`, job `demo-e2e` |
| The Argos CLI as a pinned dev dependency, and sharp's libvips allowed for CI tools | `package.json`, `scripts/license-rules.mjs` and its test |
| The rules for people and agents | `docs/visual-review.md`, `docs/adr/0021-visual-review-with-argos.md` |

## 2. Why this way

**Use a tool that already does this.** Baselines, side-by-side diffs, approve and reject, history and a check on each pull request are a product's worth of work. Argos does all of it, takes plain PNG files, and has a free plan. We only feed it the screenshots the tour already makes.

**The lane comes from the files, not from the builder.** If the person who wrote a change also said how much review it needs, the check would be only as strong as their judgment. A pure function over the file list is easy to test and hard to argue with. A change takes the highest lane of any of its files, so one taste file is enough to make it a taste change.

**The checks guard themselves.** Editing the CI file, the lane rules, the screen tour or the license rules is the `devin` lane, and so is deleting a test. That lane leaves a pending `review-lane` status, so a builder will not merge it; Devin does.

**Follow the vendor's quickstart.** Argos's own Playwright setup adds a reporter that uploads at the end of the run and `argosScreenshot`, which waits for fonts and images and hides the text caret first, so two runs of the same screen match. Its launch flags make text render the same on every machine. Fewer false differences means fewer things a person has to look at.

**The key stays in GitHub.** The project token is a repository secret, `ARGOS_TOKEN`, that only CI can read. It is never written in a file or pasted in a chat.

**Stay inside the free plan.** About 80 pictures per upload against 5,000 a month. Only the Pixel 5 size uploads; the other sizes keep their automatic checks. A functional change or a draft uploads nothing and tells Argos "skipped", so its required check still passes.

**Off until connected.** Every Argos step waits for the `ARGOS_TOKEN` secret. The lane and its status run either way.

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
6. Add the reporter to the demo Playwright config with `uploadToArgos` tied to `ARGOS_UPLOAD`, and call `argosScreenshot` for each screen at the Pixel 5 size.
7. Add the assets spec: open each image file in the browser and take an `argosScreenshot` of what it draws, so WebP photos work too.

## 5. Run it

```
node scripts/review-lane.mjs files.tsv
pnpm --filter @tummy/web exec vitest run tooling
pnpm test:e2e:demo
```

`files.tsv` holds lines like `modified<TAB>content/lessons/when-to-begin.md`. The demo tour writes its pictures to `apps/web/tour-shots/`; the Argos pictures go to `apps/web/test-results/` and upload only in CI.

## 6. Left open

- The first build on `main` (the baseline), then making the Argos check required.
- Checking that the free plan allows reviews through the Argos CLI and API, which the reviewer agent needs.
- A desktop size (1440 px) is not uploaded. Add it if people start using the app on a computer.
