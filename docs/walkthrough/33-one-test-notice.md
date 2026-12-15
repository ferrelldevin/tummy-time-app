# One small Draft badge in the header, not a notice on every screen

A test build used to draw "Test site. Sample data." in a strip above every screen, every lesson screen had its own box saying "Draft. Not yet reviewed by a clinician.", and Home ended with a footer of two links and a line of fine print. This chapter replaces all of that with one small "Draft" badge in the header, on the same row as Sign in. Tapping it opens a popover with the full words and the two links the footer had. Each lesson screen keeps a small "Draft" tag in place of the big box.

It happened in two rounds on 15 Dec 2026. The first round moved the strip and the boxes into one notice in the body of Home and About. Devin then looked at that notice on a call: "the note draft not yet reviewed by clinician. I love it. Um, but let's make it take up a little less space, perhaps? ... put it in the top bar as a little, um icon, um, on the same bar as sign in". On the same call: "take a look at the bottom, the footer, that just looks ugly and unneeded", and "we don't always need to take up the entire width". The second round is the badge. This chapter describes where things ended up, and shows both rounds as old -> new.

**Where this stands.** Looks and wording placement only. No data, routes or stored fields changed. No new library. `CLAUDE.md` is unchanged (a sentence the first round added was taken out again: a change to `CLAUDE.md` needs Devin's own OK, and the pull request asks him instead).

## 1. What was built

| Change | Where |
|---|---|
| `DraftBadge`: a small pill with an info icon and the word "Draft" (or "Test site" on a test build whose lessons are all signed off). A real button, named "About this draft". It opens a popover with "Test site. Sample data." on a test build, "Draft. Not yet reviewed by a clinician." while any lesson is a draft, and links to About this app and Add to home screen. With neither true, it draws nothing | `apps/web/src/components/DraftBadge.tsx` (was `SiteNotice.tsx`, before that `SiteBanner.tsx`) |
| `DraftBadgeSlot`: the lazy loader the header draws. Only this tiny file is in the first screen's code; the badge loads with the lesson files | `apps/web/src/components/DraftBadgeSlot.tsx` |
| The header row: logo on the left; the badge, then Sign in / Account, on the right | `apps/web/src/components/AppShell.tsx` |
| Home: no notice in the page and no footer. The server line ("We can't connect right now") stays, in its live region, on the real site | `apps/web/src/pages/Home.tsx` |
| About: no notice. It links on to Add to home screen, so that page is still reachable from a page once the badge is gone | `apps/web/src/pages/About.tsx` |
| The draft box is gone from the lesson list, the scrolling lesson and the guided lesson. The small "Draft" tag on each draft lesson's card stays, and every lesson screen shows it too (the guided lesson beside its step count) | `apps/web/src/pages/Lessons.tsx`, `LessonView.tsx`, `GuidedLesson.tsx` |
| A route that tells the badge whether any lesson is a draft | `apps/web/src/pages/ContentRoutes.tsx` |
| Strings: the badge's words and names; the footer's demo line and the notice's draft sentence removed | `apps/web/src/strings/en.ts` |
| Styles: the badge, the popover, the header's right end; the footer rule removed | `apps/web/src/styles.css` |
| The every-lesson sign-off group covers neither the draft label nor the Draft tag: both are status marks | `apps/web/src/content/word-list-items.ts`, `content/review-pack.ts`, ADR 0019 |
| Tests (section 6) | unit, contrast, `e2e/`, `e2e-demo/` |
| The plan, the runbook, the demo notes, the manual pass, ADRs 0006, 0011 and 0019, `docs/adding-a-lesson.md` and the threat model say where the words are now | `docs/` |

What did not change: "When to call", the "Baby crying?" coach, "The basics" for a new caregiver and the placeholder screen keep their own draft label. Those are safety screens. The `SITE_BANNER` build setting and `isTestSite` work exactly as before, and the real site never shows "Test site". The page width: the content column was already one centered column of `--measure` (40rem) plus its gutters, with the header and tab bar on the same width; this round adds a browser test that keeps it so (section 6).

## 2. Why this way

**Design for the family, not for the test.** Devin, on a call: "we should be looking at this like it's going to be open by an actual user... I understand that it's a test site with sampled data, and it's not reviewed by a clinician. We can put that elsewhere for the meantime, but we shouldn't be making UI and design changes based off of something that's going to be gone." A strip on every screen, or a notice in the page, took height from every layout and every screenshot. A badge in the header takes none: the header row is already there.

**The same words, one tap away.** Devin liked the words, not the room they took. So the popover holds exactly the existing strings, `testSiteBanner` and `draftLabel`, and nothing new about care.

**A button that says what it is.** The badge is a `<button>` with `aria-label="About this draft"`. Its visible word, "Draft", is inside that name, so a voice-control user who says "tap Draft" reaches it (WCAG 2.5.3, label in name). It has `aria-expanded` and, while open, `aria-controls` naming the popover, and `aria-haspopup="dialog"`. VoiceOver and TalkBack read it as "About this draft, button, collapsed".

**A popover, not a modal.** The page behind stays usable, so it is a non-modal popover: the WAI-ARIA disclosure pattern, with the panel as a labelled `role="dialog"`. When it opens, focus moves into it, so a screen reader reads it. Escape, the badge again, or the popover's own close button closes it and puts focus back on the badge. A tap outside closes it and leaves focus where that tap put it (taking focus back would undo the tap). Tabbing out of it closes it, so it never sits open behind what has focus. A link in it opens another screen, and it closes there.

**Why a close button too.** A screen reader user on a phone has no Escape key. The close button is first inside the popover (drawn in its top corner), 44 px square.

**Why not the browser's own `popover` attribute.** It gives Escape and outside tap for free, but it does not move focus in, its placement next to the badge needs CSS anchor positioning that not every phone browser has, and jsdom (our unit tests) does not run it. A small component, tested in jsdom and in a real browser, was less risk.

**Only in the page while open.** The popover is drawn only when open. Closed, its words are not in the page, so a screen that shows the draft label itself (When to call) never has it twice, and the tests find each sentence once.

**Quiet, on purpose.** A tinted oat pill (`--color-sun-soft`), no border and no shadow, the pill radius from the tokens, an info icon from the Phosphor set the app already carries. It is a status mark, so it is quieter than the Sign in pill beside it. Its word is 1rem, like all text here.

**Same row as Sign in, and no jump.** The badge loads with the lesson files a moment after the screen opens. It comes in to the left of Sign in, and is exactly as tall, so neither Sign in nor the page moves. Under 360 px the logo, the word and Sign in do not fit on one row, so there the badge shows its icon only (its name stays). A browser test checks the row at 360, 390 and 430 px. This also ends the late jump the review found on Home: there is no notice in the page to arrive late.

**No footer.** The footer's two links are in the popover. About keeps a link on to Add to home screen, so that page can still be reached from a page once the badge is gone, and the account screen links to it too. The footer's demo line ("Demo with sample data. Nothing you type leaves this phone.") went with it: the popover says "Test site. Sample data." in the demo. The server line on the real site is not footer chrome: it is a live region that says "We can't connect right now" when the server is down, and it stays.

**Nothing hidden under the tab bar.** The tab bar is its own row under the scrolling area, never on top of it (chapter 31). Removing the footer did not change that. A browser test scrolls Home to the end and checks that the last thing on it ends above the bar.

**The draft marking turns itself off.** `hasDraftLessons` looks at the lesson files. When no lesson is `placeholder`, the draft line goes; on the real site with every lesson signed off, the badge draws nothing.

**The Draft tag carries it on lessons.** `CLAUDE.md` never allows medical wording on screen without the placeholder label. A caregiver can open a lesson, or one screen of it, straight from a link. So the big box goes, but the small tag stays on every lesson screen. A test checks each screen of a guided lesson for the tag, and that an approved lesson shows none. The badge in the header says the rest.

**Status marks are not signed off.** ADR 0019 leaves progress marks out of the word-list sign-off groups on purpose, because they say nothing about care. The draft label and the Draft tag are the same kind of thing: they say the words are not signed off yet, and they go away once they are. The first round had swapped the draft label for the Draft tag in the every-lesson group; the review pointed out that a status mark does not belong there at all. Now neither is in the group, and ADR 0019 says why.

**Small first screen.** The badge's code loads with the lesson files. Only `DraftBadgeSlot` (a few lines) is in the first screen's code, so the first-load size stayed at 148.2 KB gzipped, the same as `main`.

## 3. The steps, in order

Round 1 (strip and boxes into one notice):

1. Renamed `SiteBanner.tsx` to `SiteNotice.tsx`; kept `isTestSite` and the `__SITE_BANNER__` switch.
2. Put the notice on Home (one `<SiteNoticeSlot />`) and its test-site line on About (`<SiteNotice draftLessons={false} />`); took the strip out of the app shell and its CSS out of `styles.css`.
3. Took the draft box out of the lesson list, the scrolling lesson and the guided lesson, and gave every lesson screen the Draft tag.

Round 2 (the badge):

4. Wrote `DraftBadge.tsx` (button, popover, open and close rules) and `DraftBadgeSlot.tsx` (the lazy loader), and deleted `SiteNotice.tsx` and its test.
5. Renamed the route in `ContentRoutes.tsx` to `DraftBadgeRoute`.
6. Wrapped Sign in / Account in `.app-header__end` in `AppShell.tsx`, with `<DraftBadgeSlot />` before it.
7. Took the notice off Home and About, and the footer off Home; added the Add to home screen link to About.
8. Added the `draftBadge` strings; removed `draftLessonsNotice` and `server.demo`.
9. Added the badge and popover CSS; removed `.footer-links`.
10. Took the Draft tag back out of the every-lesson group and its review-pack row; dated notes in ADR 0019.
11. Restored `CLAUDE.md` to `main`'s text.
12. Changed the tests (section 6) and proved the new contrast test fails on a bad color.

Round 3 (the CI fix):

13. The phone-width browser test timed out at all three widths. Its call log showed why: the step "a tap outside closes it" clicked the page heading, but the open popover floats over the top of the page and covers that heading, so the browser kept finding the popover's own words under the click and waited until the 60 s ran out. The app is right (a popover covers what is under it); the test aimed at the wrong spot. It now taps the page's left gutter, level with the middle of the popover, and first checks that this spot is outside the popover and not on a link, button or field, so the step still fails if the popover does not close or grows over the gutter.
14. Split that test into one test per width (360, 390 and 430 px), each with the normal time budget, instead of one test walking all three widths under a raised one.

## 4. Old -> new

`apps/web/src/components/AppShell.tsx`, the header row:

```
{status === "signedIn" ? (              ->  <div className="app-header__end">
  <Link to="/account" …>Account</Link>        <DraftBadgeSlot />
) : (                                         {status === "signedIn" ? (
  <Link to="/sign-in" …>Sign in</Link>          <Link to="/account" …>Account</Link>
)}                                            ) : (
                                                <Link to="/sign-in" …>Sign in</Link>
                                              )}
                                            </div>
```

Round 1, above the scrolling area: `<SiteBanner />` -> (nothing).

`apps/web/src/components/DraftBadge.tsx` (round 1 was `SiteNotice.tsx`):

```
if neither, null; else                    ->  if neither, null; else
<Alert kind="info" live={false}>                <div className="draft-badge-wrap">
  {testSite ? "Test site. Sample data."           <button className="draft-badge"
    : null}                                         aria-label="About this draft"
  {draftLessons ? "Lessons are drafts.              aria-expanded={open} aria-haspopup="dialog"
    Not yet reviewed by a clinician."               aria-controls={open ? panelId : undefined}>
    : null}                                         <Icon name="info" /> Draft
</Alert>                                          </button>
                                                  {open ? (
                                                    <div role="dialog" aria-label="About this
                                                      draft" tabIndex={-1} id={panelId}>
                                                      <button aria-label="Close">…</button>
                                                      {testSite ? <p>Test site. Sample
                                                        data.</p> : null}
                                                      {draft ? <p>Draft. Not yet reviewed by
                                                        a clinician.</p> : null}
                                                      <ul> About this app;
                                                        Add TeleTummy to your home screen </ul>
                                                    </div>
                                                  ) : null}
                                                </div>
```

`apps/web/src/pages/Home.tsx`, after the two big actions (round 1 added it, round 2 took it out):

```
<SiteNoticeSlot />                        ->  (nothing)
```

`apps/web/src/pages/Home.tsx`, the end of the page:

```
<ul className="footer-links" role="list"> ->  {__DEMO__ ? null : (
  <li><Link to="/add-to-home-screen">…           <div className="server-slot" role="status">
  <li><Link to="/about">About this app…            {online && server === "unreachable"
</ul>                                                ? <p>We can't connect right now…</p>
{__DEMO__ ? (                                        : null}
  <p className="fine-print">Demo with            </div>
    sample data. Nothing you type…</p>        )}
) : (
  <div className="server-slot" role="status">
    …the same server line…
  </div>
)}
```

`apps/web/src/pages/About.tsx`:

```
<SiteNotice draftLessons={false} />       ->  (nothing)
(nothing)                                 ->  <p><Link to="/add-to-home-screen">Add TeleTummy to
                                                your home screen</Link></p>
```

`apps/web/src/pages/ContentRoutes.tsx`:

```
export function SiteNoticeRoute() {       ->  export function DraftBadgeRoute() {
  return <SiteNotice draftLessons={…} />;       return <DraftBadge draft={hasDraftLessons(…)} />;
}                                             }
```

`apps/web/src/pages/Lessons.tsx`, `LessonView.tsx`, `GuidedLesson.tsx` (round 1, unchanged in round 2):

```
{draft ? <Alert kind="info">              ->  (nothing; the Draft tag on each card stays, and
  Draft. Not yet reviewed by a clinician.         the guided lesson shows it beside "Step 1 of 6")
</Alert> : null}
```

`apps/web/src/strings/en.ts`:

```
server.demo: "Demo with sample data. …"   ->  (nothing)
draftLessonsNotice: "Lessons are drafts.  ->  (nothing; the popover uses draftLabel)
  Not yet reviewed by a clinician."
(nothing)                                 ->  draftBadge: { word: "Draft", testWord: "Test site",
                                                label: "About this draft",
                                                testLabel: "About this test site", close: "Close" }
```

`apps/web/src/styles.css`:

```
.footer-links { … border-top … }          ->  (nothing)
(nothing)                                 ->  .app-header__end { position: relative; display: flex;
                                                gap; margin-left: auto }
                                              .draft-badge { 44 px pill, --color-sun-soft, no border }
                                              .draft-popover { absolute under the header's right
                                                group, right-aligned to it, at most 20rem and
                                                never wider than the screen less its gutters,
                                                --radius-2, soft shadow }
                                              @media (max-width: 22.4375rem) { icon only }
```

`apps/web/src/content/word-list-items.ts`, the every-lesson group:

```
main:     draftLabel: strings.draftLabel,
round 1:  draftTag: strings.lessons.draftTag,
round 2:  (nothing: status marks are left out, like progress marks)
```

`apps/web/e2e-demo/demo.spec.ts`, the tap outside:

```
await page.getByRole("heading", { level: 1 }).click();   ->  await tapBesidePopover(page, at);
  (the heading is under the popover: the click             (taps x = 4 px, level with the middle
   never lands, and the test times out)                     of the popover, after checking that
                                                            spot is plain page outside it)
test("… at 360, 390 and 430 px", …)                      ->  for (const width of [360, 390, 430])
  { test.setTimeout(60_000); for (const width …) { … } }      test(`… at ${width} px`, …)
```

`CLAUDE.md`: round 1 added one sentence to the placeholder-label rule; round 2 put back `main`'s text exactly. The sentence is in the pull request under "For Devin to decide".

## 5. Build it yourself

1. Write a button that toggles a piece of state `open`. Give it `aria-expanded={open}` and a name that holds its visible word.
2. When `open`, draw the panel right after the button, with `role="dialog"`, a name, `tabIndex={-1}` and an `id`; point the button's `aria-controls` at that id.
3. In an effect that runs while `open`: focus the panel; listen on `document` for `keydown` (Escape closes and focuses the button), `pointerdown` (outside the wrapper closes) and `focusin` (outside the wrapper closes). Remove the listeners when it closes.
4. Close it when the route changes (`useLocation().key`).
5. Make the header's right-hand group `position: relative`, and put the panel at `position: absolute; top: 100%; right: 0`, with a `max-width` of the screen less the header's gutters. Line it up on the header's edge, not on the badge: Sign in sits to the badge's right, so a panel lined up on the badge ran 47 px off the left of a 360 px screen (the browser test caught it on the first CI run).
6. Keep the component in its own file that only the lazily loaded route imports, and draw it in the header through a tiny `lazy()` + `<Suspense fallback={null}>` slot, so the first screen does not grow.
7. Test it both ways: in jsdom for every open and close path and for axe, and in a real browser for size, row, focus and keys at each phone width.

## 6. The tests, old -> new

| Test | Before (main) | After |
|---|---|---|
| `components/DraftBadge.test.tsx` (was `SiteBanner.test.tsx`, then `SiteNotice.test.tsx`) | The strip's words when on; nothing when off; off by default; only `test` turns it on; axe | A real button with its name, closed, nothing of the popover in the page; opens with `aria-expanded`, `aria-controls` and focus inside; the draft line alone, both lines, or the test-site line alone with the "Test site" word; both links; closes on Escape, the close button and the badge with focus back, on a tap outside, on focus leaving, and on a link's new screen; nothing when neither; off by default; only `test`; `hasDraftLessons`; axe closed and open in all three states |
| `App.banner.test.tsx` (test build) | The strip on `/`, `/when-to-call`, `/lessons`, `/no-such-page` | On ten screens: the badge is in the header, nothing of it in the page, it opens with both lines, axe closed and open |
| `App.test.tsx` (real build) | The opened lesson shows the draft box | The lesson's card and the opened lesson show the Draft tag and no box. Home: the badge in the header, no notice and no footer links in the page, the popover has the draft line and no test-site line. About: "draft" once, and the Add to home screen link |
| `pages/AddToHomeScreen.test.tsx` | Linked from Home and the account screen | Linked from the badge's popover, About and the account screen; the install path goes through the badge |
| `design/tokens.test.ts` | (nothing for the badge) | Reads the badge's and popover's colors from `styles.css`: the word 4.5:1 on its tint, the tint not the page color, the popover's words and links 4.5:1 and its close icon 3:1, in light and dark. Proved: a word colored like its tint fails it |
| `content/review-pack.test.ts` | The every-lesson section has the draft label | Neither the draft label nor the Draft tag is in the every-lesson group or its section |
| `Lessons.test.tsx`, `GuidedLesson.test.tsx` | The draft box | The Draft tag and no box; none once approved |
| `e2e/home.spec.ts` | (nothing) | The real Home's header has the Draft badge; no draft words and no About link in the page; open, the draft line and no test-site line; axe closed and open |
| `e2e/screens.spec.ts` | The draft label on the lesson list and a lesson | Every screen has the badge in its header; safety screens keep the label; lesson screens show the Draft tag and no label |
| `e2e/offline.spec.ts` | Opened Add to home screen from Home's footer | Opens it from the badge's popover |
| `e2e-demo/demo.spec.ts` | The strip on Home | The click path opens and closes the badge on Home and reaches About through it. Three new tests, one each at 360, 390 and 430 px: badge 44 px, on the Sign in and logo row; tap opens with focus inside, both lines and both links, all on screen and 44 px tall, axe; a tap in the page gutter beside the popover (checked to be outside it and not on a control) closes it; Enter opens, Escape closes with focus back; Space opens, Tab reaches Close, Enter closes with focus back; no footer links or fine print on Home; scrolled to the end, nothing on Home under the tab bar; no sideways scroll. Another new test at 768 and 1280 px: the page, the header and the tab bar are one centered column no wider than 40rem plus gutters |
| `e2e-demo/tour.spec.ts` | Reached About and Add to home screen from Home's footer | Reaches them from the badge, and adds a picture of Home with the popover open (with axe, sideways and 44 px checks) |

The browser tests run in CI only. Their screenshots are in the `screen-tour` artifact.

## 7. Run it

Runs in: Git Bash (or PowerShell), repo root
```bash
pnpm install --frozen-lockfile
pnpm build:shared
cd apps/web && npx vitest run src/components/DraftBadge.test.tsx src/App.banner.test.tsx src/App.test.tsx src/design/tokens.test.ts src/content/review-pack.test.ts
cd ../.. && pnpm build:demo
```

To see it, run the demo build (docs/demo.md) or a test build:

Runs in: Git Bash, repo root (the `NAME=value command` form does not work in PowerShell)
```bash
SITE_BANNER=test pnpm --filter @tummy/web dev
```

Look at the header: the logo, then a small "Draft" pill, then Sign in. Tap "Draft": a card opens under it with "Test site. Sample data.", "Draft. Not yet reviewed by a clinician.", About this app and Add TeleTummy to your home screen. Press Escape, or tap anywhere else: it closes. Scroll Home to the end: it ends with the "When to call" card, no footer. Open any lesson: no box, and "Draft" beside the step count. Open When to call: its draft label is still there. Make the window wide: the page stays one centered column.

## 8. Review round: the full words in the tag, About on Account, focus after a tap outside

An independent review of the badge found three things to fix and one test to widen. Each is fixed at its cause, and each fix has a test that failed before it.

**The lesson tag said only "Draft".** `CLAUDE.md` says medical wording carries the placeholder label, and that label is "Draft. Not yet reviewed by a clinician." The visible word stays "Draft" (Devin chose the small look), but the tag now holds the rest of the sentence as text hidden on screen and read by screen readers in order. The cause was that each screen wrote its own one-word tag, so the fix is one component that every lesson screen uses.

Old (`LessonView.tsx`, `GuidedLesson.tsx` and `LessonRow.tsx` each):
```tsx
<span className="tag tag--draft">{en.lessons.draftTag}</span>
```
New (`components/DraftTag.tsx`, used in all three):
```tsx
<span className="tag tag--draft">
  {en.lessons.draftTag}
  <span className="visually-hidden">{en.lessons.draftTagRest}</span>
</span>
```
`en.lessons.draftTagRest` is ". Not yet reviewed by a clinician.", and a test checks that `draftTag + draftTagRest` is exactly `draftLabel`, so the two cannot drift apart. There is no `title` tooltip: touch and keyboard users cannot reach one, and screen readers would read the sentence twice. Home's next lesson card still writes its own tag: that file belongs to the Home order pull request, which rewrites it. A test lists it by name as the one file still to switch, so it is switched when that pull request is on main.

**About could get lost.** About was reached from the Draft badge's popover. The badge goes once every lesson is signed off, and About went with it. Now Account (signed in) and Welcome (signed out, where the header's Sign in leads) each end with a plain "About this app" link row, like the Privacy row above it. A plain `.link` is at least `--target-min` (45 px) tall.

