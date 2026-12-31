# 80. Screen round 3: the next lesson card, a red Delete, and a WebKit walk

© 2026 Devin Ferrell. Selection, arrangement and editorial content by Devin Ferrell; produced with AI assistance.

## 1. What was built

- **Next lesson card**: now laid out like "Make it yours". Photo on the left. On the right: the title, one line with "2 min" and the Draft chip, Start lesson, and "1 of 15 lessons done" in small type under the button. The goal line is gone, because the lesson opens with it.
- **Delete my account**: both buttons use the soft red `danger` style, like Delete for a time and for a baby.
- **Baby crying**: the "Go to Home" link is gone, because the Home tab does the same job.
- **Focus ring in Safari**: after a tap, a blue box no longer shows on a sheet's first row or a new screen's heading. Keyboard users still get the ring.
- **"Lesson done" message**: it now slides down just under the header instead of sitting over the last step's Next lesson button.
- **Add TeleTummy to your home screen**: a normal card in the page under Your lessons, shown once the first lesson is done, instead of a box floating above the tab bar that covered Start lesson.
- **A steadier API test**: the check that no tummy-time length reaches the server logs no longer trips on the logger's own process ID.
- **WebKit walk in CI**: Playwright drives the WebKit engine (the one inside iPhone Safari) at three iPhone sizes, in day and night, through the main screens, and keeps a picture of each step.

## 2. Why

