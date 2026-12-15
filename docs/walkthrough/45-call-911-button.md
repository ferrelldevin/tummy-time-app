# A tap-to-call 911 button (on hold)

The "When to call" screen gets a real "Call 911" button under the emergency line, so a parent can dial in one tap instead of reading the line and then opening the phone app.

**Where this stands: on hold.** Chapter 19 recorded that a phone link on the 911 line "is medical wording, so it waits for the client's or a clinician's OK". No such OK is recorded yet, so this change sits in its own draft pull request and is not merged until Devin records that OK. When it is recorded, the two lines in chapter 19 that say the link waits (section 2, "What was left alone", and the status list at the end) are updated in the same pull request.

No other wording changed. The emergency line is the same fixed sentence. The "Call today" list is still the labeled placeholder with its draft label. No stored fields, routes or network calls changed.

## 1. What was built

| Change | Where |
|---|---|
| A "Call 911" link (`<a href="tel:911">`) under the emergency line, drawn as a large button in the urgent red with white words and the phone icon | `apps/web/src/pages/WhenToCall.tsx`, `styles.css` (`.btn--call`), `strings/en.ts` (`whenToCall.call911`) |
| A deeper red under a mouse pointer, the way the main button deepens | `styles.css` (`.btn--call:hover`), `design/tokens.css` (`--color-urgent-strong`, day and night) |
| The new color on the style guide page, next to the urgent red | `pages/Styleguide.tsx` |
| Tests that the link is there on every kind of card (placeholder, approved, file not readable), points to `tel:911`, is named "Call 911", takes keyboard focus, sits right under the line, and is the only phone link; the existing axe runs now cover it | `apps/web/src/pages/WhenToCall.test.tsx` |
| Contrast tests: white on the hover red, and the focus ring on the card's tint, in both themes | `apps/web/src/design/tokens.test.ts` |

## 2. Why this way

**A real link, not a button with a script.** `tel:911` is a plain link. Every phone already knows what to do with it: it opens the dialer with 911 filled in, and the person still presses call. No script runs when it is tapped, so it works offline. A desktop browser with no phone app does nothing harmful. Because it is an `<a>` with an `href`, it is in the tab order and a screen reader calls it a link, with no extra ARIA.

**No new words, but still on hold.** The button says "Call 911": the last words of the fixed line ("Trouble breathing or turning blue: call 911."). A test checks that the line still ends with the button's words. Even so, a button changes how the line works on the screen, and the style guide says "Emergencies get one plain line". Chapter 19 left this to the client or a clinician, so this pull request waits for that OK.

**The line itself is untouched.** The button is a sibling of the line, not inside it, so the line's own text (which the browser tests read through `data-testid="emergency-line"`) stays the same. The phone icon is `aria-hidden`, so the accessible name is just "Call 911".

**The urgent red, on the one screen it belongs to.** `--color-urgent` is kept for "When to call" alone (`tokens.css`), and `tokens.test.ts` already checks that white on it meets 4.5 to 1 in both themes. The button is `btn--large` (3.75rem tall, over the 44 px tap target) and full width, so it is easy to hit with a thumb.

**Hover, like the main button.** `.btn--primary` turns to `--color-primary-strong` under a mouse pointer, inside `@media (hover: hover)` so a phone never shows a stuck hover after a tap. The call button does the same with a new token, `--color-urgent-strong`: a deeper red by day (`#8f1d14`) and the day red at night (`#b42318`). White stays on it in both themes, so the text pair is tested like every other.

**Why the focus ring sits off the button.** The app's blue focus ring and the urgent red are almost the same lightness (about 1 to 1 contrast), so a ring drawn on the red would not show. `outline-offset: 0.25rem` moves the ring onto the card's pale tint (`--color-danger-bg`), and a new test checks the ring against that tint at 3 to 1 or more in both themes (5.9 to 1 by day, 7.6 to 1 at night).