Old (end of `Account.tsx`):
```tsx
<p>
  <Link to="/privacy">{en.privacy.link}</Link>
</p>
```
New:
```tsx
<p>
  <Link to="/privacy">{en.privacy.link}</Link>
</p>
<p>
  <Link to="/about">{en.about.link}</Link>
</p>
```

**Focus after a tap outside.** When the popover closed because of a tap on plain page, focus was left on `<body>`: the popover that held it was gone. A keyboard or switch user would start again from the top. Now, if focus was in the popover, it goes back to the badge once the tap is over. A tap on a link or field keeps the focus that tap gives. A phone moves focus after the finger lifts, later than `pointerdown`, so the badge waits for the tap's `click` (or `pointercancel`, when the tap becomes a scroll) before it looks.

Old (`DraftBadge.tsx`):
```ts
const onPointer = (event: PointerEvent) => {
  if (!wrapRef.current?.contains(event.target as Node)) close(false);
};
```
New:
```ts
const onPointer = (event: PointerEvent) => {
  if (wrapRef.current?.contains(event.target as Node)) return;
  const focusWasInside = panelRef.current?.contains(document.activeElement) ?? false;
  close(false);
  if (focusWasInside) refocusAfterTap(buttonRef);
};
```
`refocusAfterTap` listens for that `click` or `pointercancel`, and puts focus on the badge unless it is on a control (a link, button, field, or anything in the Tab order). The next `pointerdown` or key cancels it, so a dragged-off tap never moves focus later.

