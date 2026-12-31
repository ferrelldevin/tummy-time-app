# Home to Devin's pick, and the log inside the Timer

At the review Devin picked a Home drawing: a small photo beside "Make it yours", two slim buttons, "Baby crying?" without "Try this", no round play button by Today, "Sign in" as a real button, and the red-tinted When to call card without the red phone circle. He also moved the log into the Timer. This chapter builds both, and fixes two things the review found on the Log: a "Saved" line that showed when nothing was saved, and three full-width buttons with the main one in the middle.

**Where this stands.** Draft pull request, on top of the header and bar (chapter 71). Checked with unit tests (axe included), lint, types and prettier. The browser tests were updated for the new words and sizes and run in GitHub's checks. Pictures by day and night at 360 wide are on the review board. Not tried on a real phone. Not published to the live demo.

## 1. What was built

| Place | Old | New | File |
| --- | --- | --- | --- |
| Make it yours | Big photo on top, title, two lines, button | Small square photo beside the title, one line and the button (Home only; the Lessons card keeps its photo on top) | `Home.tsx`, `styles.css` |
| Home's two tiles | 72 px tall, icon over the words | 48 px tall, icon at the start of the words; a long label wraps to a second line beside it | `Home.tsx`, `styles.css` |
| Baby crying tile | "Baby crying? Try this" | "Baby crying?"; screen readers still hear "Try this." after it | `Home.tsx`, `en.ts` |
| Tile before lesson 1a | Lock icon, "Timer opens after the first lesson" | Book icon, "Start the first lesson" | `Home.tsx`, `en.ts` |
| Today, signed out | A sentence with a link inside it | The sentence, then an outlined "Sign in or make an account" button | `Home.tsx` |
| Today heading | A round play button beside it | Just the heading | `Home.tsx` |
| When to call card | Red phone in a red circle | Soft red card, a red "!" with no circle | `Home.tsx`, `styles.css` |
| Timer screen | A "See your log" button | "Your log": the latest day, its sessions and minutes, its newest three times, "See every day". Empty: "No tummy time logged yet." and "Add a time" | `RecentLog.tsx`, `StartTummyTime.tsx` |
| Log screen buttons | "Finish the basics", "Start tummy time", "Add a time", all full width | "Start tummy time" first and filled; "Add a time" and "Finish the basics" smaller, in one row under it | `LogPage.tsx`, `styles.css` |
| "Saved" line | Shown whenever nothing was waiting, even on an empty log | Shown only when the last change this phone sent was taken by the server (not on open, not after a refusal) | `engine.ts`, `SyncStatusLine.tsx` |

## 2. Why this way

- **Make it yours takes less room.** Devin said the card "takes up a lot of space". A small photo beside the words keeps the photo he liked and frees the top of Home for the next lesson.
- **Slim tiles, words centred.** Two slim tiles side by side match the drawing. The icon sits inside the label, at the start of the first line, so "Start the first lesson" wraps to two short lines instead of stacking under the icon, and every line stays in the middle of its tile at any text size. 48 px is still over the 44 px tap minimum. The first pictures, with the icon as its own flex item, showed the tile growing to about 80 px; this is the fix.
- **"Try this" is still heard.** It made the tile two lines on small phones. A screen reader user gets it after the tile's words, so the link's name still starts with what is seen (WCAG 2.5.3).
- **"Start the first lesson" names the action.** "Timer opens after the first lesson" read like a locked button. The tile now says what tapping it does, with the same words as the button on the locked Timer screen. The lock stays on the Timer tab.
- **Sign in is a button.** Devin: it "just looks like a link". Outlined, so "Start tummy time" stays the one filled action on Home.
- **No play button by Today.** It only opened the timer, which the tile just above already does. Two controls for one place is one too many.
- **"!" and no red circle.** Devin liked the red tint, and said the red circle "looks like an end call button". The "!" is hidden from screen readers; the card's words carry the meaning.
- **The log lives in the Timer.** After a session, the parent sees it land in "Your log" right under the timer. The whole log (week chart, older days, delete and undo) is one tap away. Only the latest day shows, at most three times, so the timer stays the main thing on the screen.
- **"Saved" only when true.** "Saved" used to mean "nothing waiting". On an empty log or under a running timer that is not news, and it reads as if something was saved. Now the sync engine remembers, in memory only, whether the last change it sent was taken by the server. A change the server refuses for good also leaves the outbox, so an empty outbox alone does not prove a save. Nothing new is stored. "Saved on this phone" and "Can't reach the server" still show whenever they are true, because a parent needs to know those.
- **The sync line keeps its room.** It is a live region, always in the page, so a screen reader hears the words when they arrive. Its height stays reserved even when it is empty, so when "Saved on this phone" appears the timer button and the Undo button do not jump under the parent's finger.
- **Only Home's card changes.** The Lessons page uses the same set-up card with a different photo. The small layout is a modifier class, `setup-card--compact`, on Home alone, so Lessons keeps the photo on top that was already reviewed.
- **A warning the parent can act on.** A time the server refused shows a warning. On the Log it says to delete it and add it again. The Timer's short log has no Delete, so there it says to open See every day.
- **One filled button on the Log.** The main action comes first and looks like it. The other two are real buttons, but smaller, so the eye goes to Start.

