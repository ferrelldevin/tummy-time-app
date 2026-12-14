# Sign-offs that stay honest, and the release gate

The build plan (Block 14) asks for two rules that the app did not enforce yet. "A content change after approval resets that item to `placeholder`." And "a release with any unapproved item visible to caregivers cannot be tagged as final." The guide for content writers (docs/adding-a-lesson.md) already told people to set an edited lesson back to placeholder, but nothing checked it. This chapter adds the checks. No clinician has signed anything yet, so today they guard an empty list; they are in place before the first sign-off arrives. Read chapter 05 (content pipeline) and chapter 11 (research events, which added content versions) first.

**Where this stands.** Unit tests for every rule, the content test on the real files, lint, types and size check. The release script was run by hand with a final and a pre-release tag name. The GitHub workflow runs on the first `v*` tag pushed; no tag has been pushed.

## 1. What was built

| Change | Where |
|---|---|
| The rules: what an approval covers, when a sign-off may be recorded, what blocks a final release | `scripts/content-approvals.mjs` (types in `content-approvals.d.mts`) |
| A record of each sign-off: its date and a fingerprint of the words it covered | `content/approvals.json`, written by `pnpm content:versions` |
| `pnpm content:versions` refuses approved words that changed with no new sign-off date | `scripts/content-versions.mjs` |
| A test that fails the same way on the real files, even if nobody ran the script | `apps/web/src/content/content.test.ts` ("clinician sign-offs") |
| `pnpm content:release-check`: every item caregivers can see that has no sign-off | `scripts/check-release.mjs` |
| The release gate on every `v*` tag | `.github/workflows/release.yml` |
| How to use it | `docs/adding-a-lesson.md`, `docs/runbook.md` section 27, `content/README.md` |

## 2. Why this way

**An approval covers words, not a file.** The fingerprint (`lessonWords`) is a SHA-256 of the lesson file without its `version:`, `status:`, `approvedBy:` and `approvedOn:` lines. Recording a sign-off changes those lines, so leaving them out means the act of approving does not look like a change to what was approved. For the safety card, the fingerprint is the parsed JSON without those keys, with its keys sorted, so moving a key around changes nothing.

**A new sign-off is recognised by its date.** When the words change and `approvedOn` does not, the change happened after the sign-off: refused. When both change, it is a new sign-off: recorded. This keeps the file the clinician's record, and turns the plan's "resets to placeholder" into a rule the build checks, rather than the script quietly rewriting someone's file.

**The script and the test check the same thing two ways.** The script stops a person who runs it. The test stops a person who does not, because CI runs it on every pull request. Both use the same functions, so they cannot disagree.

**No names in the record.** The clinician's name is already in the content file, where the review asks for it. `approvals.json` keeps only dates and fingerprints, so a name is not copied into a second place.

**A pre-release tag passes.** Builds for the client and for supervised testing show the placeholder label on purpose. A tag with a dash (`v0.4.0-demo`) is that kind of build, so the gate prints the list and passes. A tag with no dash is final and fails while anything is on the list.

**The gate is a check, not a lock, and the runbook says so.** GitHub creates a tag before any workflow runs, so a red gate marks a tag but cannot stop it. The runbook adds the step that makes it hold: run the check before tagging, and never deploy a final tag whose gate is red.

**The coach and the every-lesson lines are always on the list.** They live in the word list (`strings/en.ts`), which has no field for a sign-off. Rather than leave them out, which would let a final release pass with unreviewed medical words, the gate lists them until a way to record their sign-off is built.

## 3. Steps in order

1. Tests first for the rules: an approval's fingerprint ignores the sign-off lines; a placeholder records nothing; a sign-off records its date and fingerprint but no name; changed words with the same date are refused; changed words with a new date are a new sign-off; going back to placeholder drops the record; the safety card works the same way; the gate lists lessons in lesson order, skips planned ones, lists the card until approved, keeps the coach and every-lesson lines; tag names with and without a dash.
2. `scripts/content-approvals.mjs`, with pure functions only, so the tests need no files.
3. `content-versions.mjs` computes the next record and refuses on a problem, before it writes anything, so the version lock and the sign-off record are written together or not at all.
4. The content test on the real files, and `content/approvals.json` starting as `{}`.
5. `check-release.mjs` and the workflow. The tag name reaches the script through an environment variable, never pasted into the shell line, so a tag name cannot run as a command.
6. Tried end to end on a copy: approve a lesson, record it, change a word and raise the version. The script refused and the test failed, both with "its words changed after the sign-off". Then put back.

## 4. Build it yourself

To keep a human record honest without rewriting it, fingerprint what the record vouches for, store the fingerprint next to the record's own date, and fail when the fingerprint moves and the date does not. Keep the rule in one pure function and call it from both the command people run and the test CI runs.

## 5. Run it

```
pnpm install
pnpm content:release-check
```

Today it lists every lesson, the When to call card, the coach and the every-lesson lines, and fails. That is right: nothing has been signed off.

## 6. What is not done

- No way yet to record a sign-off for the coach and the every-lesson lines (they live in the word list). They keep any final release from passing until there is.
- Approving a lesson changes its `status:` line, so it needs a new `version:`, which research events then name. The words are the same, so this is harmless, but the version number moves.
- The workflow has not run on a real tag.

Written with AI assistance. Waiting for review by Devin Ferrell.