The first try checked only for `<body>`. It passed in jsdom and failed in CI at every width: in Chrome, a tap on plain page focuses the scrolling area it lands in (`.app-scroll`, which Chrome makes focusable because it scrolls), so focus was on that `div`, not on `<body>`. The check is now "not a control", and a unit test stands in a focusable scrolling area for it.

Old:
```ts
if (active === null || active === document.body) button.current?.focus();
```
New:
```ts
if (!active?.matches(CONTROL)) button.current?.focus();
```

The lesson tag change also broke two browser checks that looked for the word "Draft" as the tag's whole text, and for "no draft box" as "the full label is nowhere on the page" (the tag now holds it). Both now use `e2e/draft-tag.ts`: `expectDraftTag` checks the tag's text is the whole label with the rest clipped to 1 px on screen, and `draftBoxes` finds the full label anywhere but inside a tag.

**320 px.** The browser test now runs at 320, 360, 390 and 430 px. At 320 the badge shows its icon only. The test checks that the word is hidden on screen there, the badge is a round 44 px button, and the logo, badge and Sign in fit on one row with no sideways scroll.

| Test | Before | After |
|---|---|---|
| `components/DraftTag.test.tsx` (new) | (none) | One word on screen, the whole label as its text, no tooltip, axe; the two strings make the label; `DraftTag.tsx` is the only file that writes a lesson tag (plus the one named file still to switch) |
| `Lessons.test.tsx`, `GuidedLesson.test.tsx`, `App.test.tsx` | The tag's text was "Draft" | Every lesson Draft tag's text contains "not yet reviewed by a clinician"; the lesson link's name holds it |
| `pages/account/account.test.tsx` | (none) | Account and Welcome each have a plain About this app link row in the page, at least 45 px tall by its rule |
| `components/DraftBadge.test.tsx` | A tap outside closes it | Also: after a tap on plain page, or one that turns into a scroll, focus is on the badge; after a tap on a field, focus stays on the field; a dragged-off tap moves no focus later |
| `e2e/screens.spec.ts`, `e2e-demo/demo.spec.ts` (lesson tags) | The tag's text is "Draft"; the full label is nowhere on the page | `expectDraftTag` and `draftBoxes` (`e2e/draft-tag.ts`) |
| `e2e-demo/demo.spec.ts` | 360, 390 and 430 px | Also 320 px (icon only, fits); after the tap beside the popover the badge has focus; the click path checks the About row on Account is 44 px tall |

