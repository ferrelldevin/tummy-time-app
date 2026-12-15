# Each build's commit on About

Every copy of the app now says which commit it was built from, on About, as one plain line: "Version: abc1234". Anyone looking at a phone can tell which build it runs, and match it to a commit on GitHub.

**Where this stands.** No wording a caregiver acts on changed, and nothing medical. No stored fields, routes or network calls changed. The tap-to-call 911 button that was first part of this change moved to its own pull request, on hold for the client's or a clinician's OK (a held pull request, as chapter 19 recorded).

## 1. What was built

| Change | Where |
|---|---|
| One function that picks the build's label: `TUMMY_BUILD_ID` if set, else the git commit, else `dev` | `apps/web/tooling/build-commit.ts` (new) |
| The existing build tag `<meta name="tummy-build">` now gets that label, so the real commit, not `local`, on every build made in a git checkout | `apps/web/vite.config.ts`, `tooling/build-id.ts` (comment only) |
| A hex filter (a commit, 7 to 40 characters, any case, cut to 7) and a reader for the tag | `apps/web/src/buildCommit.ts` (new) |
| One line on About: "Version: {commit}", read from the tag when the screen opens | `apps/web/src/pages/About.tsx`, `strings/en.ts` (`about.version`) |
| Unit tests for the filter and the label: `local`, `e2e-next`, uppercase, a full 40-character commit, a quote-and-script string, no git | `apps/web/tooling/build-commit.test.ts` (new) |
| Unit tests for About: the commit from the tag, `dev` for anything else, no date, axe | `apps/web/src/pages/About.test.tsx` (new) |
| The browser test for a new version expects the first build's real label instead of `local` | `apps/web/e2e/update.spec.ts` |
| The demo's browser test checks About shows the commit the demo was built from | `apps/web/e2e-demo/demo.spec.ts` |

## 2. Why this way

**One label, two readers.** The app already had a build label: `tooling/build-id.ts` writes `TUMMY_BUILD_ID` into `index.html` as `<meta name="tummy-build">`, and the browser tests read it to tell two builds apart. A second, separate stamp for About could disagree with it (the review found the tag said `local` on the demo while About would have said a commit). So `tooling/build-commit.ts` picks the label once, the tag carries it, and About reads the tag. The two can no longer differ.

**About reads the tag instead of a build-time constant.** A constant from Vite's `define` is pasted into the script. About is imported straight into `App.tsx`, so it lands in the main script file, and that file's name (its hash) would change on every commit even when no code did. Every phone would then download the main script again after each deploy. Reading the tag keeps the commit in `index.html` only, which changes on each deploy anyway.

**Where the label comes from, in order.**

1. `TUMMY_BUILD_ID`, when it is set. `infra/deploy.sh` sets it to the commit's first 7 characters for the Docker build, whose build folder has no `.git`, so the deploy log prints the same string About shows. A longer commit, like the full one the pull request preview passes, is cut to 7 characters here. Any other label is kept as it is: the browser tests build a second copy labelled `e2e-next` to play a new version, and the Docker image defaults to `local`. About shows `dev` for those.
2. The commit checked out, from `git rev-parse HEAD`: a build on your own computer, and the GitHub Pages demo, which is built by hand from `main` in a git checkout (`docs/demo.md`). So the public demo shows `main`'s real commit.
3. `dev`: no git and no `TUMMY_BUILD_ID`.

**What CI shows.** CI builds from a git checkout, so step 2 applies. On a `pull_request` run, GitHub checks out a test merge of the branch into `main`, so the label is that merge commit, the code CI really built, not the branch's own last commit. (`GITHUB_SHA` is the same merge commit on those runs, so reading it would not help; a build that needs the branch's own commit has to pass `github.event.pull_request.head.sha` in as `TUMMY_BUILD_ID`.) One build does: the pull request preview (`.github/workflows/demo-preview.yml`). Its code is still GitHub's test merge with `main`, but About shows the pull request's own last commit, the one the preview comment names and the one a reviewer looks for on GitHub. A merge commit would match nothing they can see. `release.yml` builds no app; it only checks sign-offs on a tag.

