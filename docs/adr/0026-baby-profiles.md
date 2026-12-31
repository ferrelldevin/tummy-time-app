# 0026: Baby profiles: an icon and a color per baby, and which baby each time was for

Status: Proposed (Dec 31, 2026). Devin approved the stored items on 30 Dec 2026: the icon, the color and which baby each time belongs to (3:34 PM), and the time a baby was hidden, the week the setup answers were given, and the setup answers once per baby with the baby picked last (3:39 PM). Accepted when the pull request that adds this record merges. Builds on ADRs 0005, 0013, 0015 and 0016.

## Context
- The log is per family and per grown-up (ADR 0015). It has no idea of a baby. A family with twins or triplets would see one total that mixes the babies, and one plan for babies who were born at different ages or need different lessons.
- On 30 Dec 2026, Devin asked for the profile button to show "the baby that they're logging for", and named twins and triplets.
- The client asked for no personal information. A baby's name, birth date or photo would be personal information. Devin turned down even a photo kept only on the phone (30 Dec, 3:35 PM).
- The app has no real families yet. Adding a baby to each time now costs a column. Adding it after launch would mean sorting every family's old times by hand.

## Decision

### On the server
- A new table, `babies`: an ID made on the phone, the family, an **icon word**, a **color word**, when it was hidden, and when it was made. Nothing else.
- A new column, `tummy_logs.baby_id`, may be empty. A key on `(account_id, baby_id)` points at `babies (account_id, id)`, so **the database itself refuses a time that points at another family's baby**. An empty `baby_id` skips the check, so old times still work.
- **A baby with times cannot be deleted** (the key is `NO ACTION`), and a deleted time still counts: it stays as a marked row so phones that were offline hear of it. So the delete route, under the account lock that time writes take, does one write per time that **marks it deleted and clears `baby_id`** with a new `rev`, so every phone hears of it, and only then deletes the baby row. A silent `ON DELETE SET NULL` was rejected: it would change rows without a new `rev`, and other phones would keep pointing at a baby that is gone. `NO ACTION` is checked at the end of the statement, so deleting a whole family still works.
- **One icon per showing baby in a family.** A partial unique index on `(account_id, icon) WHERE hidden_at IS NULL` holds this in the database, so color is never the only way to tell two babies apart. A hidden baby frees its icon.
- `babies` has no `rev` or `updated_at`: a family has 12 showing babies and 40 in all at most, so phones fetch the whole list on each sync, and a hide or a delete reaches every phone that way. No more stored fields.
- **At most 12 showing babies per family** (`BABIES_SHOWING_MAX`, equal to the number of icons). The API counts under the family's row lock, like the 20-helper limit; no real family should meet it.
- The API also checks on every write that a time's baby belongs to the same family, in `src/db/account-scope.ts` (the next pull request). Another family's baby ID gets the same answer as a deleted one: the time is kept with no baby, so it says nothing about that family and is never lost. The check runs inside the account lock that deleting a baby also takes, so a baby cannot be deleted between the check and the write.

### One place for the icon set
- The allowed words are two lists in `packages/shared/src/babies.ts`: `BABY_ICONS` and `BABY_COLORS`. The API validates against them, the phone syncs them, the screens map each word to a picture, and the database checks the same lists (as it does for every other fixed choice), so a name can never sit in these columns.
- Swapping the icon set is one list change and the pictures, then `pnpm --filter @tummy/api db:generate` writes the migration for the new check. Before launch there is no data to move.
- **The set waits on Devin's pick** on the review board. Until then the words are the recommended set, "Solid animals" (With Icons, MIT): bear, bunny, cat, dog, elephant, fish, fox, frog, penguin, snail, squirrel, whale. The plan named another list of 12 from Phosphor, the icon set the app already uses (rabbit, cat, dog, fish, bird, cow, horse, leaf, flower, sun, tree, sailboat). The icon comparison drew five sets, and either list is one edit away.
- Left out on purpose: butterfly, star, cloud, angel, heart, rainbow, footprints, empty clothes or strollers, bottles and pacifiers. Some families read them as a sign of a lost twin or triplet, or of tube feeding.
- Colors: sage, sun, teal, lilac, clay, sky. The first two offered are never pink or blue. The shades are set, and contrast-checked day and night, with the screens.

### On the phone
- The family's babies (ID, icon, color, order, hidden or not) sit in the existing `meta` store, and each entry gains a baby ID. **The phone database version does not go up**: an older build cannot open a newer database, so a rollback would break the log (as in ADR 0016).
- Each baby has its own "Getting started" answers (ranges only, as today) with the week they were given, so the age range can move on. The baby picked last is kept too. These stay on the phone, as today: they include oxygen and feeding tubes, and the app promises "Your answers stay on this phone."
- Phones **ignore unknown fields in log answers** (part 1), one step before the server adds `babyId` to them (part 2). So an open older app keeps syncing, and rolling part 2 back lands on a phone that already reads loosely. Requests stay strict.

