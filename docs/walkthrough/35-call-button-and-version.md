# A tap-to-call 911 button, and each build's commit on About

Two small changes. The "When to call" screen gets a real "Call 911" button under the emergency line, so a parent can dial in one tap instead of reading the line and then opening the phone app. And every build now carries the commit it was made from, shown on About as one plain line ("Version: abc1234"), so anyone looking at a phone can tell which build it runs.

**Where this stands.** No medical wording changed or added. The emergency line is the same fixed sentence. The "Call today" list is still the labeled placeholder with its draft label; the real list comes from the client's clinicians. No stored fields, routes or network calls changed.

## 1. What was built

| Change | Where |
|---|---|
| A "Call 911" link (`<a href="tel:911">`) under the emergency line, drawn as a large button in the urgent red with white words and the phone icon | `apps/web/src/pages/WhenToCall.tsx`, `styles.css` (`.btn--call`), `strings/en.ts` (`whenToCall.call911`) |
| Tests that the link is there on every kind of card (placeholder, approved, file not readable), points to `tel:911`, is named "Call 911", takes keyboard focus, sits right under the line, and is the only phone link; the existing axe runs now cover it | `apps/web/src/pages/WhenToCall.test.tsx` |
| A build-time constant `__BUILD_COMMIT__`: the short commit (7 characters), or `dev` | `apps/web/vite.config.ts` (`shortCommit()`), `src/globals.d.ts` |
| One line on About: "Version: {commit}" | `apps/web/src/pages/About.tsx`, `strings/en.ts` (`about.version`) |
| Tests that About shows the line with this build's commit, that it holds no date, and that About passes axe | `apps/web/src/pages/About.test.tsx` (new) |

## 2. Why this way

**A real link, not a button with a script.** `tel:911` is a plain link. Every phone already knows what to do with it: it opens the dialer with 911 filled in, and the person still presses call. No script runs when it is tapped, so it works offline. A desktop browser with no phone app just does nothing harmful. Because it is an `<a>` with an `href`, it is in the tab order and a screen reader calls it a link, with no extra ARIA.

**No new words.** The button says "Call 911": the last words of the fixed line ("Trouble breathing or turning blue: call 911."), so it says nothing the line does not already say. A test checks that the line still ends with the button's words. The button is a sibling of the line, not inside it, so the line's own text (which the browser tests read through `data-testid="emergency-line"`) is unchanged. The phone icon is `aria-hidden`, so the accessible name is just "Call 911".

**The urgent red, on the one screen it belongs to.** The design tokens keep `--color-urgent` for "When to call" alone (`tokens.css`), and `tokens.test.ts` already checks that white on it meets contrast in both light and dark themes. The button uses that pair. It is `btn--large` (3.75rem tall, over the 44 px tap target) and full width, so it is easy to hit with a thumb. The focus ring is the app's usual blue ring, set a little further out (`outline-offset: 0.25rem`) so it sits on the card's pale tint, where it shows, and not on the red.

**The other 911 line stays as it is.** The quick-start basics for a new caregiver also say "Trouble breathing or turning blue: call 911." Making only "call 911" a link there would split the sentence into two parts, which changes how it reads out and breaks the test that finds the sentence whole. That screen already links to "When to call", where the button is, so it was left alone.

**Content Security Policy does not block it.** The CSP (`infra/nginx-security-headers.conf`, checked by `e2e/policy.spec.ts`) controls what a page loads: scripts, styles, images, connections, form posts. Following a link is navigation, which none of those rules cover, so `tel:` needs no change to the policy.

**A commit, never a date.** `CLAUDE.md` bars dates and time frames in anything meant for the client, so the stamp is the commit only. There is no build time.

**Where the commit comes from, in order.**
1. `GITHUB_SHA`: GitHub Actions sets it, so the CI demo build and the release build get it.
2. `TUMMY_BUILD_ID`, when it looks like a commit: `infra/deploy.sh` sets it to the commit for the Docker build. That build copies the files without the `.git` folder, so step 3 cannot work there; without this step the live site would show "dev".
3. `git rev-parse --short=7 HEAD`: a build on your own computer.
4. `dev`: none of these worked.