**The other 911 line stays as it is.** The quick-start basics for a new caregiver also say "Trouble breathing or turning blue: call 911." Making only "call 911" a link there would split the sentence, which changes how it reads out and breaks the test that finds the sentence whole. That screen already links to "When to call", where the button is.

**The page's security rules do not block it.** The Content Security Policy (`infra/nginx-security-headers.conf`, checked by `e2e/policy.spec.ts`) controls what a page loads. Following a link is navigation, which none of those rules cover, so `tel:` needs no change to the policy.

## 3. Old -> new

`apps/web/src/pages/WhenToCall.tsx`, the emergency card:

```
<Card>                                        ->  <Card>
  <p className="emergency-line" ...>                <p className="emergency-line" ...>
    {en.whenToCall.emergencyLine}                     {en.whenToCall.emergencyLine}
  </p>                                              </p>
</Card>                                             <a className="btn btn--large btn--block btn--call"
                                                       href="tel:911" data-testid="call-911">
                                                      <Icon name="phone" filled />
                                                      {en.whenToCall.call911}
                                                    </a>
                                                  </Card>
```

`apps/web/src/strings/en.ts`:

```
whenToCall: { emergencyLine, ... }            ->  whenToCall: { emergencyLine, call911: "Call 911", ... }
```

`apps/web/src/design/tokens.css`, day and night:

```
--color-urgent: #b42318;                      ->  --color-urgent: #b42318;
--color-on-urgent: #ffffff;                       --color-on-urgent: #ffffff;
                                                  --color-urgent-strong: #8f1d14;   (night: #b42318)
```

`apps/web/src/styles.css`, after `.emergency-line`:

```
(nothing)                                     ->  .btn--call { margin-top; background and border:
                                                    --color-urgent; color: --color-on-urgent;
                                                    text-decoration: none; box-shadow }
                                                  .btn--call:focus-visible { outline-offset: 0.25rem }
                                                  @media (hover: hover) {
                                                    .btn--call:hover { background and border:
                                                      --color-urgent-strong }
                                                  }
```

`apps/web/src/design/tokens.test.ts`:

```
textPairs: [..., ["--color-on-urgent",        ->  textPairs: [..., ["--color-on-urgent", "--color-urgent"],
  "--color-urgent"], ...]                                     ["--color-on-urgent", "--color-urgent-strong"], ...]
(nothing)                                     ->  it("--color-focus on --color-danger-bg is at least 3:1")
```

## 4. Build it yourself

1. Under the line you want people to act on, add `<a href="tel:911">` with your button classes. Keep its words in the string catalog. Put it next to the line, not inside it, so the line's text stays the same.
2. Give it the colors that mean "urgent" in your design, and check white on that color meets 4.5 to 1. Make it at least 44 px tall.
3. Add a hover color inside `@media (hover: hover)`, and test white on it too.
4. Check the focus ring against what it is drawn on. If the ring and the button are too close in lightness, push the ring off the button with `outline-offset` and test it against the background around the button.
5. Write tests with Testing Library: `getByRole("link", { name: /call 911/i })`, then check its `href`, that `focus()` lands on it, and run axe on the screen.

## 5. Run it

Runs in: Git Bash (or any terminal), from the repository folder

```
pnpm install --frozen-lockfile
pnpm build:shared
cd apps/web && npx vitest run src/pages/WhenToCall.test.tsx src/design/tokens.test.ts
cd ../.. && pnpm build:demo
```

Serve `apps/web/dist-demo/` from any static server and open it on a phone. On "When to call", tap "Call 911": the phone's dialer opens with 911 filled in (do not press call). On a computer with a mouse, point at the button: it turns a deeper red. Press Tab until the button has focus: the blue ring shows on the pale card around it.

## Credits

The phone icon is Phosphor Icons 2.1.1 (MIT), already in the app and in `CREDITS.md`. No new library or asset.

Written with AI assistance. Waiting for review by Devin Ferrell.
