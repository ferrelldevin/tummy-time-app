# Handoff: the dependency routine and the list of accounts and secrets

Block 17 step 7 asks for a handoff a new student can run alone: the runbook, the next-student guide, a list of every account and secret and who holds it, the dependency update routine, and a recorded answer on who owns the code, content and data. The runbook and the next-student guide already existed. This chapter adds the two missing runbook sections and a marked gap for ownership.

**Where this stands.** Docs only. Names are blank on purpose, as in the runbook's "Who to call". The ownership answer is a marked gap for Devin, Professor Gupta and the client. No code changed.

## 1. What was built

| Change | Where |
|---|---|
| Section 28: how to sort each weekly update pull request, what never counts as a "bump", and what to run by hand | `docs/runbook.md` |
| Section 29: every account, every secret setting and sensitive file, what it protects, how to replace it and who holds it; ownership left as a marked gap | `docs/runbook.md` |
| Section 22: a row for the routine | `docs/runbook.md` |
| Section 27's last paragraph, out of date since word-list sign-offs were built (chapter 25) | `docs/runbook.md` |
| A pointer from the next-student guide | `docs/next-student.md` |

## 2. Why this way

**A table, not advice.** "Keep dependencies up to date" tells a student nothing at 9 PM with five update pull requests open. The routine sorts each one into a row with one action. The rows come from what actually happened in this repo: a Node 26 image update failed CI because the app is pinned to Node 22, a `@types/node` update passed CI but would let code compile that breaks at run time, and a PostgreSQL major passed CI only because CI still tests on 17. So Node and PostgreSQL majors are written as decisions that need an ADR, not merges.

**Never a value.** The secrets list names each setting, what it protects and how to replace it, and nothing else. The repo is public. The values live in `.env` files that git ignores, and the people live in a private copy.

**`CODE_LOOKUP_SECRET` is the odd one.** Every other secret can be rotated with a deploy. This one is the key for the family-code hash, so changing it means no family code can be found again. The table says so and points at what to plan instead.

**Ownership is not ours to write.** Who owns the code, the content and the families' data is for the lab lead, the developer and the client to agree. Writing a guess here would read as a decision, so the section says it is blank and grants nothing.

## 3. Old -> new

Runbook section 27, last paragraph:

```md
<!-- old -->
The coach and the lines shown on every lesson live in the word list, which has no way to
record a sign-off yet. They stay on the list until it does, so no final release can pass
until that is built.

<!-- new -->
The coach and the lines shown on every lesson live in the word list. Their sign-offs are
recorded in `content/word-list-signoffs.json` (ADR 0019), and the check lists them like a
lesson until they are signed.
```

Sections 28 and 29 are new. Read them in `docs/runbook.md`.

## 4. Steps in order

1. Read Block 17 step 7 and listed what already existed (runbook, next-student guide, "Who to call").
2. Listed every setting in `.env.example` and kept the ones that are secrets, plus the HTTPS certificate and the study reference.
3. Listed every outside account the settings point at.
4. Read `.github/dependabot.yml`, the CI audit job and the closed and open update pull requests, and wrote the routine from what they showed. Found that Dependabot does not update the `postgres` image in CI, and added a step for it.
5. Fixed section 27, which still said word-list sign-offs could not be recorded.
6. Fixed the first review's findings: a "who holds it" column and rows for the `CODE_LOOKUP_SECRET` backup, the backups folder and the deploy key; the `CODE_LOOKUP_SECRET` row now points at section 17 instead of a second procedure; the routine says merges follow `CLAUDE.md`, allows for PR #53, runs the audit itself (CI has no schedule) and changes the `postgres` image in CI too; the staging host, team board, first demo host and alert contact were added.
7. Fixed the second review's findings: the token line names CodeQL's upload permission; a burned secret is replaced as the table says; the certificate row names the Caddy volume and its backup; the `postgres` step names all five places the image is pinned.

## 5. Build it yourself

1. List every setting in `.env.example`. Mark the ones that would let someone in or read data if leaked.
2. For each, find the runbook section that replaces it, or write down that none exists.
3. List every outside service those settings point at, and every account the team signs in to.
4. For updates, read the last few update pull requests and what CI said about each, and turn each kind into one row with one action.

## 6. Run it

Runs in: your own computer, in the repo folder.
```bash
pnpm audit --audit-level high
pnpm outdated -r
```

Then open the update pull requests (section 28 links them) and sort one with the table.

## 7. What is not done

- Every name in section 29 and the alert contact in section 21 are blank.
- Who owns the code, the content and the data is not decided.
- The weekly routine has not been run on a schedule.
- Two rows assume PR #53 (the Dependabot settings) is merged.

Written with AI assistance. Waiting for review by Devin Ferrell.