- The card was much taller than Make it yours, and had a gap under the photo. One layout for both cards reads as one design.
- A delete that can't be undone should look like the other deletes.
- Two ways to reach Home on one screen is one too many. The Home tab is always there.
- WebKit and Chromium decide `:focus-visible` differently. Chromium looks at the last input. WebKit never gives a tapped button the focus, so when the app moves focus itself (a sheet opening, a new screen's heading), WebKit treats that like keyboard focus and draws the ring.
- Every earlier check ran in Chromium. Most phones that will open TeleTummy run iPhone Safari, so the engine needed its own check. It is the engine, not a real iPhone: there are no notch or safe areas, no home-screen install and no real background tabs.

## 3. Each step

### 3.1 The next lesson card

`apps/web/src/pages/home/NextLessonCard.tsx`. old:

```tsx
<div className="next-card__top">
  <Illustration scene={next.illustration ?? "idea"} tone={next.order} sizes="6.5rem" />
  <div className="next-card__body">
    <div className="next-card__kicker">
      <h2 id="next-title">{en.home.nextTitle}</h2>
      <span aria-hidden="true">·</span>
      <span>{fill(en.plan.minutes, { n: next.minutes })}</span>
    </div>
    <p className="next-card__title" id="next-lesson-title">{next.title}</p>
    <p className="next-card__goal">{next.goal}</p>
    ...
  </div>
</div>
<div className="next-card__foot">
  <div className="next-card__progress">{head}</div>
  <Link ...>Start lesson</Link>
</div>
```

new:

```tsx
<Illustration scene={next.illustration ?? "idea"} tone={next.order} sizes="6.5rem" />
<div className="next-card__body">
  <h2 id="next-title" className="next-card__kicker">{en.home.nextTitle}</h2>
  <p className="next-card__title" id="next-lesson-title">{next.title}</p>
  <p className="next-card__meta">
    <span>{fill(en.plan.minutes, { n: next.minutes })}</span>
    {next.status === "placeholder" ? <DraftTag /> : null}
  </p>
  <Link ...>Start lesson</Link>
  <p className="next-card__count">{fill(en.home.progress, { done: steps.done, total: steps.total })}</p>
</div>
```

Screen readers now hear it in reading order: heading, title, minutes and Draft, Start (which is described by the title), then the count. `home-order.test.tsx` checks that order.

### 3.2 Delete in red

`Account.tsx`: `variant="secondary"` -> `variant="danger"` on both Delete my account buttons.

### 3.3 Removing "Go to Home"

- `BabyCrying.tsx`: the `<Link to="/">{t.backHome}</Link>` line is removed. A comment in its place says how to bring it back.
- `en.ts`: `backHome` is removed from `babyCrying`.
- `content/review-pack.ts`: `line("Button", t.backHome)` is removed. The word-list test needs the review pack to list exactly the words on screen, so the two must change together.

To put it back: add `backHome: "Go to Home"` to `en.babyCrying`, restore the Link, and restore its review-pack line.

### 3.4 The focus ring after a tap

New `src/input-modality.ts`:

```ts
const MODIFIER_KEYS = new Set(["Alt", "AltGraph", "Meta", "Control", "Shift", "CapsLock", "Fn"]);

export function trackInputModality(root: HTMLElement = document.documentElement): () => void {
  const pointer = () => {
    root.dataset.input = "pointer";
  };
  const key = (event: KeyboardEvent) => {
    if (MODIFIER_KEYS.has(event.key)) return;
    if ((event.metaKey || event.ctrlKey) && event.key !== "Tab") return;
    root.dataset.input = "keyboard";
  };
  window.addEventListener("pointerdown", pointer, true);
  window.addEventListener("keydown", key, true);
  return () => {
    /* removes both */
  };
}
```

`main.tsx` calls it once. `styles.css` adds, after the global ring rule:

```css
:root[data-input="pointer"] :focus-visible:not(input, textarea, select) {
  outline: none;
}
```

Fields keep their ring, because a ring on a text box shows where the typing will go. The independent review found one gap in the first version: it ignored every key held with Option. Safari on a Mac, or an iPad with a keyboard, moves between buttons with Option+Tab by default, so those users lost the ring. The fix counts Tab with any modifier as keyboard use. Only a Cmd or Ctrl shortcut, or a modifier pressed on its own, leaves the mode as it was. `input-modality.test.ts` covers Option+Tab.

### 3.5 The WebKit walk

- `apps/web/playwright.webkit.config.ts`: Playwright's built-in iPhone SE, iPhone 13 and iPhone 15 Pro Max devices, each in day and night (`colorScheme`), with `reducedMotion: "reduce"`. It builds the demo and serves it on port 4176.
- `apps/web/e2e-webkit/walk.spec.ts`: one walk per device and theme, with real taps. It goes through Home, setup, Your plan, all of lesson 1a, When to call, sign in with the demo family code, the log, the "Who is this for?" sheet, adding a baby, the timer, a 5-minute jump with the screen hidden (`page.clock`), Stop and save, then offline and back online. After each step it saves a picture and notes any sideways scroll, the gap under the bottom bar, and whether Nunito loaded.
- `.github/workflows/webkit-walk.yml`: runs on pull requests that touch the web app. It installs WebKit only and uploads the pictures as the artifact `webkit-walk`.

What the walk taught us about itself:

- In WebKit, Playwright adds and at once removes a `<style>body {}</style>` on every picture, to keep animations in step. The app's Content Security Policy refuses it, which logs exactly one console line per picture. Those lines come from the test tool, so the walk counts them apart and then checks there was exactly one per picture (`expect.soft(toolNotes).toBe(n)`). A refused style of the app's own during a picture makes the count too high and fails the walk. Any other console error fails it too.
- `fullPage` pictures show nothing more, because the app scrolls inside `.app-scroll`, not the page.

### 3.6 The "Lesson done" message

The walk at iPhone SE size showed the 3.5-second message covering the Next lesson button on the last step. `styles.css`, old:

```css
.done-toast {
  position: fixed;
  bottom: calc(var(--bar-height, calc(6.5rem + env(safe-area-inset-bottom, 0px))) + var(--space-2));
  ...
}
@keyframes done-toast { 0% { opacity: 0; transform: translate(-50%, 1rem); } ... }
```

new:

```css
.done-toast {
  position: fixed;
  top: calc(env(safe-area-inset-top, 0px) + 4.5rem); /* until DoneToast measures the header */
  ...
}
@keyframes done-toast { 0% { opacity: 0; transform: translate(-50%, -1rem); } ... }
```

`DoneToast.tsx` measures where the header ends and sets `top` to just below it. The header scrolls with the page, so the bar never goes above the top of the scrolling area (which stays clear of the status bar and notch), and it measures again as the page scrolls, for example when focus moves to the done note:

```tsx
useLayoutEffect(() => {
  const header = document.querySelector(".app-header");
  if (!header) return;
  const scroller = header.closest(".app-scroll");
  let frame = 0;
  const measure = () => {
    frame = 0;
    const floor = scroller ? scroller.getBoundingClientRect().top : 0;
    setTop(Math.max(floor, header.getBoundingClientRect().bottom));
  };
  measure();
  const onScroll = () => {
    if (!frame) frame = window.requestAnimationFrame(measure);
  };
  scroller?.addEventListener("scroll", onScroll, { passive: true });
  return () => {
    /* removes the listener and any waiting frame */
  };
}, []);
```

React sets the `style` through the browser's style object, which the `style-src 'self'` policy allows. `Dots.tsx` does the same.

### 3.7 The log test and the process ID

`apps/api/test/logs/logging.test.ts` checks that the made-up lengths 4321, 3333 and 98765 never appear in a log line. In one CI run the machine's process ID happened to be 4321, so pino's own `"pid":4321` matched. old:

```ts
expect(all).not.toMatch(/:\s*(4321|3333|98765)\b/);
```

new:

```ts
const ownFields = ["pid", "time", "hostname"];
const withoutOwn = lines
  .map((line) => {
    const entry = JSON.parse(line) as Record<string, unknown>;
    for (const field of ownFields) Reflect.deleteProperty(entry, field);
    return JSON.stringify(entry);
  })
  .join("\n");
expect(withoutOwn).not.toMatch(/:\s*(4321|3333|98765)\b/);
```

Only the top-level fields go, so a length logged under a nested key named `time` is still caught.

### 3.8 The home screen card moves into the page

The WebKit pictures showed the floating card covering Start lesson, the main thing to press on Home. Five changes:

1. **Where:** Home has an empty spot under Your lessons, inside the same `<Suspense>` as the sections, so it only exists once they are drawn and the card can never show first at the top and then jump down. `install/slot.ts` holds that element; the ref's cleanup clears only its own node. The card's logic still lives in `App.tsx` and draws the card into the spot with React's `createPortal`:

```tsx
// old (InstallPrompt.tsx)
<div className="install-slot">
  {shown ? <InstallCard ... /> : null}
</div>

// new
{shown && slot ? createPortal(<InstallCard ... />, slot) : null}
```

2. **Look:** `.install-card` loses `position: fixed`, its centring transform, its inner scroll and the room it reserved at the end of the page. It now wears Home's usual `.card` class, and only its fade-in is its own (it used to grow up from its bottom edge). It is a `<section>` named by its title, not an `<aside>`, since it sits inside `<main>`. Empty, `.home-install:empty { display: none; }` takes no room.

3. **When:** `moment.ts` used to wait for something done during this visit (a lesson finished or a tummy time timed). Now that it covers nothing, it waits for the first lesson done, on any visit:

```ts
export function watchForFirstLesson(onReady: () => void): () => void {
  const check = () => {
    if (planStore.get().done.length > 0) onReady();
  };
  check();
  return planStore.subscribe(check);
}
```

4. **What screen readers hear:** nothing, when the card is simply part of Home as it opens. Only when it appears on a Home that is already open (Chrome offering late) does the hidden status line say "New tip under Your lessons:" and the title. It used to say "Tip at the bottom of the screen:" every time.

5. **Closing:** Not now, Close and Escape still end it for the visit. Leaving Home no longer does, since the card covers nothing and was often below the fold. When it closes with focus inside, focus goes to the Your lessons heading just above it, not to the top of Home.

Tests: `InstallPrompt.test.tsx` and `moment.test.ts` were rewritten for the new rule; `home-order.test.tsx` checks the spot comes right after Your lessons; the demo browser test `e2e-demo/install.spec.ts` now checks the card is a named section in main after Your lessons, overlapping nothing, with day and night pictures. Chapter 46 tells the earlier design.

## 4. How to build it yourself

1. Lay out the card as a flex row: the photo at a fixed 6.5rem, the body taking the rest. Check it with the order test.
2. For any app that moves focus itself, track the last input on `<html>` and hide the ring only for pointer use, never on fields.
3. To put a "tip" card on a page without covering anything, give the page an empty spot inside its loading boundary and portal the card into it.
4. Copy the WebKit config, choose your devices from `playwright.devices`, and put the walk in its own folder so the Chromium e2e run doesn't pick it up.

## 5. How to run it

```bash
pnpm build:shared
cd apps/web && npx vitest run            # unit tests, including input-modality and home-order
npx tsc --noEmit -p tsconfig.json        # types
```

Run in: Git Bash or any terminal, in the repo folder. The WebKit walk needs Playwright's WebKit browser, so it runs in CI ("WebKit at iPhone sizes, day and night"). To run it on your own computer: `npx playwright install webkit`, then `npx playwright test -c playwright.webkit.config.ts`. Pictures land in `apps/web/webkit-shots/`.

## 6. Left for later

- Safe areas, the home-screen install and the timer coming back after a real lock screen need a real iPhone.