Run the new unit tests:

Runs in: Git Bash, repo root
```bash
cd apps/web && npx vitest run src/components/DraftTag.test.tsx src/components/DraftBadge.test.tsx src/pages/Lessons.test.tsx src/pages/GuidedLesson.test.tsx src/pages/account/account.test.tsx
```

## 9. Second review round: focus without scrolling, and the tap's target

A second independent review found two more things in the focus-after-a-tap code from section 8. Each fix has a unit test that failed before it.

**Focus scrolled the page to the top.** The header does not stick: it scrolls away with the page. `button.focus()` scrolls whatever it focuses into view, so a person who had scrolled down, opened nothing new and tapped the page would be pulled back to the top. Also, a touch that turns into a scroll fires `pointercancel`, and section 8 put focus on the badge then too, so scrolling the page could jump it back up. Now focus moves with `{ preventScroll: true }`, and `pointercancel` moves no focus: it was a scroll, not a tap on anything, and it stops the wait.

Old:
```ts
document.addEventListener("pointercancel", settle, true);
// ...
button.current?.focus();
```
New:
```ts
document.addEventListener("pointercancel", stop, true);
// ...
button.current?.focus({ preventScroll: true });
```

**Safari does not focus a tapped link or button.** Section 8 looked at where focus ended up (`document.activeElement`). In Safari a tap on a link or button leaves focus on `<body>`, so the code took that for "plain page" and put focus on the badge, away from the link the person meant. Now it looks at what the tap landed on, the click's target, and leaves focus alone when that is inside a control. `label` joined the list of controls: a tap on a field's label focuses the field.