## 3. The steps, in order, old -> new

### 3.1 Words (`apps/web/src/strings/en.ts`)

Old:

```ts
babyCrying: "Baby crying? Try this",
setUpBody: "Answer 4 quick questions. We will pick the lessons that fit your baby.",
seeLog: "See your log",
tile: "Timer opens after the first lesson",
tileHint: 'Go to the lesson "What Is Tummy Time?"',
```

New:

```ts
babyCrying: "Baby crying?",
babyCryingTry: "Try this.",
setUpBody: "4 quick questions to pick your lessons.",
yourLog: "Your log",
seeEveryDay: "See every day",
logEmpty: "No tummy time logged yet.",
tile: "Start the first lesson",
tileHint: 'The lesson is "What Is Tummy Time?". The timer opens after it',
```

### 3.2 Home (`apps/web/src/pages/Home.tsx`)

Today, old:

```tsx
<div className="section-head">
  <h2 id="today-title">{en.home.todayTitle}</h2>
  {timerOpen ? (
    <RouterLink to="/start-tummy-time" className="today-go" aria-label={en.home.startTummyTime}>
      <Icon name="play" filled />
    </RouterLink>
  ) : null}
</div>
...
<p>
  {en.home.todaySignedOut} <Link to="/welcome">{en.home.todaySignInLink}</Link>
</p>
```

New:

```tsx
<h2 id="today-title">{en.home.todayTitle}</h2>
...
<>
  <p>{en.home.todaySignedOut}</p>
  <Link to="/welcome" appearance="secondary" block>
    {en.home.todaySignInLink}
  </Link>
</>
```

When to call card, old -> new:

```tsx
<Icon name="phone" />
```

```tsx
{en.whenToCall.mark}
```

The mark is `"!"`, kept in `en.ts` with every other word on screen.

The tile before lesson 1a, old -> new:

```tsx
<Icon name="lock" />
```

```tsx
<Icon name="book" />
```

Baby crying tile's hidden words, old -> new:

```tsx
<span className="visually-hidden"> {en.home.babyCryingHint}</span>
```

```tsx
<span className="visually-hidden">{` ${en.home.babyCryingTry} ${en.home.babyCryingHint}`}</span>
```

The small photo asks for the small file, old -> new:

```tsx
<Illustration scene="welcome" className="setup-card__art" />
```

```tsx
<Illustration scene="welcome" className="setup-card__art" sizes="6.5rem" />
```

### 3.3 Home's styles (`apps/web/src/styles.css`, and the tiles in `Home.tsx`)

Tiles, old markup: the icon was the tile's own flex item, beside or over the label.

```tsx
<Icon name="clock" />
<span className="home-tile__label">{en.home.startTummyTime}</span>
```

New: the icon is inside the label, so it flows with the first line of words.

```tsx
<span className="home-tile__label">
  <Icon name="clock" />
  {en.home.startTummyTime}
</span>
```

Tiles, old CSS:

```css
.home-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
  min-height: 4.5rem;
  padding: var(--space-3);
}
```

New:

