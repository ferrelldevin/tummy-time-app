# 0013: Lesson order: a gate, a choice, and what opens next

Status: Proposed (Dec 2026). Waiting for Devin's OK in the "Session log and demo lesson path" pull request.

## Context
- On the 8 Dec 2026 call the client asked for a demo of about 4 to 6 lessons that shows dependency and flow, with the safety lesson first. Her lesson dependency spreadsheet is not in yet.
- The Dec 8 build plan infers the path: 1a What Is Tummy Time? (required, opens the rest), 1b When and how long, then a choice of 1c Positions to try or 1d When baby cries, then 1e Fitting it into the day, plus 1f corrected age for babies born early. The spreadsheet replaces this map when it lands.
- Lessons are files, not code (ADR 0006), so the order must live in the lesson files too.
- The phone already keeps the IDs of lessons marked done (`docs/data-map.md`, approved 29 Nov 2026).

## Decision
- A lesson file may list `opensAfter`: lesson IDs. The lesson is locked until the caregiver finishes **any one** of them. "Any one" covers both a straight line (one ID) and the end of a choice (both sides listed).
- A lesson file may name a `branch`. Lessons with the same branch name are a choice: finishing one counts the step as done in progress, and the other side stays open as an "Extra".
- The lesson index checks, across all files, that each `opensAfter` names a real lesson and that every lesson can open. A lesson that breaks either rule is reported and left out, like any bad file, so a typo cannot lock a family out silently.
- Locked lessons are listed, not hidden, with "Opens after ..." and no link. Opened by its address, a locked lesson shows what opens it and a link there.
- At a choice, "Your next lesson" picks the side that matches more of the family's Getting started answers (the crying lesson for a family who said their baby cries), else the first listed.
- All of it is worked out from the lesson files and the done list. **Nothing new is stored**, so the data map does not change.
- The four earlier scrolling lessons whose words the path now covers (Why tummy time matters, Set up a safe spot, Short and often, Tummy time on your chest) leave the "core" plan and stay readable under "More lessons", with no lock. Make it playtime stays for families who said it is going well.

## Options not taken
- **A separate path file** (one list of steps). A second place to edit, and lessons could disagree with it. Two optional fields in the lesson file keep one source.
- **"All of" instead of "any one of".** Then the end of a choice needs a separate rule. "Any one of" covers both shapes with one rule.
- **Hiding locked lessons.** The client liked the lesson map as a journey; seeing what is ahead is part of that, and a hidden lesson cannot say what opens it.
- **Locking every lesson behind the safety lesson now.** The earlier scrolling lessons are being folded into the path; locking them too would only add churn before her spreadsheet arrives.

## Consequences
- Her spreadsheet becomes a content change: edit `opensAfter`, `branch` and `order` in the files. No code.
- "Start over on this phone" clears the done list, so it locks the path again. That is the intent.
- The lesson map's look (the "journey") is part of the design pass, led by Muhammad. This record only sets the structure.

## Reopen if
- A lesson needs ALL of several lessons done first.
- The client wants a lesson locked by something other than lessons (for example the baby's age).
- Progress should follow a family across phones (server storage).
