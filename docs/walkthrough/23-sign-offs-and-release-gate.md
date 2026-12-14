# Sign-offs that stay honest, and the release gate

The build plan (Block 14) asks for two rules that the app did not enforce yet. "A content change after approval resets that item to `placeholder`." And "a release with any unapproved item visible to caregivers cannot be tagged as final." The guide for content writers (docs/adding-a-lesson.md) already told people to set an edited lesson back to placeholder, but nothing checked it. This chapter adds the checks. No clinician has signed anything yet, so today they guard an empty list; they are in place before the first sign-off arrives. Read chapter 05 (content pipeline) and chapter 11 (research events, which added content versions) first.

**Where this stands.** Unit tests for every rule, the content test on the real files, lint, types and size check. The release script was run by hand with a final and a pre-release tag name. The GitHub workflow runs on the first `v*` tag pushed; no tag has been pushed.

## 1. What was built

| Change | Where |
|---|---|
| The rules: what an approval covers, when a sign-off may be recorded, what blocks a final release | `scripts/content-approvals.mjs` (types in `content-approvals.d.mts`) |
| A record of every sign-off: its date and a fingerprint of what it covered. It only grows | `content/approvals.json`, written by `pnpm content:versions` |
| `pnpm content:versions` refuses changed words under a recorded date, or a new date that is not later, and records a new sign-off only when `SIGN_OFF` names the item | `scripts/content-versions.mjs` |
| A test that fails the same way on the real files, even if nobody ran the script | `apps/web/src/content/content.test.ts` ("clinician sign-offs") |
| `pnpm content:release-check`: every item caregivers can see that has no sign-off | `scripts/check-release.mjs` |
| The release gate on every `v*` tag | `.github/workflows/release.yml` |
| How to use it | `docs/adding-a-lesson.md`, `docs/runbook.md` section 27, `content/README.md` |

## 2. Why this way

**The rules read the content as the app reads it.** The fingerprint (`contentWords`) is a SHA-256 of the parsed lesson or card, the same object the app shows, without `version`, `status`, `approvedBy` and `approvedOn`, written as JSON with its keys sorted at every depth. The first version of this change read the raw file with regular expressions. The review showed two ways that went wrong: `status: approved # signed` is approved to the app's YAML reader but not to the regular expression, and a line of lesson text starting with `status:` was left out of the fingerprint. Reading the parsed content closes both, because there is only one reader.

**The record only grows.** Each item keeps every sign-off date it has ever had, with what that date covered. The first version dropped an item's record when it went back to placeholder. The review showed the way round that: go back to placeholder, record, edit the words, put the old sign-off lines back, record again. Now the old date is still there, so the new words under it are refused. A new sign-off needs a later date, and a missing `approvals.json` stops the script instead of starting a fresh, empty record.

**The script and the test check the same thing two ways.** The script stops a person who runs it. The test stops a person who does not, because CI runs it on every pull request. Both call the same function (`signOffProblem`), so they cannot disagree.

**A rename cannot carry a sign-off away.** A second review found that renaming a signed-off lesson (its file and its `id`) gave it a fresh key with no history, so any words under any date passed. Now a recorded key with no file stops the build, so renaming or removing a signed-off item needs a hand edit of the record, which shows in the pull request.

**The release check reads the record too.** A tag can go on a commit that never passed CI, so `check-release.mjs` also runs the record check, and any problem keeps a final tag from passing.

**What is left, said plainly.** Someone can still edit `approvals.json` by hand. That shows in the pull request, so the guide asks for a written reason for any line removed or changed there. The same file is also the way to record a second sign-off on the same day, which is rare.

**No names in the record.** The clinician's name is already in the content file, where the review asks for it. `approvals.json` keeps only dates and fingerprints.

**A pre-release tag passes.** Builds for the client and for supervised testing show the placeholder label on purpose. A tag with a dash (`v0.4.0-demo`) is that kind of build, so the gate prints the list and passes. A tag with no dash is final and fails while anything is on the list. A sign-off record that does not match the content fails every tag, because those words would show with no placeholder label.

**The gate is a check, not a lock, and the runbook says so.** GitHub creates a tag before any workflow runs, so a red gate marks a tag but cannot stop it. The runbook adds the step that makes it hold: run the check before tagging, and never deploy a final tag whose gate is red.