Only lowercase hex of 7 to 40 characters is taken, then cut to 7, so nothing but a commit can reach the page. The value goes in through Vite's `define`, the same way as `__SITE_BANNER__` and `__DEMO__`: Vite swaps the name for the text at build time, so there is no runtime lookup and the bundle grows by a few bytes. Vitest reads the same config, so the unit test sees the same value the build would.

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

`apps/web/src/strings/en.ts`, two new strings:

```
whenToCall: { emergencyLine, ... }            ->  whenToCall: { emergencyLine, call911: "Call 911", ... }
about: { credits: "...", ... }                ->  about: { credits: "...", version: "Version: {commit}", ... }
```

`apps/web/src/styles.css`, after `.emergency-line`:

```
(nothing)                                     ->  .btn--call { margin-top; background and border:
                                                    --color-urgent; color: --color-on-urgent;
                                                    text-decoration: none; box-shadow }
                                                  .btn--call:focus-visible { outline-offset: 0.25rem }
```

`apps/web/vite.config.ts`, the build constants:

```
define: {                                     ->  define: {
  __SITE_BANNER__, __DEMO__, __APP_VERSION__,       __SITE_BANNER__, __DEMO__, __APP_VERSION__,
}                                                   __BUILD_COMMIT__: JSON.stringify(shortCommit()),
                                                  }
```

`apps/web/src/globals.d.ts`:

```
(nothing)                                     ->  declare const __BUILD_COMMIT__: string;
```

`apps/web/src/pages/About.tsx`, under the credits line:

```
<p className="fine-print">{en.about.credits}</p>  ->  <p className="fine-print">{en.about.credits}</p>
                                                      <p className="fine-print" data-testid="build-version">
                                                        {fill(en.about.version, { commit: __BUILD_COMMIT__ })}
                                                      </p>
```

## 4. Build it yourself

1. Under the line you want people to act on, add `<a href="tel:911">` with your button classes. Keep its words in the string catalog. Put it next to the line, not inside it, so the line's text stays the same.
2. Give it the colors that mean "urgent" in your design, and check white on that color meets 4.5 to 1. Make it at least 44 px tall. Check its focus ring shows against whatever is around it.
3. Write tests with Testing Library: `getByRole("link", { name: /call 911/i })`, then check its `href`, that `focus()` lands on it, and run axe on the screen.
4. In `vite.config.ts`, write a small function that returns the short commit: read `GITHUB_SHA`, then your deploy's own variable, then run `git rev-parse --short=7 HEAD` with `execFileSync` inside a `try`, and return `"dev"` if all fail. Keep only hex.
5. Add `__BUILD_COMMIT__: JSON.stringify(value)` to `define`, and `declare const __BUILD_COMMIT__: string;` in your globals file so TypeScript knows it.
6. Show it with a catalog string that has a `{commit}` slot, and test that the screen shows `Version: ${__BUILD_COMMIT__}`.

## 5. Run it

```
pnpm install --frozen-lockfile
pnpm build:shared
cd apps/web && npx vitest run src/pages/WhenToCall.test.tsx src/pages/About.test.tsx
cd ../.. && pnpm build:demo
```

Serve `apps/web/dist-demo/` from any static server and open it on a phone. On "When to call", tap "Call 911": the phone's dialer opens with 911 filled in (do not press call). Open About: the last line reads "Version:" and the commit you built. To see where the value comes from, build once with `GITHUB_SHA=abcdef0123456789 pnpm build:demo` and find "abcdef0" on About.

## Credits

The phone icon is Phosphor Icons 2.1.1 (MIT), already in the app and in `CREDITS.md`. No new library or asset.

Written with AI assistance and reviewed by Devin Ferrell.
