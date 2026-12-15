# One step back to a checked demo

The public demo link is now updated as work lands, so a bad build could reach the phones that have it on their home screen. This chapter adds a one-step way back to the last version that was checked in a real browser.

**Where this stands.** Workflow, script and docs only. The app and its builds are unchanged.

## 1. What was built

| Change | Where |
|---|---|
| A workflow you start by hand that puts a checked demo back on the public link | `.github/workflows/demo-restore.yml` |
| The script it runs: checks the branch name, checks it is a demo build, copies its files onto `gh-pages` as a new commit | `scripts/restore-demo.sh` |
| Tests that run the script against a throwaway repository on disk | `apps/web/tooling/restore-demo.test.ts` |
| How to use it, and what the two kinds of checked branch mean | `docs/demo.md`, "Putting back a checked demo" |

## 2. Why this way

**A branch, not a tag, marks a checked version.** The demo is the `gh-pages` branch. `demo-verified` points at the newest `gh-pages` commit that was opened on the live link and worked. It moves forward after each check. `restore/<name>` branches are fixed points that never move.

**A new commit, never a force push.** `git read-tree -u --reset` makes the working files match the chosen branch exactly, files the bad build added included. Committing that on top of `gh-pages` keeps the broken version in the history, so someone can still look at what went wrong.

**Only checked branches.** The branch name comes from a box anyone with write access can type in. The script accepts only `demo-verified` or `restore/` plus one name made of letters, digits, dashes, underscores and dots between them, so `main`, `gh-pages`, `restore/..`, a second slash, a space or a newline is refused before git sees it. The refused text is not printed back, because a newline in it could start a new command for the workflow runner. The name reaches the script through an environment variable, never pasted into the shell command, so it cannot run as code. A branch with no `index.html` at its root is refused too, because it is not a demo build.

**Restores take turns.** The workflow joins the `gh-pages-writes` concurrency group, so a second restore waits for the first. A person publishing by hand is not in that group; if their push and a restore cross, the later push is refused by git as out of date and changes nothing, so run it again.

**The script is checked out from `main`.** `gh-pages` holds only built files, so the workflow checks out `main` into `tools/` for the script and `gh-pages` into `site/` for the files it changes. Only the `site/` checkout keeps the push credential.

**No service worker to clear.** The demo build has none (ADR 0010), so a phone with the demo on its home screen loads the restored files on its next open. GitHub Pages may serve the old `index.html` for up to about ten minutes.

## 3. How to build it yourself

1. Write the script first and make it refuse bad input before it touches git.
2. Test it on a throwaway repository: a bare "remote" with `gh-pages`, `demo-verified` and a `restore/` branch, and a `gh-pages` clone to run in. Check the files, the commit message, that the parent is the old commit (no force push), and every refusal.
3. Add the `workflow_dispatch` workflow with `contents: write` on that one job only.

## 4. How to run it

From a phone or computer: GitHub, **Actions**, **Restore the demo**, **Run workflow**, keep `demo-verified`, **Run workflow**.

Tests:

Runs in: Git Bash, from the repo root
```bash
pnpm --filter @tummy/web exec vitest run tooling/restore-demo.test.ts
```

Written with AI assistance and reviewed by Devin Ferrell.
