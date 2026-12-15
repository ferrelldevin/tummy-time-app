# One test-site notice on Home and About, not on every screen

Until now a test build drew "Test site. Sample data." in a strip above every screen, and every lesson screen had its own box saying "Draft. Not yet reviewed by a clinician." This chapter moves both into one calm notice that shows on Home and About only.

**Where this stands.** Looks and wording placement only. No data, routes or stored fields changed. One new sentence is in the string catalog. The rule in `CLAUDE.md` about the placeholder label changed with it, and waits for Devin's OK at merge.

## 1. What was built

| Change | Where |
|---|---|
| One notice, `SiteNotice`: "Test site. Sample data." on a test build, and "Lessons are drafts. Not yet reviewed by a clinician." while any lesson is a draft. Nothing at all when neither is true | `apps/web/src/components/SiteNotice.tsx` (was `SiteBanner.tsx`) |
| The notice on Home, just under the two big actions, and on About, above "Everything here is a draft" | `apps/web/src/pages/Home.tsx`, `pages/About.tsx` |
| The strip is gone from the app shell, and so is its CSS | `apps/web/src/components/AppShell.tsx`, `styles.css` |
| The draft box is gone from the lesson list, the scrolling lesson and the guided lesson. The small "Draft" tag on each draft lesson's card stays | `apps/web/src/pages/Lessons.tsx`, `LessonView.tsx`, `GuidedLesson.tsx` |
| A route that tells the notice whether any lesson is a draft | `apps/web/src/pages/ContentRoutes.tsx` |
| One new sentence | `apps/web/src/strings/en.ts` |
| Tests for the new behavior, at the same strength as before | `components/SiteNotice.test.tsx`, `App.banner.test.tsx`, `App.test.tsx`, `pages/Lessons.test.tsx`, `pages/GuidedLesson.test.tsx`, `styles.test.ts`, `e2e/screens.spec.ts`, `e2e/offline.spec.ts`, `e2e/home.spec.ts`, `e2e-demo/demo.spec.ts` |
| The project rule, the plan, the runbook, the demo notes, the manual pass, ADR 0011 and the threat model say where the labels are now | `CLAUDE.md`, `docs/` |

What did not change: "When to call", the "Baby crying?" coach, "The basics" for a new caregiver and the placeholder screen keep their own draft label. Those are safety screens. The `SITE_BANNER` build setting and `isTestSite` work exactly as before, and the real site never shows "Test site".

## 2. Why this way

**Design for the family, not for the test.** Devin, on a call: "we should be looking at this like it's going to be open by an actual user... I understand that it's a test site with sampled data, and it's not reviewed by a clinician. We can put that elsewhere for the meantime, but we shouldn't be making UI and design changes based off of something that's going to be gone." A strip on every screen took height from every layout check and every screenshot, so screens were being tuned around something the real app will never have.

**One component, easy to remove.** Everything about the notice is in `SiteNotice.tsx`, its two sentences in the string catalog, and one small route. When the real site is live and the lessons are signed off, the notice draws nothing by itself. Removing it later means deleting the file, the route and the two `<SiteNoticeSlot />` lines.

**The draft line turns itself off.** `hasDraftLessons` looks at the lesson files. When no lesson is `placeholder`, the draft line goes. On the real site with every lesson signed off, the notice draws nothing.

**Why the notice loads with the lesson files.** Only the lesson files know whether a lesson is a draft, and they load in their own file so Home stays small (`App.tsx`). Home's "Your next lesson" card already loads them the same way. So the notice comes in with them, through `SiteNoticeSlot`, and draws nothing while they load.

**Below the two big buttons.** Because the notice arrives a moment after Home opens, it sits under "Start tummy time" and "Baby crying? Try this". If it sat above them, those buttons would jump down as it came in, and a tired parent could tap the wrong thing.

**Not a live region.** The notice is there when the screen opens, so a screen reader reads it once, in page order. A live region would read it again on its own. It reuses the app's `Alert` with `live={false}`, so it looks like every other note ("Note:" plus an icon, never color alone).

