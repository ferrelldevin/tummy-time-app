# 0013: Lesson order: the client's lesson map, and what opens next

Status: Proposed, revised twice (second revision proposed in PR #52). Waiting for Devin's OK in the "Session log and demo lesson path" pull request.

## Revision: the client's lesson map arrived
The client's lesson map (her first-round review version) replaced the inferred path. It changed three things, and Devin chose to follow it with her lesson numbers and titles in this repo:

- **Dependencies mean "all of".** Six of her lessons need two or more lessons done first (for example 2c needs 1a and 1c; 3b needs 2d, 2e and 3a). The first version's "any one of" rule would open them too early. This was the first version's own "Reopen if" trigger. `opensAfter` now means ALL of the listed lessons.
- **No choices.** Her map has no "pick one" step, so `branch`, "Pick one" and "Extra" are removed. Keeping them would be a feature nobody asked for.
- **Her numbers and her full map.** Each lesson file can carry `code` (her number, such as `2c`), shown on the lesson row. Lessons in her map that are not written yet are files with `planned: true` and no words: they are listed as "Coming soon", never open, and are not counted in progress. The index treats them as finishable when it checks that every lesson can open, because they will open once written.

Lesson IDs did not change, so lessons already marked done on a phone still count. Nothing new is stored. Lessons in our files with no number in her map (Short and often, Make it playtime, On your chest, head turns, spit-up) keep their pathway tags and stay outside her numbering.

Two of her titles scored above 8th grade on the reading level test, so they use plain versions for now: 3c "Comfort and Movement on the Tummy" and 3d "Positions for Babies Born Early".

Not done yet: her "applies to all, with notes for babies born early" lessons need screens shown only to families whose baby came early. That reads the stored birth range, so it needs no data map change, but it changes screen numbers in research events, so it gets its own change.

The sections below are the first version, kept as the record of what was decided before her map arrived. Where they differ, this revision wins.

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

## Revision: written lessons pass through planned ones (proposed in PR #52, waits on Devin)

- **Problem.** Under the client's map, three written lessons (3b Positions to try, 4a When your baby cries, 4e Tubes and oxygen) wait on lessons marked `planned: true` (3b also on 3a). A planned lesson never opens, so those three could never open. Families lost lessons they could open before.
- **Decision.** When the lesson index is built, a written lesson that waits for a planned lesson waits instead for what that planned lesson waits for, followed down to written lessons. Example: 4a waited on 3c and 2e (both planned); it now waits on the written lessons behind them, and "Opens after" names lessons a family can finish.
- **When the client's lesson is written,** it is no longer `planned`, so it is no longer passed through: the written lesson waits for it again, exactly as her map says. No file edit is needed.
- **Never ungated:** if a planned lesson waits for nothing, a written lesson behind it keeps waiting for the planned lesson (stays locked) rather than opening with no gate.
- **Known gap:** a blocker can still be a written lesson outside the family's plan. Today that is 2a (born-early only) in front of 4e, so an on-time family who picked equipment sees 4e locked until they open 2a from "Other lessons". How to treat out-of-plan blockers is a separate call.
- **Planned lessons themselves are unchanged,** so the map still shows them as "Coming soon" in their place.
- **Option not taken:** keep the lock and accept that those lessons stay closed until the planned ones are written. That hides written, useful lessons for no safety reason.