**Only a commit reaches the page.** About shows the tag's value only if it is 7 to 40 hex characters; anything else shows `dev`. The tag itself is checked by `tooling/build-id.ts` (letters, digits, dot, dash, underscore), so a hostile `TUMMY_BUILD_ID` stops the build instead of reaching `index.html`.

**A commit, never a date.** `CLAUDE.md` bars dates and time frames in anything meant for the client, so there is no build time.

## 3. Old -> new

`apps/web/vite.config.ts`, the build tag:

```
buildIdPlugin(process.env.TUMMY_BUILD_ID ?? "local")   ->  const label = buildLabel(process.env, gitHead(import.meta.dirname));
                                                            ...
                                                            buildIdPlugin(label)
```

`apps/web/tooling/build-commit.ts` (new):

```
(nothing)   ->  buildLabel(env, head): TUMMY_BUILD_ID (a commit cut to 7, else as it is),
                                       else shortCommit(head), else "dev"
                gitHead(cwd): `git rev-parse HEAD`, or null
```

`apps/web/src/buildCommit.ts` (new):

```
(nothing)   ->  shortCommit(value): /^[0-9a-f]{7,40}$/ after trim and lowercase -> first 7, else null
                pageCommit(): shortCommit(<meta name="tummy-build"> content) ?? "dev"
```

`apps/web/src/pages/About.tsx`, under the credits line:

```
<p className="fine-print">{en.about.credits}</p>  ->  <p className="fine-print">{en.about.credits}</p>
                                                      <p className="fine-print" data-testid="build-version">
                                                        {fill(en.about.version, { commit: pageCommit() })}
                                                      </p>
```

`apps/web/src/strings/en.ts`:

```
about: { credits: "...", ... }   ->  about: { credits: "...", version: "Version: {commit}", ... }
```

`apps/web/e2e/update.spec.ts`:

```
expect(await buildLabel(page)).toBe("local");   ->  expect(await buildLabel(page)).toBe(FIRST_BUILD);
                                                     (FIRST_BUILD = the same buildLabel() the build used)
```

`infra/deploy.sh`, the label for the Docker build:

```
TUMMY_BUILD_ID="$(git -C "$INFRA_DIR" rev-parse --short=12 HEAD)"   ->  build_commit="$(git -C "$INFRA_DIR" rev-parse HEAD)"
                                                                         TUMMY_BUILD_ID="${build_commit:0:7}"
```

`--short=7` alone could print more than 7 characters when another object starts the same way, so the script cuts the full commit itself.

`.github/workflows/demo-preview.yml`, the preview's build step:

```
- run: pnpm build:demo   ->  - run: pnpm build:demo
                               env:
                                 TUMMY_BUILD_ID: ${{ github.event.pull_request.head.sha }}
```

## 4. Build it yourself

1. Write one function that picks the label: your deploy's variable first, then `git rev-parse HEAD` with `execFileSync` inside a `try`, then `"dev"`. Keep it in its own file so a test can call it with made-up input.
2. Write the label into `index.html` once, with a small Vite plugin (`transformIndexHtml`) and a `<meta>` tag. Check its shape so nothing odd gets into the page.
3. On the screen, read the tag with `document.querySelector`, keep it only if it looks like a commit, and show it with a catalog string that has a `{commit}` slot.
4. Test the filter with the hard cases: a label that is not a commit, uppercase, a full 40-character commit, and a string with a quote and a `<script>`.
5. In a screen test, add the `<meta>` tag to `document.head` yourself, then check the line, and remove the tag after each test.

## 5. Run it

Runs in: Git Bash (or any terminal), from the repository folder

```
pnpm install --frozen-lockfile
pnpm build:shared
cd apps/web && npx vitest run tooling/build-commit.test.ts src/pages/About.test.tsx
cd ../.. && pnpm build:demo
git rev-parse --short=7 HEAD
grep tummy-build apps/web/dist-demo/index.html
```

The tag shows the same 7 characters as `git rev-parse`. Serve `apps/web/dist-demo/` from any static server and open About: the last line reads "Version:" and that commit. To see step 1 win, build once with `TUMMY_BUILD_ID=abcdef0123456789 pnpm build:demo` and find "abcdef0" on About.

## Credits

No new library or asset.

Written with AI assistance. Waiting for review by Devin Ferrell.
