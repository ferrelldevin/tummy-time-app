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
| How it works | `docs/demo.md`, "A preview link for every pull request" |

The link is `https://ferrelldevin.github.io/tummy-time-app/pr-preview/pr-<number>/`.

## 2. Why this way

**The same host as the public demo.** GitHub Pages serves one site per repository, from the `gh-pages` branch. A folder per pull request inside that branch gives each one its own address with no new account, no new service and no cost. The demo build uses relative addresses (`./`), so it works from any folder.

**The public demo is never touched.** The script only changes `pr-preview/pr-<number>/`. It starts from the newest `gh-pages` each time and, if someone else pushes first, starts again (up to three times), so it never undoes another publish.

**Two jobs: one builds, one writes.** The pull request's code and its install scripts run in the build job, which has no token that can write. The publish job runs no code from the pull request; it copies the built files and posts the link. Pull requests from forks and from Dependabot get no preview, because their runs are not given a token that can write.

**One comment, kept up to date.** The link is posted once, marked with a hidden tag, and that same comment is edited on each push, so the pull request does not fill up with links.

**Takes turns with other writers.** Both writing jobs join the `gh-pages-writes` group, with "Restore the demo" and the live check.

**Only numbers.** The pull request number becomes part of a folder path, so the script accepts only a plain number. `0`, `-1`, `../1`, `1/2`, letters, an empty value and a newline are refused before anything is changed.

## 3. Things to know

- Putting back a checked demo copies a whole older `gh-pages`, so previews made after it disappear until their pull request's next push.
- Whoever publishes the public demo by hand keeps the `pr-preview/` folder (docs/demo.md, "Hosting it").
- GitHub Pages can take a minute or two to show a new build.

## 4. How to build it yourself

1. Write the publish script first and test it against a bare repository on disk: add, replace, remove, keep other folders, and a push that lands first.
2. Build in one job with a read-only token; publish in a second job that only copies files.
3. Post the link in one comment that you find again by a hidden tag.

## 5. How to run it

Nothing to run: it starts on every pull request push. To test the script on your computer:

Runs in: Git Bash, from the repo root
```bash
pnpm --filter @tummy/web exec vitest run tooling/publish-preview.test.ts
```

Written with AI assistance and reviewed by Devin Ferrell.
