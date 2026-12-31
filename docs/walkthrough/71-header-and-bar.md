# The header and the bar: "Worried?" at the top, three tabs below

At the review Devin picked a new frame for every screen. The header row becomes the logo, "Worried?" in soft red words, and a round account button. The bottom bar drops from five tabs to three: Home, Timer, Lessons. The log now lives inside the Timer, and the Timer tab shows a small lock until the first lesson is done.

**Where this stands.** Draft pull request. Checked with unit tests (axe included), lint, types and prettier. The browser tests were rewritten for the new frame and run in GitHub's checks. Pictures by day and night at 360 wide are on the review board. Not tried on a real phone. Not published to the live demo.

## 1. What was built

| Place | Old | New | File |
|---|---|---|---|
| Header, right side | "Draft" badge, then a "Sign in" or "Account" text link | "Worried?" (soft red, goes to When to call), then a round button with a person icon | `apps/web/src/components/AppShell.tsx` |
| Bottom bar | Home, Lessons, Timer, Log, and a red "When to call" chip | Home, Timer, Lessons, all the same width | `apps/web/src/components/BottomBar.tsx` |
| Timer tab before lesson 1a | No sign | A small lock badge; screen readers hear "Timer, opens after the first lesson" | `BottomBar.tsx`, `apps/web/src/plan/timer-lock.ts` |
| Log screen | Its own tab | Still at `/log`; the Timer tab shows as current there | `BottomBar.tsx` |
| "Draft" badge | In the header on every screen | At the foot of Home, opening upward; same popover | `apps/web/src/pages/Home.tsx` |
| Words | `nav.log` | `nav.timerLocked`, `header.worried`, `header.worriedHint` | `apps/web/src/strings/en.ts` |
| Icon | None for the account | Phosphor `user`, regular and fill | `apps/web/src/components/Icon.tsx` |

## 2. Why this way

- **"Worried?" on every screen.** A parent who is scared looks at the top of the screen first. Words read faster than a phone icon, and a red phone looked like a call button that dials 911, which it does not. The word is a placeholder until the client and a clinician sign off, like the When to call wording.
- **The link's name starts with what is seen.** Voice control users say what they see ("tap Worried"). The hidden words " When to call" come after, so a screen reader also hears where it goes (WCAG 2.5.3, Label in Name).
- **Three tabs.** Five tabs at 360 wide left each one cramped, and the red chip pulled the eye off balance. The log is something you open after a timer session, so it sits inside Timer.
- **A lock, not a hidden tab.** Hiding the Timer would make the bar jump after lesson 1a. The lock tells a parent the timer exists and what opens it. It is `aria-hidden`; its meaning is in `aria-describedby`, so the tab's name stays "Timer".
- **The lock stays when icons hide.** On a phone turned sideways, or at very large text, the bar hides its icons to save height. The lock is kept beside the word, because it carries meaning the word does not.
- **The badge moved to Home.** With "Worried?" and the round button, a third pill did not fit at 360 wide. At the foot of Home, not the top, so the next lesson stays the first thing a parent sees and the first keyboard stop.
- **The round button goes to sign-in or the account.** There is no Settings screen yet. When one exists, this button is where it opens from.

## 3. The steps, in order, old -> new

### 3.1 Words (`apps/web/src/strings/en.ts`)

Old:
```ts
nav: {
  label: "Main",
  home: "Home",
  lessons: "Lessons",
  timer: "Timer",
  log: "Log",
  whenToCall: "When to call",
},
```

New:
```ts
nav: {
  label: "Main",
  home: "Home",
  lessons: "Lessons",
  timer: "Timer",
  timerLocked: "opens after the first lesson",
  whenToCall: "When to call",
},
header: {
  worried: "Worried?",
  worriedHint: "When to call",
},
```

### 3.2 The header row (`apps/web/src/components/AppShell.tsx`)

Old:
```tsx
<div className="app-header__end">
  <DraftBadgeSlot />
  {status === "signedIn" ? (
    <Link to="/account" className="app-header__link">{en.account.headerAccount}</Link>
  ) : (
    <Link to="/sign-in" className="app-header__link">{en.account.headerSignIn}</Link>
  )}
</div>
```

New:
```tsx
<div className="app-header__end">
  <RouterLink to="/when-to-call" className="app-header__worried">
    {en.header.worried}
    <span className="visually-hidden"> {en.header.worriedHint}</span>
  </RouterLink>
  <RouterLink
    to={status === "signedIn" ? "/account" : "/sign-in"}
    className="app-header__account"
    aria-label={status === "signedIn" ? en.account.headerAccount : en.account.headerSignIn}
  >
    <Icon name="user" size={22} />
  </RouterLink>
</div>
```

### 3.3 The bar (`apps/web/src/components/BottomBar.tsx`)

