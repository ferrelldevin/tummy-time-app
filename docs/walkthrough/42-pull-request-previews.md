# A preview link for every pull request

The public demo link now updates as work lands. This chapter gives every pull request its own link to the demo, so a change can be opened on a phone and looked at before it reaches the public link.

**Where this stands.** Workflow, scripts and docs only. The app and its builds are unchanged.

## 1. What was built

| Change | Where |
|---|---|
| A workflow that builds each pull request's demo, publishes it, posts the link, and removes it when the pull request closes | `.github/workflows/demo-preview.yml` |
| The script that puts one build in its own folder on `gh-pages`, or takes it away | `scripts/publish-preview.sh` |
| Tests that run that script against a throwaway repository on disk | `apps/web/tooling/publish-preview.test.ts` |
| The script that posts the link on the pull request, or updates the one already there | `scripts/preview-comment.sh` |
| "Restore the demo" now leaves the previews as they are | `scripts/restore-demo.sh` (+ a test in `apps/web/tooling/restore-demo.test.ts`) |
| How it works | `docs/demo.md`, "A preview link for every pull request" |

The link is `https://ferrelldevin.github.io/tummy-time-app/pr-preview/pr-<number>/`.

## 2. Why this way

**The same host as the public demo.** GitHub Pages serves one site per repository, from the `gh-pages` branch. A folder per pull request inside that branch gives each one its own address with no new account, no new service and no cost. The demo build uses relative addresses (`./`), so it works from any folder.

**The public demo is never touched.** The script only changes `pr-preview/pr-<number>/`. It starts from the newest `gh-pages` each time and, if someone else pushes first, starts again (up to three times), so it never undoes another publish.

**Two jobs: one builds, one writes.** The pull request's code and its install scripts run in the build job, which has no token that can write. The publish job runs the scripts from `main` and only copies the built files and posts the link. Pull requests from forks and from Dependabot get no preview, because their runs are not given a token that can write. The workflow file itself is read from the pull request, which is safe here only because just collaborators can push branches, and they can already write to `gh-pages`.

**One comment, kept up to date.** The link is posted once, marked with a hidden tag, and that same comment is edited on each push, so the pull request does not fill up with links.

**Takes turns per pull request.** Each pull request has its own queue, so a newer push replaces a waiting one, and a newer push also stops an older build that is still running, so a slow old build cannot publish over a newer one. Just before it writes, the publish job asks GitHub whether the pull request is still open at the same commit: if it closed meanwhile, the job takes the preview away instead; if a newer commit came, it leaves the preview to that commit's run. The previews are kept out of the `gh-pages-writes` queue, because GitHub keeps only one waiting job per queue and a preview could cancel a waiting restore. If two writers cross, git refuses the later push as out of date, and both the preview script and the restore script start again from the newest `gh-pages` (up to three times). The restore script stops instead if the demo itself was published again in between, so it never puts an old version over a new publish.

**A preview does not stop a put-back.** After a failed live check, the demo is put back only if it is still the one that failed. "The one that failed" means the demo at the root, not the whole `gh-pages` commit, because a preview push most likely starts no check of its own: if a preview landing during the check counted as "moved on", a broken demo could stay up.

**Only numbers.** The pull request number becomes part of a folder path, so the script accepts only a plain number. `0`, `-1`, `../1`, `1/2`, letters, an empty value and a newline are refused before anything is changed.

## 3. Things to know

- Putting back a checked demo changes only the root and keeps `pr-preview/` as it is (`scripts/restore-demo.sh`, with a test), so open previews stay and closed ones do not come back.
- Whoever publishes the public demo by hand keeps the `pr-preview/` folder (docs/demo.md, "Hosting it").
- Previews share the browser's saved data with the public demo, because they are on the same address. Open a preview in a private window.
- GitHub Pages builds the site about ten times an hour at most; each preview push uses one build.
- GitHub Pages can take a minute or two to show a new build.

## 4. How to build it yourself

1. Write the publish script first and test it against a bare repository on disk: add, replace, remove, keep other folders, remove when there are no previews, and a push that lands between the fetch and the push (a `pre-push` hook makes that happen on purpose).
2. Build in one job with a read-only token; publish in a second job that only copies files.
3. Post the link in one comment that you find again by a hidden tag.

## 5. How to run it

Nothing to run: it starts on every pull request push. To test the script on your computer:

Runs in: Git Bash, from the repo root
```bash
pnpm --filter @tummy/web exec vitest run tooling/publish-preview.test.ts tooling/restore-demo.test.ts
```

Written with AI assistance and reviewed by Devin Ferrell.
