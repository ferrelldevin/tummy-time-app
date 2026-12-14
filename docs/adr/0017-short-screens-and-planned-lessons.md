# 0017: Short lesson screens, a photo field, and planned lessons that do not block

Status: Accepted for the demo. The planned-lesson rule is **inferred** from the client's call notes and still has to be confirmed with the client.

## Context
- From the client's call notes: a lesson screen should hold about 3 sentences and at most 1 question. Five of the demo-path lessons (1b, 1c, 3a, 2a, 2b) were still one scrolling page, and two guided ones (2c, 4b) had a remember screen with two panels and a note.
- Those words are placeholder, waiting for clinician review. Moving a sentence to another screen must not change it, so the change can be read as layout, not new wording.
- The scrolling lessons hold numbered steps (with care-team gaps) and quick checks. ADR 0011's screen types have neither, so the sentences had nowhere to go without being rewritten as panels.
- The client will send photos. ADR 0011's screens can only show the app's drawings.
- The client's lesson map (ADR 0013, revised) has lessons that are not written yet (`planned: true`). 3b waits on 2d and 2e, 4a waits on 2e and 3c, and 4e waits on 3d and 4c, all planned. A planned lesson never opens, so nobody could finish it, and 3b, 4a and 4e could never open, though they are written.

## Decision
- **Two new screen types.**
  - `steps`: 1 to 3 numbered steps, written exactly like a lesson's top-level `steps` (care-team gaps and step images included). Numbers carry on from the steps screen before, so a list split over two screens still reads 1, 2, 3, 4.
  - `check`: one quick check, with the same fields and rules as a top-level quick check (2 to 4 choices, exactly one right, an explanation). It reuses the app's `QuickCheck` component and its feedback in a live region. "Next" shows once a choice is picked, like a picture sort. Nothing is saved; when the study is on, the answer is a research event named by place (`check-1`, `check-2`), as for scrolling lessons (ADR 0012).
- **Optional fields so no words are added.** `intro` text, `finish` text and a `learn` heading are now optional. An intro with no text shows the lesson's own goal under "Goal". A blank line in `learn` text starts a new paragraph.
- **One home for each part of a lesson.** A lesson with `screens` shows only its screens, so the index refuses one that also has top-level `steps`, `checks`, `videoUrl`, `captionsUrl`, `transcript` or `videoPlanned`, or any text under the settings (`body`): none of those would ever be seen. The text moves onto a `learn` screen, word for word.
- **The demo-path lessons were re-split**, not rewritten: every caregiver sentence, its placeholder status and its source notes are the same, now on short screens. A test keeps each demo-path screen at 4 sentences or fewer, counting a question and its explanation, and lists by name the one screen that cannot be split (1a's try screen: 4 sentences and a care-team gap in one activity). Each changed lesson's version went up by one. A follow-up held 3b, 4a and 4e, which open after the demo path, to the same limit; 4e moved off its scrolling page onto screens.
- **A photo field.** `intro`, `remember` panels, `try` and `finish` may have `photo: { src, alt, credit }`. `src` is a path on our own server. `alt` is a key into `photoAlt` in the string catalog (`apps/web/src/strings/en.ts`), not the description itself, so all screen text stays in the catalog; a test fails on a key that is missing there. `credit` shows under the photo as "Photo: ...". The player draws the photo in the existing `PhotoSlot` frame and keeps the drawing when there is no photo or no description. No photo ships with this change.
- **A planned lesson does not block a written one (inferred).** When a lesson waits on a planned lesson, it waits instead for what that planned lesson waits for, and so on down the map. This is done where the path is worked out (`apps/web/src/plan/path.ts`), not by editing the map: the client's `opensAfter` lists are unchanged. A planned lesson itself still never opens, and a written lesson still blocks. With this rule 3b opens after 2c and 3a, 4a after 2c and 3b, and 4e after 2a, 2c and 3b.

## Options not taken
- **Edit `opensAfter` in the map files** to skip the planned lessons. The map is the client's; once 2d and 2e are written, someone would have to remember to put them back.
- **Let a planned lesson count as done.** Then 3b would open after 3a alone, earlier than the client's map allows, since 2d and 2e themselves wait on 2c.
- **Write new learn panels** around the steps and checks. That is new caregiver wording, which needs the client and a clinician.
- **Put the photo description in the lesson file.** Simpler, but screen text would live outside the string catalog, which the repo rules forbid.

## Consequences
- The data map does not change: nothing new is stored. Photos are content, served like videos.
- Screen counts change for 8 lessons (4a since the body move), so the research event shape (`content-index.generated.ts`) changed with them. The study is off and nothing is recorded, so no data is affected.
- With this rule, Home's "The rest are still being written" became untrue: a lesson in the family's plan can then be locked only behind written lessons outside the plan (for example 4e, for a family whose baby came on time, waits on 2a). A test runs every set of Getting started answers to show it. That sentence is dropped. Home keeps "You finished every lesson that is open now." and lists each locked plan lesson with the existing "Opens after ..." words, each lesson it waits for a link. No words were added.
- A planned lesson that waits for nothing adds nothing, so a written lesson behind it opens. That follows the rule (no written lesson is in the way) and is kept; `path.ts` and its test say so.
- Guided lessons never showed a lesson's `body` (since ADR 0011), so the lead line "Baby awake, always watched..." in 1a, 2c, 3b, 4b and 4a, and the care-team lines in 4b and 4a, never reached families. Those sentences are now moved onto learn screens word for word (the safety line leads the first learn screen; a care-team line gets its own), and the schema refuses a body on a lesson with screens, so it cannot happen again. 4b and 4a gained one screen each; each changed lesson's version went up by one.
- Writing 2d or 2e later needs no code change: once written, it blocks as the map says.

- **For the clinician review:** moving the lead line "Baby awake, always watched, on a firm, flat surface." onto the first learn screen puts it beside text about a baby on a caregiver's chest (1a, the "fit it into your day" lesson, and 4a, which also mentions the lap). The words are unchanged, but this is the same open question as the care-team gap in the "on your chest" lesson: which safety line fits chest time. It goes to the clinician with that gap.

## Reopen if
- The client says lessons behind an unwritten lesson should stay locked, or should open in some other way.
- The client asks for more than one question on a screen, or for a longer screen.
- Photos need a description written per lesson rather than per photo.