Old: five entries in `NavLink`s, which mark a tab current only on its own path. "When to call" was drawn as a red chip.
```tsx
const items = [
  { to: "/", label: en.nav.home, end: true, icon: "home" },
  { to: "/lessons", label: en.nav.lessons, end: false, icon: "book" },
  { to: "/start-tummy-time", label: en.nav.timer, end: false, icon: "timer" },
  { to: "/log", label: en.nav.log, end: false, icon: "log" },
  { to: "/when-to-call", label: en.nav.whenToCall, end: false, icon: "phone", urgent: true },
];
```

New: three entries. Each says which paths it owns, so Timer stays marked on every `/log` screen. A plain `RouterLink` with `aria-current` replaces `NavLink`, because `NavLink` can only match its own path.
```tsx
const under = (base: string) => (path: string) => path === base || path.startsWith(`${base}/`);

const tabs = [
  { to: "/", label: en.nav.home, icon: "home", owns: (path) => path === "/" },
  {
    to: "/start-tummy-time",
    label: en.nav.timer,
    icon: "timer",
    owns: (path) => under("/start-tummy-time")(path) || under("/log")(path),
  },
  { to: "/lessons", label: en.nav.lessons, icon: "book", owns: under("/lessons") },
];
```

Inside each tab, while the timer waits for lesson 1a (`useTimerOpen()` from `plan/timer-lock.ts`):
```tsx
<RouterLink
  to={tab.to}
  className="bar-item"
  aria-current={here ? "page" : undefined}
  aria-describedby={locked ? "timer-tab-lock" : undefined}
>
  <span className="bar-item__icon">
    <Icon name={tab.icon} size={24} filled={here} />
    {locked ? (
      <span className="bar-item__lock" aria-hidden="true">
        <Icon name="lock" size={12} filled />
      </span>
    ) : null}
  </span>
  <span className="bar-item__label">{tab.label}</span>
</RouterLink>
{locked ? <span id="timer-tab-lock" className="visually-hidden">{en.nav.timerLocked}</span> : null}
```

### 3.4 Styles (`apps/web/src/styles.css`)

Old: `.app-header__link` (the text link) and every `.bar-item--call` rule (the red chip, its short-screen and large-text versions).

New:
```css
.app-header__worried {
  display: inline-flex;
  align-items: center;
  min-height: var(--target-min);
  padding: 0 var(--space-4);
  border: 1px solid transparent; /* shows as a border in Windows contrast themes */
  border-radius: var(--radius-1);
  background: var(--color-danger-bg);
  color: var(--color-danger); /* 6.37:1 by day, 7.7:1 at night */
  font-weight: 800;
  white-space: nowrap;
}
.app-header__account { /* a 45 px circle, primary ring, person icon */ }
.bottom-bar li { flex: 1 1 0; } /* three equal tabs */
.bar-item__lock { position: absolute; top: -4px; right: -9px; /* 18 px dot */ }
```

And inside the large-text and short-screen blocks, where the icons hide, the lock stays:
```css
.bar-item__icon:has(.bar-item__lock) { display: grid; width: auto; height: auto; }
.bar-item__icon:has(.bar-item__lock) > .icon { display: none; }
.bar-item__lock { position: static; }
.bar-item:has(.bar-item__lock) { flex-direction: row; gap: var(--space-1); }
```

### 3.5 The Draft badge (`apps/web/src/pages/Home.tsx`)

Old: no badge on Home; it was in the header.

New, at the foot of Home:
```tsx
<div className="home-draft">
  <DraftBadgeSlot />
</div>
```
`.home-draft` hides itself when empty and opens the popover upward, so it never sits under the bar.

### 3.6 Tests

- Unit tests: three tabs in order; `/log` makes Timer current; no tab is current on When to call; the lock shows before lesson 1a and goes after; the lock and "Worried?" meet contrast; the badge is on Home only; the header row's corner matches the studio rule.
- Browser tests (`apps/web/e2e`, `apps/web/e2e-demo`): every tap on the old "When to call" tab now taps "Worried?"; the log is reached through Timer, then "See your log"; the bar is checked for one row, equal widths and 44 px targets at every tested size, with the lock inside the Timer tab, also on a phone turned sideways and at 200% text.

## 4. Build it yourself, and run it

Runs in: a terminal, in the repo folder
```bash
pnpm build:shared
pnpm --filter @tummy/web test
pnpm --filter @tummy/web lint
pnpm dev
```

Open the app at 360 wide. Before lesson 1a the Timer tab has a lock. Finish lesson 1a and the lock goes. Tap "Worried?" from any screen. Turn on dark mode and look again.

## 5. To take it back

Revert this pull request. Nothing stored changes, so no data needs moving.

## 6. Left open

- "Worried?" waits for the client and a clinician.
- There is no Settings screen yet; the round button opens sign-in or the account until there is one.
- The When to call card's "!" redesign and the locked Timer screen's redesign are separate pieces of work.