**The Draft tag carries it on lesson cards.** Each draft lesson still says "Draft" where it is picked, in the lesson list, "Your plan" and the next-lesson card. The scrolling lesson page keeps the tag under its drawing too.

**What this gives up.** ADR 0011 put the draft label on every screen of a guided lesson, because a caregiver can open one part way through. A guided lesson opened straight from a link now shows no draft mark of its own. That is Devin's call, and it is written down in ADR 0011 and the threat model (row 16) so the next person sees it.

**The rule changed, carefully.** `CLAUDE.md` said medical wording must not show without the placeholder label. It now says that for lesson screens only, the label is the Draft tag plus the one notice; every other screen keeps its own label. Nothing else in the rule moved.

## 3. The steps, in order

1. Renamed `SiteBanner.tsx` to `SiteNotice.tsx`, and its test with it. Kept `isTestSite` and the `__SITE_BANNER__` switch exactly.
2. Wrote `SiteNotice` (two optional sentences inside one `Alert`), `hasDraftLessons`, and `SiteNoticeSlot` (the lazy loader).
3. Added `draftLessonsNotice` next to `testSiteBanner` in the string catalog, and updated both comments.
4. Added `SiteNoticeRoute` to `ContentRoutes.tsx`.
5. Put `<SiteNoticeSlot />` on Home and About. Took `<SiteBanner />` out of the app shell and the `.site-banner` rules out of `styles.css`.
6. Took the draft `Alert` out of `Lessons.tsx`, `LessonView.tsx` and `GuidedLesson.tsx`, and their unused `Alert` imports.
7. Changed the tests to the new behavior (section 6). Proved the new tests catch mistakes: put the notice back on a lesson screen and on every screen, and watched them fail.
8. Updated `CLAUDE.md`, the docs, `vite.config.ts` comments and the review pack's row label for the draft label.

## 4. Old -> new

`apps/web/src/components/AppShell.tsx`, above the scrolling area:

```
<SkipLink targetId="main" />               ->  <SkipLink targetId="main" />
<SiteBanner />                                 (nothing)
```

`apps/web/src/components/SiteNotice.tsx` (was `SiteBanner.tsx`):

```
<div className="site-banner" role="region"   ->  if neither, null; else
  aria-label="Test site. Sample data.">          <Alert kind="info" live={false}>
  <p>Test site. Sample data.</p>                   {testSite ? "Test site. Sample data." : null}
</div>                                             {draftLessons ? "Lessons are drafts. Not yet
                                                     reviewed by a clinician." : null}
                                                 </Alert>
```

`apps/web/src/pages/Home.tsx`, after the two big actions:

```
(nothing)                                  ->  <SiteNoticeSlot />
```

`apps/web/src/pages/About.tsx`, above "Everything here is a draft":

```
(nothing)                                  ->  <SiteNoticeSlot />
```

`apps/web/src/pages/Lessons.tsx`, `LessonView.tsx`, `GuidedLesson.tsx`, near the top:

```
{draft ? <Alert kind="info">               ->  (nothing; the Draft tag on each card stays)
  Draft. Not yet reviewed by a clinician.
</Alert> : null}
```

`apps/web/src/strings/en.ts`, next to `testSiteBanner`:

```
(nothing)                                  ->  draftLessonsNotice: "Lessons are drafts. Not yet
                                                 reviewed by a clinician.",
```

`apps/web/src/styles.css`:

```
.site-banner { … }  .site-banner__text { … }  ->  (nothing; the notice uses the Alert's styles)
```

`apps/web/src/styles.test.ts`, the safe-area list:

```
[".site-banner", "padding", "left"],       ->  (nothing; the notice sits inside .app-scroll,
[".site-banner", "padding", "right"],          whose left and right insets the list still checks)
```

`CLAUDE.md`, "Never allowed":

