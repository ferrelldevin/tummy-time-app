# Adding a lesson

This page is for a student who has never seen this repo. A lesson is one file. When you add the file, the lesson appears in the app. You do not change any code.

## Before you start

- Wording for caregivers comes only from the client's material and `docs/knowledge/content-style-guide.md`. Do not write medical advice yourself. If the client's material does not cover something, leave a plain gap such as "Placeholder step. The real step will come from the care team."
- Every new lesson starts as `placeholder`. The app then shows "Draft. Not yet reviewed by a clinician." on it.
  > Changed 15 Dec 2026, by Devin's direction: a draft lesson now shows the small "Draft" tag on its card in the lesson lists and beside the step count on each of its screens, not the full sentence. The full sentence is in the popover of the "Draft" badge in the app's header, next to Sign in. See `docs/walkthrough/33-one-test-notice.md`.
- Use made-up sample data only. No real names or emails.

## Steps

1. Pick an id: lowercase letters, numbers and single dashes, like `crying-basics`.
2. Copy an existing lesson, such as `content/lessons/why-tummy-time.md`, to `content/lessons/<id>.md`. The file name must match the id.
3. Change the settings between the two `---` lines. A new lesson starts at `version: 1`.
4. Write the lesson text under the second `---` line, in Markdown.
5. Run `pnpm content:versions` to record the lesson's version (see "Changing a lesson" below).
6. Run the check (below). Fix anything it reports.
7. Open a pull request. A second person reviews it.

## A full example

```
---
id: crying-basics
version: 1
title: Crying basics
goal: Placeholder goal. The real goal will come from the care team.
status: placeholder
pathways:
  - crying
steps:
  - text: Placeholder step. The real step will come from the care team.
    image: /media/crying-step-1.jpg
    alt: A drawing of a caregiver holding a baby
videoUrl: /media/crying-basics.mp4
captionsUrl: /media/crying-basics.vtt
transcript: Placeholder transcript. The real words will come from the care team.
---

Placeholder text. The real lesson will come from the care team.

Fussing is normal at first.
```

What each setting means:

| Setting | Needed | Notes |
|---|---|---|
| `id` | yes | Same as the file name without `.md` |
| `title`, `goal` | yes | Plain words, 6th to 8th grade |
| `status` | yes | `placeholder` or `approved` |
| `approvedBy`, `approvedOn` | only if `approved` | See below |
| `steps` | no | Each has `text`. An `image` needs `alt` text |
| `videoUrl` | no | A video needs `captionsUrl` and `transcript` too |
| `pathways` | no | Lowercase tags |
| `opensAfter` | no | Lesson IDs, at most 4. The lesson stays locked until ALL of them are done (ADR 0013) |
| `code` | no | The client's number for the lesson in the lesson map, such as `2c`. Shown on the lesson row |
| `planned` | no | `true` for a lesson in the map that is not written yet. It has no words, says "Coming soon", and never opens |
| `checks` | no | Leave empty. Questions come in a later block |

Rules for files and links:

- `image`, `videoUrl` and `captionsUrl` are paths on our own server and start with one `/`. Web addresses for other sites are refused.
- Do not type HTML tags in the lesson text. Use Markdown only: `**bold**`, `*soft*`, `- list items`, `## heading`.
- Lessons show in the list in order of their `order` number (lower first), then their id.

## A guided lesson (one screen at a time)

A lesson can also be a short sequence of screens instead of one page (ADR 0011). Add a `screens` list. The app then shows one screen at a time with "Step 2 of 6" at the top. A full working example is `content/lessons/what-counts-as-tummy-time.md`.

