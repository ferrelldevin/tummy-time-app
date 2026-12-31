# Baby profiles, part 4: the baby button, picking a baby, and never one sum

Parts 1 to 3 gave the server and the phone babies and a baby on each tummy time. This part draws them. The round button at the top right shows the picked baby. A tap opens "Who is this for?". The timer, Add a time and Change a time ask which baby when a family shows two or more. The log and Home show each baby's times on their own, and never add two babies together.

**Where this stands.** Draft pull request on top of part 3, built on the new Home, Timer and header (PRs 159 and 160). Checked with the web unit tests (13 new), axe on the new screens, types, lint, formatting, and pictures in real Chrome with one, two and three babies, day and night. Not tried on a real phone.

## 1. What was built

| Item | Where |
|---|---|
| The 12 animal drawings (With Icons, "Solid animals", MIT), path data only, in one swappable file | `apps/web/src/babies/icons.ts` |
| A baby's picture: icon in the baby's color on a soft circle | `apps/web/src/babies/BabyAvatar.tsx` |
| Six baby colors, a circle and an icon token each, day and night | `apps/web/src/design/tokens.css`, checked in `tokens.test.ts` |
| The round button with the baby, and "Who is this for?" | `apps/web/src/babies/HeaderBabyButton.tsx`, `components/AppShell.tsx` |
| The baby chips ("This time is for", "Show times for") | `apps/web/src/babies/BabyPicker.tsx` |
| The picked baby, kept on this phone | `apps/web/src/plan/store.ts` (`pickedBabyId`), `babies/useBabies.ts` |
| Add a baby, Change this baby, "Whose are the earlier times?" | `apps/web/src/pages/babies/BabyLook.tsx` |
| Your babies (one row per baby; Stop showing and Delete at the foot of Change this baby; Show again for hidden babies) | `apps/web/src/pages/babies/YourBabies.tsx` |
| The timer, Add a time, Change a time, the log, Home, a time's own page | `pages/log/*`, `pages/caregivers/WhoIsLogging.tsx` |
| Privacy page lines (the picked baby; removing a baby) | `apps/web/src/strings/en.ts` |
| Tests | `apps/web/src/babies/babies-screens.test.tsx` and updated header tests |

## 2. Why this way

**Color is never the only clue.** Every picture sits beside its word ("Fox"). An icon another showing baby has is not offered, so two babies never look the same. The icon on its circle is held to 4.5 to 1, like text, and to 3 to 1 on the card, in both themes.

**Never one sum over babies.** Ten minutes each must not read as twenty. The log's "Everyone" view shows one total per baby under each day, and one for times with no baby. The week chart only ever shows one baby. Home shows one line per baby.

**One baby means almost no change.** With one baby showing, no screen asks which baby, and a time with no baby counts as that baby's. The timer still saves the baby's ID, so nothing is left to sort out if a second baby comes later.

**The picked baby is the one place the choice lives.** The round button, the timer's chips and the Timer's short log all read and set `pickedBabyId`. Switch on the timer and the header follows. The timer reads the pick at Stop, so a switch while the clock runs saves for the new pick.

**"Whose are the earlier times?" stores nothing.** It is asked once, right after the second baby is added, on the same screen. "They are Fox's" gives each untagged time to the first baby as an ordinary edit, so every phone hears of it and it waits in the outbox offline. "Not sure" leaves them; each one then says "No baby picked. Tap to choose." in the log. Asking at that moment means no new stored field for "already asked".

**The header stays light.** The baby button needs the log's copy of the babies, and the log code loads on its own. So the button is loaded after the first screen, and until it arrives the header shows the filled person that leads to the account.

**Only the manager can hide or delete.** The server already holds this (part 2). The screen hides those buttons from a helper and says why, so nobody taps a button that will be refused. Stop showing and Delete sit at the foot of Change this baby, not on the list: the first pictures showed three buttons per baby wrapping onto two lines, so the list is now one quiet row per baby.

