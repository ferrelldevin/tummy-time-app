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
- A new column, `tummy_logs.baby_id`, may be empty. It points at `babies.id` and is emptied if that baby is deleted, so a time is never lost over a baby. The same pattern as `caregiver_id` (ADR 0015).
- **One icon per showing baby in a family.** A partial unique index on `(account_id, icon) WHERE hidden_at IS NULL` holds this in the database, so color is never the only way to tell two babies apart. A hidden baby frees its icon.
- **At most 12 showing babies per family** (`BABIES_SHOWING_MAX`, equal to the number of icons). The API counts under the family's row lock, like the 20-helper limit; no real family should meet it.
- The API checks on every write that a time's baby belongs to the same family, in `src/db/account-scope.ts` (the next pull request). Another family's baby ID gets the same answer as a deleted one, so it says nothing about that family.

### One place for the icon set
- The allowed words are two lists in `packages/shared/src/babies.ts`: `BABY_ICONS` and `BABY_COLORS`. The API validates against them, the phone syncs them, and the screens map each word to a picture.
- The database checks only the **shape** of a word (1 to 20 lowercase letters), not the list. So the icon set can be swapped by changing that one list and the pictures, with no migration, while the app holds no real families.
- The set today is **"Solid animals"** (With Icons, MIT): bear, bunny, cat, dog, elephant, fish, fox, frog, penguin, snail, squirrel, whale. It is the pick on the review board, which is still open. The plan's first list (rabbit, cat, dog, fish, bird, cow, horse, leaf, flower, sun, tree, sailboat) was a stand-in until the icons were drawn.
- Left out on purpose: butterfly, star, cloud, angel, heart, rainbow, footprints, empty clothes or strollers, bottles and pacifiers. Some families read them as a sign of a lost twin or triplet, or of tube feeding.
- Colors: sage, sun, teal, lilac, clay, sky. The first two offered are never pink or blue. The shades are set, and contrast-checked day and night, with the screens.

### On the phone
- The family's babies (ID, icon, color, order, hidden or not) sit in the existing `meta` store, and each entry gains a baby ID. **The phone database version does not go up**: an older build cannot open a newer database, so a rollback would break the log (as in ADR 0016).
- Each baby has its own "Getting started" answers (ranges only, as today) with the week they were given, so the age range can move on. The baby picked last is kept too. These stay on the phone, as today: they include oxygen and feeding tubes, and the app promises "Your answers stay on this phone."
- Phones will **ignore unknown fields in answers** before the server adds `babyId` to them, so an older open app keeps syncing. Requests stay strict.

### Never
- Names, birth dates, photos, "twin" or "triplet", or anything that ties a baby to the study. No study event carries a baby ID, and `babies` is never joined to the study tables.
- Ranking or comparing babies. Totals are per baby or "Everyone"; never one sum that reads 10 minutes each as 20.
- Asking why a family hid a baby.

## Alternatives considered
- **A name or nickname per baby.** Rejected: personal information the client asked us not to keep, and a name is the first thing a family would type.
- **Babies on the phone only.** Rejected: the other parent's phone could never show whose time it was.
- **One entry for two babies timed together.** Rejected: one baby can stop early, and each baby's total must be right. Two babies timed together save as two entries.
- **The icon list as a database check.** Rejected for now: swapping the set would then need a migration. Worth adding once the set is final and real families exist.
- **Color alone to tell babies apart.** Rejected: fails in gray and for color-blind parents.

## Consequences
- Good: each baby's times and plan stay apart; a family with one baby sees almost no change and answers no new question.
- Cost: one more table and column. Mitigations: no personal field; deleted with the family; the data map lists both, and its test fails the build on any difference.
- If the icon set changes after launch, stored words need a mapping from old to new. Before launch, nothing to move.
- The server cannot yet tell a hidden baby's times from a showing one's in a report; there is no report.

## Built in four draft pull requests
1. Data map, this record, the shared lists, and the `babies` table and `tummy_logs.baby_id` column (migration 0004). The data map test compares the live database with the map both ways, so the table ships with the map.
2. Server and demo server: routes, the family check, the limit, and phones ignoring unknown fields.
3. Phone: sync (babies before times), old entries, joining a family.
4. Screens, after Devin picks the profile button and the icon set. The privacy page's new lines ship here, when they become true.