### Never
- Names, birth dates, photos (the data map's older phone row that allowed a typed baby name, never built, is removed in this change), "twin" or "triplet", or anything that ties a baby to the study. No study event carries a baby ID, and `babies` is never joined to the study tables.
- Ranking or comparing babies. Totals are per baby or "Everyone"; never one sum that reads 10 minutes each as 20.
- Asking why a family hid a baby.

## Alternatives considered
- **A name or nickname per baby.** Rejected: personal information the client asked us not to keep, and a name is the first thing a family would type.
- **Babies on the phone only.** Rejected: the other parent's phone could never show whose time it was.
- **One entry for two babies timed together.** Rejected: one baby can stop early, and each baby's total must be right. Two babies timed together save as two entries.
- **Only the shape of a word as the database check** (lowercase letters). Rejected after review: it would accept a baby's name in the icon column, and every other fixed choice here has a list check. The migration a swap needs is generated.
- **`ON DELETE SET NULL` on `baby_id`.** Rejected after review: rows would change without a new `rev`, so other phones would never hear of it.
- **Color alone to tell babies apart.** Rejected: fails in gray and for color-blind parents.

## Consequences
- Good: each baby's times and plan stay apart; a family with one baby sees almost no change and answers no new question.
- Cost: one more table and column. Mitigations: no personal field; deleted with the family; the data map lists both, and its test fails the build on any difference.
- If the icon set changes after launch, stored words need a mapping from old to new, in the same migration. Before launch, nothing to move.
- The migration adds a key to `tummy_logs`, which checks every row while holding locks. Fine with no live data; on a live database it would be added `NOT VALID` and then validated.
- The server cannot yet tell a hidden baby's times from a showing one's in a report; there is no report.

## Built in four draft pull requests
1. Data map, this record, the shared lists, and the `babies` table and `tummy_logs.baby_id` column (migration 0004). The data map test compares the live database with the map both ways, so the table ships with the map. The phone also starts reading log answers loosely here.
2. Server and demo server: routes, the family check, the limit.
3. Phone: sync (babies before times), old entries, joining a family.
4. Screens, built with the profile button Devin chose on Dec 30 and the swappable icon list. The privacy page's lines about the phone and about hiding or deleting a baby ship here, when they become true. The two server lines (a baby's icon and color; which baby each time was for) ship in part 1, because a test fails the build when a server table has no line on the privacy page.

## As built
- Part 1 (data map, table, column, shared lists, privacy page's two server lines): draft PR 161.
- Part 2 (routes, the baby on each time, demo server): `GET /api/babies`, `PUT /api/babies/:id`, `POST /api/babies/:id/hide` and `/show`, `DELETE /api/babies/:id`. Errors `too_many_babies` (400) and `icon_taken` (409). A family also holds at most 40 baby rows in all (`BABIES_MAX`), hidden ones counted, so adding and hiding cannot fill the table. A change to a baby is a PUT with `If-Match: *`, as ADR 0016 does for times: it only changes a baby the family has and answers 412 otherwise, so a change sent late from an offline phone can never bring back a deleted baby. A plain PUT adds.
- Part 3 (phone): the babies list in the `meta` store, read whole before the times each sync (a 404 from an older server means none); the baby on each entry; an edit sends `babyId` only when it changed; a create carries it when there is or was a baby (a clear sends null); Undo carries it, sending null when the family has babies; the babies never stop the times from syncing (a 404 drops the kept list, an unreadable answer keeps it); the phone reads icon and color as plain words so a newer icon set never stops an older phone; a queued baby change survives a later edit; baby calls go straight to the server and the list is read again after each. The per-baby "Getting started" answers and the joining prompt move to part 4, with the screens that ask them.
- Part 4 (screens), first half: the round button shows the picked baby and opens "Who is this for?" (switch, add, Your babies, Your account); Add a baby and Change this baby (12 icons with their words, 6 colors, a taken icon not offered); Your babies (Change for everyone; Stop showing, Show again and Delete, which asks first, for the manager only); the baby chips on the timer, Add a time and Change a time (Change a time can move a time off a hidden baby or leave an old time with no baby); the log's "Show times for" filter, where Everyone shows a total per baby and never one sum; Home's line per baby; "Whose are the earlier times?" once, right after a second baby is added, with nothing stored about the answer. The baby picked last is kept in `tummy-plan` (`pickedBabyId`), as the data map allows. The icons are With Icons' "Solid animals" (MIT) in one file, `apps/web/src/babies/icons.ts`; an unknown icon word draws a neutral dot. Each color has a circle and an icon token, day and night, checked in `tokens.test.ts`. The header button is loaded after the first screen, so the log code stays out of the first load.
- Part 4, second half: each baby's "Getting started" answers are kept on the phone in `tummy-plan` (`babyAnswers`, by the baby's ID), with the week they were given as that week's Monday; answers that belong to no baby yet stay as before (`profile`, now with `profileWeek`). The corrected age moves on by the whole weeks since. The lesson plan uses every set of answers on the phone (a lesson that fits any baby is in it); Home's age line is the picked baby's; Your plan shows one age line per baby, and "Answer 4 questions for Bear" for a baby with none. Adding a baby when another has answers opens "Getting started for Bear", which asks "Same age and just as early?" first: yes copies those two answers and their week, leaving 2 questions. A family with one baby takes the phone's own answers with nothing to ask; with two or more, Home asks once "Whose are your Getting started answers?" (pick a baby, "A new baby", or "Not now" for this visit). Answers with no week (from before it was kept) get "Is Fox still 2 to 4 months?" once. A deleted baby's answers leave the phone; a hidden baby keeps them, and an empty list of babies from the server (as after a rollback of part 2) never removes any. "Whose are your answers?" offers only babies with no answers yet, so a baby's own answers are never replaced; when every baby has some, the old ones can be removed. "Not now" holds for the visit. Changing only the topics or how it is going keeps the week the age was given. The study's pathway event, when the study is on, carries the tags of the one plan for every baby, and is sent only when that plan changes, so the number of events never shows how many babies a family has. Nothing here is sent to the server. Still to build: a lesson picked for one baby showing that baby's icon. Timing two babies at once waits on the client.