## 3. The steps, in order

### 3.1 The drawings

The With Icons SVG files carry a large signed metadata block. Only the `d` of each path is kept, with its fill rule:

```ts
export const BABY_ICON_PATHS: Readonly<Record<string, readonly IconPath[]>> = {
  bear: [{ evenOdd: true, d: "m5.52 3.84l-.8.25 …" }],
  …
};
```

A test checks that every word in `BABY_ICONS` has a drawing and a word, and that the path data holds nothing but path commands.

### 3.2 The header button

Old (`components/AppShell.tsx`):

```tsx
<RouterLink to={status === "signedIn" ? "/account" : "/sign-in"} className="app-header__account" …>
  <Icon name="user" size={22} filled={status === "signedIn"} />
</RouterLink>
```

New:

```tsx
{status === "signedIn" ? (
  <Suspense fallback={<AccountLink current={here("/account")} />}>
    <HeaderBabyButton current={here("/account") === "page"} />
  </Suspense>
) : (
  <RouterLink to="/sign-in" className="app-header__account" …>
    <Icon name="user" size={22} />
  </RouterLink>
)}
```

`HeaderBabyButton` is a real `<button aria-haspopup="dialog">` named "Fox. Switch baby or open your account". It opens the app's `Dialog` with a new `variant="sheet"`, which rises from the bottom on a phone.

### 3.3 The picked baby

Old (`plan/store.ts`):

```ts
const EMPTY: PlanState = { profile: null, done: [], activities: {} };
```

New:

```ts
const EMPTY: PlanState = { profile: null, done: [], activities: {}, pickedBabyId: null };
```

`readBabyId` keeps only a UUID, and `planStore.pickBaby(id)` writes it. `pickedFrom(babies, id)` answers the picked baby while it shows, else the first baby showing.

### 3.4 The timer

Old:

```ts
await sync.add({ startedAt, durationSeconds: total });
setMessage(fill(t.saved, { time: lengthText(total) }));
```

New:

```ts
const baby = babies.picked;
await sync.add({ startedAt, durationSeconds: total, babyId: baby?.id ?? null });
setMessage(babies.many && baby
  ? fill(t.savedFor, { time: lengthText(total), baby: babyWord(baby) })
  : fill(t.saved, { time: lengthText(total) }));
```

With two or more babies the chips sit above the clock, and the short log under the timer shows the picked baby's times only.

### 3.5 Add a time and Change a time

`TimeForm` takes an optional `baby` prop. With it, the chips are drawn and the body carries `babyId`. Change a time sends the baby only when it changed:

```ts
const { babyId, ...rest } = body;
await sync.update(entry.id, askBaby && babyId !== (entry.babyId ?? null) ? body : rest);
```

### 3.6 The log and Home

`timesFor(entries, babies, babyId)` answers the times that count for one baby, using the one-baby rule from part 3. The log filters with it; in the Everyone view `DayTotalsByBaby` writes one total per baby. Home's Today card writes one line per baby, in the order they were added.

### 3.7 The bug the tests found

The first "Whose are the earlier times?" read the log sync with its own hook. A quick tap, before the hook had loaded, did nothing at all. The screen that adds the baby already holds the running sync, so it now hands it down.

## 4. How to build it yourself

1. Copy only the path data of each drawing into one file keyed by your icon words, and test that every word has one.
2. Give each color a circle token and an icon token, day and night, and test the contrast pairs.
3. Keep the picked baby in one store; read it at the moment of saving.
4. Filter times through one function before any sum, so a sum can never span two babies.
5. Ask "whose are the earlier times" at the moment it becomes a question, so you never need to store that you asked.

## 5. How to run it

```bash
pnpm install
pnpm build:shared
pnpm --filter @tummy/web test
pnpm --filter @tummy/web dev   # then sign in on the demo and add a second baby from the round button
```

Written with AI assistance and reviewed by Devin Ferrell.