```css
.home-tile {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-height: 3rem;
  padding: var(--space-2) var(--space-3);
}
.home-tile__label > .icon {
  display: inline-block;
  width: 1.25rem;
  height: 1.25rem;
  margin-inline-end: var(--space-2);
  vertical-align: -0.25em;
}
```

Make it yours, old: the photo on top, full width, and the words under it.

```css
.setup-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
  padding: 0;
  overflow: hidden;
}
.setup-card > .stack {
  padding: 0 var(--space-4) var(--space-5);
}
.setup-card__art {
  aspect-ratio: 16 / 8;
}
```

New: a modifier class, used on Home only, puts the photo and the words side by side. They wrap, photo above words, only when the words would get less than 9 rem, which happens at very large text but never at 320 px.

```css
.setup-card--compact {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
}
.setup-card--compact > .stack {
  padding: 0;
  flex: 1 1 9rem;
  min-width: 0;
  gap: var(--space-1);
}
.setup-card--compact > .stack h2 {
  font-size: 1.15rem;
}
.setup-card--compact > .stack .btn {
  align-self: flex-start;
  margin-top: var(--space-1);
}
.setup-card--compact > .setup-card__art {
  flex: 0 0 6.5rem;
  width: 6.5rem;
  aspect-ratio: 1 / 1;
  border-radius: var(--radius-1);
  overflow: hidden;
}
```

When to call card, old: a plain card, and a red circle behind the phone.

```css
.call-card {
  background: var(--color-surface);
  box-shadow: var(--shadow-1);
}
.call-card__icon {
  background: var(--color-urgent);
  color: var(--color-on-urgent);
  box-shadow: none;
}
```

New: soft red, and the mark has no circle.

```css
.call-card {
  background: var(--color-danger-bg);
}
.call-card__icon {
  background: transparent;
  color: var(--color-danger);
  box-shadow: none;
  font-size: 1.5rem;
  font-weight: 900;
  line-height: 1;
}
.call-card > .icon {
  color: var(--color-danger);
}
```

The old `.today-go` rules were deleted.

### 3.4 The day grouping moves to its own file (`apps/web/src/pages/log/by-day.ts`)

`byDay` lived inside `LogPage.tsx`. The Timer needs it too, so it moved, unchanged, to `by-day.ts`. `LogPage.tsx` now imports it:

```ts
import { byDay } from "./by-day";
```

### 3.5 The log inside the Timer (`RecentLog.tsx`, `StartTummyTime.tsx`)

Old, in `StartTummyTime.tsx`:

```tsx
<Link to="/log" appearance="secondary">
  {t.seeLog}
</Link>
```

New:

```tsx
<RecentLog state={state} />
```

`RecentLog` takes the same sync state the timer already reads, so no new data is fetched. It groups the entries by day, takes the newest day, and shows up to `RECENT_MAX` (3) of its times, each a link to that time's detail page, then "See every day". With no entries it shows `logEmpty` and an "Add a time" link.

The styles give "Your log" clear room above the day's heading:

```css
.recent-log {
  display: grid;
  gap: var(--space-3);
  margin-top: var(--space-4);
}
.recent-log__day > h3 {
  margin: 0 0 var(--space-1);
  font-size: var(--font-size-lead);
}
```

### 3.6 "Saved" only when a save happened (`engine.ts`, `SyncStatusLine.tsx`)

The engine's state gets one more field, held in memory and never stored:

```ts
/** True when the last change this phone sent since sync started was taken by the server. */
sentThisVisit: boolean;
```

Old, in `refresh()`:

```ts
emit({ ready: true, entries: visible(all), pending, status: statusNow(pending) });
```

New:

```ts
emit({
  ready: true,
  entries: visible(all),
  pending,
  status: statusNow(pending),
  sentThisVisit: lastChangeSent,
});
```

`lastChangeSent` is set where the answer is known, in `flushOutbox`: `true` when the server took the change (or a delete found nothing left to delete), `false` when it refused it for good or the edit was dropped because the entry is gone.

```ts
if (result.ok) {
  await s.changeSent(change, result.data);
  lastChangeSent = true;
} else if (isPermanent(result.error)) {
  await s.changeRefused(change);
  lastChangeSent = false;
}
```

Old, in `SyncStatusLine.tsx`:

```tsx
{state.ready ? en.log.sync[state.status] : ""}
```

New:

```tsx
const words =
  !state.ready || (state.status === "saved" && !state.sentThisVisit)
    ? ""
    : en.log.sync[state.status];
...
<p role="status" className="sync-status" data-ready={state.ready ? "true" : undefined}>
  {words}
</p>
```

The line keeps its `min-height: 1.5em` when empty, so the screen does not move when words appear.

Many tests waited for "Saved" to know the log had loaded. They now wait for `data-ready` instead, through one helper, `src/test/sync-ready.ts`, and the browser tests wait for `.sync-status[data-ready="true"]`.

### 3.7 The Log's buttons (`LogPage.tsx`)

Old:

```tsx
{caregiver && !caregiver.basicsDone ? (
  <Link to="/new-caregiver/basics" state={{ from: "/log" }} appearance="secondary" block>
    {en.caregivers.finishBasics}
  </Link>
) : null}
<Link to="/start-tummy-time" appearance="primary" block large>
  {t.start}
</Link>
<Link to="/log/add" appearance="secondary" block>
  {t.add}
</Link>
```

New:

```tsx
<Link to="/start-tummy-time" appearance="primary" block large>
  {t.start}
</Link>
<div className="log-more">
  <Link to="/log/add" appearance="secondary">
    {t.add}
  </Link>
  {caregiver && !caregiver.basicsDone ? (
    <Link to="/new-caregiver/basics" state={{ from: "/log" }}>
      {en.caregivers.finishBasics}
    </Link>
  ) : null}
</div>
```

### 3.8 Tests

- `log/engine.test.ts`: new tests prove `sentThisVisit` is false on open and while a change waits, true once it is sent, and false again after the server refuses one.
- `pages/log/log.test.tsx`: the log inside the Timer with no times and with five (only the newest day, its newest three, and See every day), both with axe; the sync line says nothing on open, "Saved" after a save, and never "Saved" after a refusal; the Timer's short log shows the warning that points to See every day; the Log's button order.
- `pages/home/home-order.test.tsx`: the signed-out Sign in is an outlined button, not a link in the sentence; the When to call card's mark is the `whenToCall.mark` string with no icon.
- `pages/timer-lock.test.tsx`: the Baby crying tile's name still starts with "Baby crying?" and includes "Try this".
- Browser tests: "See your log" became "See every day"; Home's tiles are checked at 48 px, not 56; signing up waits for the sync line to be ready, and checks that it does not say "Saved".

### 3.9 Tidy-up after the first look at the pictures

The first real-Chrome pictures went to review, and eight small things came back.

**Lesson photos.** Lesson 1a showed the turtle drawing, and 1b and 1c showed the same mat photo. The turtle removal (PR 158) is merged into this branch, and 1b and 1c get their own photos, in `content/lessons/why-tummy-time.md` and `when-to-begin.md`. Each version number goes up by one, since its words changed.

```yaml
illustration: mat
```

```yaml
illustration: idea # why-tummy-time; when-to-begin uses lap
```

**Home's tiles sized to their words.** Old: two equal halves.

```css
grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
```

New: each column at least 9 rem, then as wide as its words need. Measured in Chrome at 360 wide, the "Start tummy time" tile needs 179 px and "Baby crying?" 141 px. With the 9 px gap that is 329 px of the row's 336, so "Start tummy time" fits on one line. At large text, two 9 rem columns no longer fit, so the tiles still stack.

```css
grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), auto));
```

**No week chart before the first time** (`TodayCard.tsx`). Old: the chart and "See your week" always showed. New:

```tsx
{state.entries.length > 0 ? (
  <>
    <WeekChart days={days} />
    <Link to="/log">{en.home.weekLink}</Link>
  </>
) : null}
```

**"Saved" beside "Your log", not above the timer.** The timer's own message already says "Saved 5 minutes of tummy time", so a "Saved" line above it said the same thing twice, and when empty it left a hole. `SyncStatusLine` takes two new options, `showSaved` and `inline`, and the Timer uses it in RecentLog's heading row:

```tsx
<div className="recent-log__head">
  <h2 id="recent-log-title">{t.yourLog}</h2>
  <SyncStatusLine state={state} showSaved={false} inline />
</div>
```