Old:
```ts
function settle() {
  stop();
  const active = document.activeElement;
  if (!active?.matches(CONTROL)) button.current?.focus();
}
```
New:
```ts
function settle(event: MouseEvent) {
  stop();
  const target = event.target instanceof Element ? event.target : null;
  if (!target?.closest(CONTROL)) button.current?.focus({ preventScroll: true });
}
```

| Test | Before | After |
|---|---|---|
| `components/DraftBadge.test.tsx` | A tap that turns into a scroll put focus on the badge | It moves no focus, then or after a later click; focus goes to the badge with `preventScroll: true`; a tap on a link that does not take focus (as in Safari) leaves the badge unfocused; so does a tap on a field's label |
| `e2e-demo/demo.spec.ts` | The gutter-tap check's list of controls | The same list as `CONTROL` (adds `summary` and `label`) |

Runs in: Git Bash, repo root
```bash
cd apps/web && npx vitest run src/components/DraftBadge.test.tsx
```

## 10. After Home's new order (PR 90): one Draft tag everywhere

PR 90 rebuilt Home in the design studio's order. Its next lesson card (`pages/home/NextLessonCard.tsx`) still wrote its own one-word tag, and Home now lists lesson rows (Your lessons), whose Draft tags carry the whole label for screen readers. Merging main brought both onto this branch, so four things changed. Each new or changed check failed before its fix.