```
Medical wording shown without the          ->  … without the placeholder label or a recorded
placeholder label or a recorded                clinician sign-off. For lesson screens only, the
clinician sign-off. If the style guide …       label is the "Draft" tag on each draft lesson's
                                               card plus the one notice on Home and About; every
                                               other screen keeps its own placeholder label. If …
```

## 5. Build it yourself

1. Move the component that drew the strip so it draws an ordinary note instead. Give it two inputs: is this a test build, and is any lesson a draft. Return `null` when both are false.
2. Put each sentence in its own `<span>`, so a test can find each one by its exact words.
3. The lesson files load lazily. Export a tiny route from the same file that loads them, which passes `hasDraftLessons(lessons)` to the notice, and wrap it in `lazy()` and `<Suspense fallback={null}>`.
4. Draw that slot on Home (under the main actions, so nothing jumps) and on About. Remove the strip from the app shell.
5. Remove the draft box from each lesson screen. Leave the Draft tag on the lesson cards alone.
6. Change each test that said "shows on every screen" or "shows the draft box" to say exactly what is true now, both ways: shown where it should be, absent everywhere else.

## 6. The tests, old -> new

| Test | Before | After |
|---|---|---|
| `SiteNotice.test.tsx` | The strip's words when on; nothing when off; off by default; only `test` turns it on; axe | The test-site words alone; the draft words alone; both in one notice; not a live region; nothing when neither; off by default; only `test` turns it on; `hasDraftLessons`; axe in all three states |
| `App.banner.test.tsx` (test build) | The strip on `/`, `/when-to-call`, `/lessons`, `/no-such-page` | The notice once on `/` and `/about`, inside the page, with the draft line. Not on When to call, the coach, the lesson list, a guided lesson, a scrolling lesson, the timer, privacy or not found. Axe on each |
| `App.test.tsx` (real build) | The opened lesson shows the draft box | The lesson's card shows the Draft tag; the list and the lesson show no draft box. Home and About show the draft line once and nothing about a test site |
| `Lessons.test.tsx` | The draft box on a draft lesson, not on an approved one | A draft lesson shows the Draft tag and no box; an approved one shows neither. The list marks each draft's own card and has no box |
| `GuidedLesson.test.tsx` | The draft label on every screen | No draft box on every screen of a draft |
| `styles.test.ts` | The strip pads for the notch | Those two rows removed with the strip; `.app-scroll`, which holds the notice, is still checked |
| `e2e/screens.spec.ts` | The draft label on the lesson list and a lesson | The safety screens keep the label; the lesson screens show none, and the list shows the Draft tag |
| `e2e/offline.spec.ts` | Looked for the draft box to prove a lesson loaded offline | Checks the lesson's own title as its heading, which proves the same thing |
| `e2e/home.spec.ts` | (nothing) | The real Home shows the draft line and no test-site words |
| `e2e-demo/demo.spec.ts` | The strip on Home | The notice on Home (both lines) and About; the Draft tag in the plan; neither the notice nor the box on the guided lesson |

The browser tests run in CI. Their layout checks (sideways scroll, 200% text, 44 px targets) now measure every screen except Home and About without the old strip, as a family will see them. None of them depended on the strip's height.

## 7. Run it

Runs in: Git Bash (or PowerShell), repo root
```bash
pnpm install --frozen-lockfile
pnpm build:shared
cd apps/web && npx vitest run src/components/SiteNotice.test.tsx src/App.banner.test.tsx src/App.test.tsx src/pages/Lessons.test.tsx src/pages/GuidedLesson.test.tsx
cd ../.. && pnpm build:demo
```

To see it, run the demo build (docs/demo.md) or a test build:

Runs in: Git Bash, repo root (the `NAME=value command` form does not work in PowerShell)
```bash
SITE_BANNER=test pnpm --filter @tummy/web dev
```

Open Home: under the two big buttons there is one note, "Test site. Sample data. Lessons are drafts. Not yet reviewed by a clinician." Open About: the same note. Open Lessons and any lesson: no note and no draft box, and each draft lesson's card says "Draft". Open When to call: its draft label is still there.

Written with AI assistance and reviewed by Devin Ferrell.