There it shows only "Saved on this phone" or "Can't reach the server", and holds no space when it has nothing to say. The Log screen keeps its line at the top.

**Log rows on one line.** The time is a link with a 45 px line box for its tap target. Centring the row put its words lower than "By Sam". Old -> new in `.log-entry`:

```css
align-items: center;
```

```css
align-items: baseline;
```

**"Baby crying?" on the running timer** matches Home. "Try this." is still heard by screen readers:

```tsx
{en.home.babyCrying}
<span className="visually-hidden">{` ${en.home.babyCryingTry}`}</span>
```

**Under a minute in the week chart.** A day with 40 seconds showed "0" over a filled bar. Old:

```tsx
{d.seconds > 0 ? String(Math.round(d.seconds / 60)) : ""}
```

New: `"<1"` (`en.week.underOne`) under a minute. Screen readers still hear the real length from the bar's hidden words.

```tsx
{d.seconds <= 0
  ? ""
  : d.seconds < 60
    ? en.week.underOne
    : String(Math.round(d.seconds / 60))}
```

New tests cover each one: no chart before the first time, "<1" in the chart, no "Saved" under the timer's message, and the Timer's sync line beside "Your log".

### 3.10 "Saved" on the Log only after a wait

After Add a time, the Log showed "Saved" at the top and "Saved. Every minute counts." under it: the same news twice. The top line now speaks only for a time that had to wait on the phone (offline, or the server out of reach) and has now gone through. That is the one moment a parent has no other sign that it got there.

The engine's field changes meaning and name. Old:

```ts
sentThisVisit: boolean; // the last change this phone sent was taken
```

New:

```ts
savedAfterWaiting: boolean; // a change waited on this phone and has now been taken
```

Two flags in `engine.ts` track it, both in memory only. Only a failed send sets `waited`, in `flushOutbox` (a failed pull with nothing to send is no wait):

```ts
} else {
  const step = failed(result.error);
  if (step === "retry") waited = true;
  return step;
}
```

Any failure clears an earlier "Saved", in `failed()`, so it can't come back when the server is reachable again:

```ts
unreachable = true;
savedAfterWaiting = false;
return "retry";
```

So does opening the log with changes already waiting from before (the app closed offline), in `refresh()`:

```ts
if (!state.ready && pending > 0) waited = true;
```

A success copies it, and an empty outbox ends the wait:

```ts
// old
lastChangeSent = true;
// new
savedAfterWaiting = waited;
```

```ts
if (change === undefined) {
  waited = false;
  return "done";
}
```

A refusal still sets `savedAfterWaiting = false`, so a refused time never reads as "Saved".

The browser tests used "Saved" to know a straight-through time had reached the server. They now wait for the sync line's count of waiting changes, through one helper:

```ts
export async function nothingWaiting(page: Page): Promise<void> {
  await expect(page.locator('.sync-status[data-pending="0"]').first()).toBeAttached();
  // A change the server refused also leaves the outbox: make sure none was refused.
  await expect(page.getByText(/could not be saved/)).toHaveCount(0);
}
```

`SyncStatusLine` gains `data-pending={state.ready ? String(state.pending) : undefined}` for this. The offline tests still expect "Saved" once the phone is back online.

## 4. Build it yourself, and run it

Runs in: a terminal, in the repo folder

```bash
pnpm build:shared
pnpm --filter @tummy/web test
pnpm --filter @tummy/web lint
pnpm dev
```

Open the app at 360 wide. Signed out, Home shows the small photo card, two slim tiles and a Sign in button under Today. Finish lesson 1a, sign in, open the Timer: "Your log" says nothing is logged yet, and no "Saved" line shows. Time a short session and stop it: it appears under "Your log" with no extra "Saved" line. On the Log, turn the network off in the browser's developer tools, add a time, turn it back on: "Saved" shows at the top once it gets through. Turn on dark mode and look again.

## 5. To take it back

Revert this pull request. Nothing stored changes, so no data needs moving.

## 6. Left open

- "Baby crying?" and When to call wording still wait for the client and a clinician.
- The locked Timer screen keeps its old look until Devin picks one.
- Baby profiles come next, in their own pull requests, data map first.