**The next lesson card uses the shared Draft tag.** Sighted people still see "Draft"; screen readers now hear "Draft. Not yet reviewed by a clinician.", as on every other lesson tag.

Old:
```tsx
<span className="tag tag--draft">{en.lessons.draftTag}</span>
```
New:
```tsx
<DraftTag />
```

**The source guard has no exceptions.** Section 8 let `NextLessonCard.tsx` through by name until PR 90 was on main. It is, so the list is gone: any file other than `DraftTag.tsx` that writes `tag--draft` fails the test.

Old:
```ts
const pending = ["pages/home/NextLessonCard.tsx"];
// ...
expect(writers.sort()).toEqual(["components/DraftTag.tsx", ...pending].sort());
```
New:
```ts
expect(writers).toEqual(["components/DraftTag.tsx"]);
```

**"No notice on Home" checks for a notice, not for the words.** Home's text now holds the full label inside each lesson row's Draft tag (hidden on screen, read aloud). The old checks looked for the words anywhere in Home, so they would fail for the right thing. Now they look for a draft box (the label outside a Draft tag), and also check that Home's lesson tags say the whole label.

Old (`e2e/home.spec.ts`):
```ts
await expect(page.locator("main")).not.toContainText("Draft. Not yet reviewed by a clinician.");
```
New:
```ts
await expect(draftBoxes(page)).toHaveCount(0);
await expectDraftTag(page.locator(".your-lessons .tag--draft").first());
```