**The coach and the every-lesson lines are always on the list.** They live in the word list (`strings/en.ts`), which has no field for a sign-off. Rather than leave them out, which would let a final release pass with unreviewed medical words, the gate lists them until a way to record their sign-off is built.

## 3. Steps in order

1. Tests first for the rules, on made-up lessons read by the app's own parser: the fingerprint ignores the version and sign-off fields but covers every setting and every line of text, a commented `status:` included; key order never matters; a placeholder records nothing; a sign-off records its date but no name; changed words under a recorded date are refused, also after going back to placeholder; a new date must be later; going back to earlier signed-off words is fine; the safety card works the same way; the gate lists lessons in lesson order, skips planned ones, lists the card until approved, keeps the coach and every-lesson lines; tag names with and without a dash.
2. `scripts/content-approvals.mjs`, with pure functions only. The callers parse the files and pass the parsed lessons and card in.
3. `content-versions.mjs` reads each lesson file once, parses everything, runs every check, and only then writes. Each file is written beside its target and then moved into place, so no file is ever half-written. A failure between two moves can leave some files new and some old; running the script again puts them back in step.
4. The content test on the real files, and `content/approvals.json` starting as `{}`.
5. `check-release.mjs` and the workflow. The tag name reaches the script through an environment variable, never pasted into the shell line, so a tag name cannot run as a command.
6. An independent review found the way round, the YAML mismatch and the text-line gap. Each has a test that fails if its fix is taken out (for the way round, the test fails if going back to placeholder drops the record). A second review found the rename gap and that the release check did not read the record; both are fixed, with tests. A third review found two more: a copy of a signed-off lesson under a new id could keep the old date, and a pre-release tag passed even when the record did not match the content. A first fix (an item's first sign-off must be later than every date in the record) was too narrow: a fourth review showed the same copy over an existing lesson, and a merge of two branches, still got through, and the date rule refused honest sign-offs recorded late. The root cause was that recording a sign-off happened as a side effect of recording versions. Now it is its own act: a new sign-off is recorded only when `SIGN_OFF` names the item, and every new line shows in the pull request for review. A record problem fails every tag. The pass-or-fail decision moved into a pure function (`releasePasses`) so a test covers it, and each of these tests fails if its fix is taken out.
7. Tried end to end on a copy: approve a lesson, record it; go back to placeholder, record; change a word and put the old sign-off back. The script refused with "its words changed after the sign-off". With `approvals.json` moved away, it refused too. Then everything was put back.

## 4. Build it yourself

To keep a human record honest without rewriting it, fingerprint what the record vouches for, as the program reads it rather than as the file is spelled. Store each fingerprint under the record's own date, never delete a date, and fail when the fingerprint under a date moves. Keep the rule in one pure function and call it from both the command people run and the test CI runs. Make adding a new entry its own act that names the item, never a side effect of another command, because a file can be copied with its old sign-off still in it. The record still cannot prove a person signed anything; it makes every new claim show up where a reviewer will see it.

## 5. Run it

```
pnpm install
pnpm content:release-check
```

Today it lists every lesson, the When to call card, the coach and the every-lesson lines, and fails. That is right: nothing has been signed off.

## 6. What is not done

- No way yet to record a sign-off for the coach and the every-lesson lines (they live in the word list). They keep any final release from passing until there is.
- Approving a lesson changes its `status:` line, so it needs a new `version:`, which research events then name. The words are the same, so this is harmless, but the version number moves.
- A hand edit of `approvals.json` is caught only by the person reviewing the pull request.
- The fingerprint covers the lesson as parsed, not the files it points to. Photo, video and caption files, and photo descriptions in the word list (`photoAlt`), are outside it. None exist yet; when they arrive, they need to join the fingerprint or the release list.
- A change to a schema default (for example `minutes`) changes every approved fingerprint, and reads as "its words changed". That is a safe refusal; the item needs a new sign-off date.
- Going back to words an earlier sign-off covered, with that date, passes. If a later sign-off was given because the old words were wrong, that revert would still count as approved. The clinician's process should say whether that is wanted.
- The workflow has not run on a real tag.

Written with AI assistance. Waiting for review by Devin Ferrell.
