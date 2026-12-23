# Who is logging: no stray bullets beside the caregiver cards

On "Who is logging" (Account, then Who is logging), each caregiver has a card. The list that holds the cards had no style of its own, so the browser drew its default list bullets: a dot to the left of every card, and the cards touched each other. Now the list draws no bullets and the cards have the same gap as other stacked cards. The short facts inside each card (has had the basics, last 7 days, last time) keep the bullets every card list in the app uses.

**Where this stands.** One style rule and one browser-test check. No words, data, stored fields or server code changed. Found by the overnight Playwright check of the demo; checked with the demo screen tour on three phone sizes.

## 1. What was built

| Change | Where |
|---|---|
| The caregiver list draws no bullets, has no indent, and spaces the cards apart | `apps/web/src/styles.css` (`.caregiver-list`) |
| The screen tour checks there is no bullet beside the cards and that two cards do not touch | `apps/web/e2e-demo/tour.spec.ts` (after the Who is logging picture) |

## 2. Why this way

### The cause

`WhoIsLogging.tsx` puts each card in a `<li>` inside `<ul className="caregiver-list">`, which is right: it is a list, and a screen reader says "list, 3 items". But `styles.css` had no rule for `caregiver-list`, so the browser's own style applied: `list-style: disc` and a left padding of about 40 px. Other card lists in the app (`.log-list`, `.next-card__waiting`) set `list-style: none` themselves; this one was missed.

### Why keep the `<ul>`

Taking the list away to hide the bullets would also take away "list, 3 items" for screen reader users. `list-style: none` hides only the picture of the bullet. (Safari's VoiceOver can stop announcing a list when its bullets are hidden with CSS; the app's other card lists already accept that, and the cards still read in order.)

### Why a grid with a gap

`display: grid; gap: var(--space-4)` puts the same space between every card and none after the last, without margins that add up or need a "last child" rule.

## 3. Each step, in order

1. Open the demo, sign in with the sample family code, pick Jordan, go to Account, then Who is logging. See the dots to the left of the cards.
2. Search `styles.css` for `caregiver-list`: nothing.
3. Write the browser check first (`toHaveCSS("list-style-type", "none")` on the first card's `<li>`, and a gap between the first two cards). Run the tour on one phone size: it fails with "Received: disc".
4. Add the `.caregiver-list` rule next to the other card rules.
5. Run the tour on all three phone sizes: it passes.

## 4. How to build it yourself

When a screen shows something you did not design (bullets, underlines, extra space), open the browser's developer tools, click the odd thing, and look at which rule draws it. If the rule is from the "user agent stylesheet", the app never styled that element: add the missing rule in your own CSS, next to the rules for similar parts.

## 5. How to run it

Runs in: your terminal, repo root
```bash
pnpm install --frozen-lockfile
pnpm --filter @tummy/web exec playwright test -c playwright.demo.config.ts e2e-demo/tour.spec.ts
```
The pictures land in `apps/web/tour-shots/`; look at the `who-is-logging` ones.