Old (`src/App.test.tsx`):
```ts
expect(main.textContent).not.toContain(en.draftLabel);
```
New:
```ts
await waitFor(() => {
  expectDraftTagsSayNotReviewed(main);
});
const withoutTags = main.cloneNode(true) as HTMLElement;
for (const tag of withoutTags.querySelectorAll(".tag--draft")) tag.remove();
expect(withoutTags.textContent).not.toContain(en.draftLabel);
```

**The quiet-notices browser test (chapter 44) no longer expects a note box on a lesson.** It was written on main while lessons still had a draft note box, and checked that at least one `.alert` showed on a plain lesson. This branch replaced that box with the Draft tag, so the demo e2e run failed with "lesson: has an alert to check". The root is the test's assumption, not the screen: a lesson now shows its draft label as the tag. On a lesson the test now checks the Draft tag and that no draft box is there, and still checks any alert that does show for a stripe. Your plan and When to call still must show their notes.

Old (`e2e-demo/quiet-alerts.spec.ts`):
```ts
await checkAlerts(page, "lesson");
```
New:
```ts
await expectDraftTag(page.locator("main .tag--draft").first());
await expect(draftBoxes(page)).toHaveCount(0);
await checkAlerts(page, "lesson", { atLeastOne: false });
```

**Merge conflicts, both sides kept.** `ContentRoutes.tsx` keeps PR 90's `YourLessonsRoute` and this branch's `DraftBadgeRoute`; `design/tokens.test.ts` keeps both the Draft badge contrast checks and the quiet-panel checks; the walkthrough index keeps rows 33 and 34 in order.

| Test | Before | After |
|---|---|---|
| `components/DraftTag.test.tsx` | One file allowed by name | No file but `DraftTag.tsx` writes the tag |
| `pages/next-lesson.test.tsx` | (none for the tag) | Home's next lesson card and Your lessons: every Draft tag says the whole label |
| `App.test.tsx` | Home's text never holds the label | No label outside a Draft tag; Home's tags say the whole label |
| `e2e/home.spec.ts` | Same as App.test, in a browser | No draft box; Home's first lesson tag shows "Draft" and hides the rest |
| `e2e-demo/quiet-alerts.spec.ts` | A plain lesson must show an alert | A plain lesson shows its Draft tag and no draft box; any alert there is still checked |

Runs in: Git Bash, repo root
```bash
cd apps/web && npx vitest run src/components/DraftTag.test.tsx src/pages/next-lesson.test.tsx src/App.test.tsx
```
The browser tests (`e2e/home.spec.ts`, `e2e-demo/quiet-alerts.spec.ts`) run in CI.

Written with AI assistance and reviewed by Devin Ferrell.