| Screen `type` | Settings | What the caregiver does |
|---|---|---|
| `intro` | `text` (optional: with no text it shows the lesson's goal), `picture` or `photo` (optional) | Reads a welcome, taps "Let's go!" |
| `learn` | `heading` (optional), `text`, a video (`videoUrl` + `captionsUrl` + `transcript`) or `videoPlanned`. A blank line in `text` starts a new paragraph | Reads and watches, taps "Let's practice!" (or "Next") |
| `sort` | `question`, `groups` (2 or 3 names), `items` (2 to 6, each with `picture`, `alt`, `answer`, `explain`) | Puts each picture in a group, one at a time. Gets kind feedback and the right group. Nothing is saved |
| `remember` | `panels` (1 or 2, each with `heading`, `text`, and an optional `picture` or `photo`), `note` (optional) | Reads the key idea, taps "Got it!" |
| `steps` | `steps` (1 to 3, written like the top-level `steps`, care-team gaps included) | Reads numbered steps, taps "Next". Numbers carry on from the steps screen before (ADR 0017) |
| `check` | `question`, `choices` (2 to 4, exactly one with `right: true`), `explain` | Answers one quick check. Gets kind feedback; "Next" shows once a choice is picked. Nothing is saved (ADR 0017) |
| `try` | `heading`, `text`, `picture` or `photo` (optional), `careTeam` (optional) | Taps "I did it!" (then "How did it go?") or "I'll do that later". Saved on the phone only |
| `finish` | `text` (optional), `picture` or `photo` (optional) | Taps "Finish": the lesson is marked done |

Rules the check enforces:

- The first screen is `intro` and the last is `finish`. At most one `try`. Between 3 and 12 screens.
- Every sort `answer` is one of that sort's `groups`, spelled the same.
- Every sort picture has `alt` text: describe it for someone who cannot see it.
- `picture` is one of the app's drawings: `welcome`, `mat`, `chest`, `calm`, `path`, `idea`, `lap`, `crib`, `tubes`, `mat-asleep`, `chest-asleep`, `guide`.
- Button words are not in the file. They come from the app, so every lesson matches.
- `careTeam` is what the care team still has to say (for example how long). It shows as "Ask your care team:".
- A picture sort teaches by its pictures. Each one is checked by the clinician before sign-off.
- A lesson with `screens` shows only its screens, so it has no text under the second `---`, and its top-level `steps`, `checks`, `videoUrl`, `captionsUrl`, `transcript` and `videoPlanned` must be empty. Put the text on a `learn` screen word for word (a safety line usually leads the first one), and the rest on `steps`, `check` and `learn` screens.
- Keep each screen short: about 3 sentences and at most 1 question (the client's ask, ADR 0017). Moving a sentence to another screen needs no clinician review; changing its words does.

### A photo instead of a drawing (ADR 0017)

`intro`, `remember` panels, `try` and `finish` can show a photo from the client in place of the drawing. No lesson has one yet.

```yaml
photo:
  src: /media/tummy-time-on-mat.jpg
  alt: tummy-time-on-mat
  credit: Sample credit line
```

- `src` is a path on our own server, like a video.
- `alt` is not the description itself. It is a key (lowercase words and dashes) in `photoAlt` in `apps/web/src/strings/en.ts`, where the description is written, so all screen text stays in the string catalog. A test fails when the key is missing there.
- `credit` shows under the photo as "Photo: ...". Add the photo to `CREDITS.md` too.
- Until the description is in the catalog, the screen keeps its drawing.

## Lesson order (the client's lesson map)

The order comes from the client's lesson map (ADR 0013). Example: `content/lessons/when-and-how-long.md` (the client's 2c) says

```yaml
code: 2c
opensAfter:
  - what-counts-as-tummy-time
  - when-to-begin
```

so it opens only once both 1a and 1c are done. A lesson the client has mapped but nobody has written yet never blocks a written one (ADR 0017): in its place, the lesson waits for whatever the unwritten lesson waits for. For example 3b waits on 2d, 2e (not written) and 3a, so it opens once 2c and 3a are done. A lesson the client has mapped but nobody has written yet looks like `content/lessons/cues-ready-to-play.md`: a title, a goal, `planned: true`, and no steps or screens. When you write it, delete `planned: true`, add the words, and raise its `version`.

The check refuses an `opensAfter` that names a lesson that does not exist, a lesson that waits for itself, two lessons with the same `code`, and lessons that could never open because what they wait for waits on them. Lessons with no `opensAfter` are always open.

## Running the check

Runs in: a terminal, in the repo folder

```bash
pnpm install
pnpm test
```

The same test runs in CI on every pull request. To see just the content check: `pnpm --filter @tummy/shared test`.

## What the messages mean

The message starts with the setting that has the problem.

| Message starts with | What it means |
|---|---|
| `approvedBy: is required...` | Status is `approved` but no clinician name is written |
| `approvedOn: ...` | Status is `approved` but the date is missing, or not written like `YYYY-MM-DD` |
| `steps.0.alt: is required...` | The first step has an image with no description. Counting starts at 0 |
| `captionsUrl:` or `transcript: is required...` | There is a video without captions or without a transcript |
| `videoUrl:` or `steps.0.image: must be a path on our own server...` | The link goes to another site, or does not start with `/` |
| `body: raw HTML is not allowed` | Remove tags such as `<b>` from the text |
| `id: ... must match` | The id and the file name differ |
| `file: must start with a line of ---` | The settings block is missing or not closed |
| `file: ... not valid YAML` | A setting is written wrong. Check the spaces and the colons |
| `screens.0: the first screen must be type "intro"` | A guided lesson must start with `intro` (and end with `finish`) |
| `screens.2.items.1.answer: must be one of the groups` | A sort answer does not match a group name exactly |
| `screens.1: type must be one of...` | A screen type is misspelled |
| `screens.3.steps: can have at most 3 steps...` | Put the rest on the next `steps` screen |
| `screens: a lesson with screens shows only its screens...` | Move top-level steps, checks, video, captions and transcript onto screens |
| `body: a lesson with screens shows only its screens...` | Move the text under the second `---` onto a `learn` screen, word for word |
| `screens.1.photo.alt: ...` | The photo's `alt` must be a key of lowercase words and dashes |
| Unrecognized key | A setting name is misspelled |

## Sending lessons for clinical review

One command puts every word a caregiver can read that needs a clinician's approval on one printable page: each written lesson (every screen, step, quick check, picture description and care-team gap), the "Baby crying?" coach, and the "When to call" card.

Runs in: your terminal, repo root
```bash
pnpm content:review-pack
```

It writes `review-pack/teletummy-content-review.html`. Open it in a browser and print it, or save it as a PDF. Each item shows its content version and has boxes for **Approve as written** or **Change**, plus a name, signature and date line. Care-team gaps are marked in orange so they cannot be missed. Lessons not written yet are listed at the end, with nothing to sign.

- Make a fresh pack every time content changes. The folder is ignored by git, so an old copy is never committed or sent by mistake.
- The pack holds only the app's own content. It has no personal data and loads nothing from the internet.
- When a signed pack comes back, record each approval in its file (next section). An approval covers the content version printed on the pack.

## Approving a lesson

Only a clinician can approve content. When the clinician has signed off:

1. Change `status` to `approved`.
2. Add `approvedBy: ` with the clinician's name and `approvedOn: ` with the date of the sign-off, written `YYYY-MM-DD`.
3. Raise `version:` by one and record the sign-off by naming the lesson. Runs in: a bash-style shell (macOS, Linux or Git Bash on Windows):
   ```bash
   SIGN_OFF=lessons/<id>.md pnpm content:versions
   ```
   In PowerShell: `$env:SIGN_OFF="lessons/<id>.md"; pnpm content:versions`, then `Remove-Item Env:SIGN_OFF`.
   As well as the version, it records the sign-off in `content/approvals.json`: the date and a fingerprint of the lesson as the app reads it: every setting and all of its text (never the name). Photo descriptions in the word list (`photoAlt`) are in it, so changing one counts as changing the lesson (ADR 0019). Photo, video and caption files are not in it yet. Commit it with the lesson. Several items signed off together can be named at once, separated by commas.

Naming the item is you saying "the clinician signed off on these exact words on this date". A plain `pnpm content:versions` never records a new sign-off, so a file copied from an approved one, still saying `approved`, is refused until someone names it or sets it back to placeholder. The record cannot prove a sign-off happened: whoever approves merges checks each new line in `approvals.json` against the clinician's sign-off.

The build fails if `approved` has no name or no date, or if the sign-off is not recorded.

### Changing an approved lesson

A change to an approved lesson puts it back to placeholder until the clinician signs off on the new words:

1. Set `status` back to `placeholder` and remove `approvedBy` and `approvedOn`.
2. Make the change, raise `version:` and run `pnpm content:versions`.
3. When the new words are signed off, approve it again with the date of that sign-off.

`content/approvals.json` only grows. Every sign-off date stays in it, with what it covered, even after a lesson goes back to placeholder. So:

- Changed words under a date that is already recorded are refused, by `pnpm content:versions` and by the content test, with "its words changed after the sign-off".
- A new sign-off needs a date later than the last one recorded for that lesson.
- A new sign-off is recorded only when `SIGN_OFF` names the lesson. A name with nothing new to record is refused, so a typo is never silent.
- A sign-off dated after today is refused, so a mistyped year cannot get into the record.
- Going back to words an earlier sign-off covered, with that sign-off's date, is fine: those words were signed off.
- A missing `approvals.json` stops `pnpm content:versions`. Restore it from git.
- A lesson with a recorded sign-off cannot be renamed or removed by the scripts: the build stops with "has sign-offs recorded but no file now". Whoever approves merges edits `approvals.json` by hand for that, with the reason in the pull request: for a rename, move the old key's dates under the new key (`lessons/<new id>.md`). The renamed lesson then needs a sign-off with a later date, because its id is part of what a sign-off covers.

If a clinician signs off on new words on the same day as an earlier sign-off of the same lesson, the build refuses. That rare case needs whoever approves merges to edit `approvals.json` by hand, which shows in the pull request. A pull request that removes or changes a line in that file needs a written reason.

### Before a final release

`pnpm content:release-check` lists every item caregivers can see that has no sign-off. A final release cannot pass while anything is on it (docs/runbook.md, section 27). No tag passes, a pre-release included, while the sign-off record does not match the content.

## Changing a lesson

Every lesson has a `version:` number. Research events say which version a caregiver saw (Block 10, ADR 0012), so a change to a lesson's words, pictures or screens needs a new number:

1. Make the change.
2. Raise `version:` by one.
3. Run `pnpm content:versions`. It records the new version and a fingerprint of the file in `content/lesson-versions.json`, and rewrites `packages/shared/src/content-index.generated.ts`, the list of lessons, checks and choices the server accepts research events for. Commit both.

If you forget step 2, the check fails with "changed but its version is still N", and `pnpm content:versions` refuses to record it. A version never goes down.

## The "When to call" card

It lives in `content/safety-card.json`. The emergency line there must stay exactly as it is. The app shows its own fixed copy of that line, and the check fails if the file's copy is changed. The `callToday` items follow the same `status`, `approvedBy` and `approvedOn` rules, and the same sign-off record in `content/approvals.json` (record it with `SIGN_OFF=safety-card.json pnpm content:versions`). A change to the card's items, or a new item, is a change after its sign-off.

## The "Baby crying?" coach and the lines on every lesson

These words live in the app's word list (`apps/web/src/strings/en.ts`), and their sign-off lives in `content/word-list-signoffs.json` (ADR 0019): one entry each for `baby-crying` and `every-lesson`, with the same `status`, `approvedBy` and `approvedOn` rules. Record a sign-off with `SIGN_OFF=word-list/baby-crying pnpm content:versions` (or `word-list/every-lesson`). Which words each sign-off covers is set in `apps/web/src/content/word-list-items.ts`, and the review pack shows exactly those, one per row. A new sentence or choice in the lesson frame (shown around every lesson) must be added by hand to the `every-lesson` group and to the pack. The review-pack test then checks the two match, but no test can see what the screens show, so a line left out of both is not caught. Changing one of those words after a sign-off is refused, as for a lesson.
