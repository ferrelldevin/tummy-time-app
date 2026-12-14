# Writing the accessibility statement

Block 17 step 2 ends with "Write the accessibility statement." The hand audit on real phones in the same step needs people and phones, so this chapter writes the statement as a draft from what the code and the automatic checks show today, and lists the hand audit as not done.

**Where this stands.** A draft in `docs/accessibility-statement.md`, for the client and the study team. It claims no conformance level until the hand check is done.

## 1. What was built

| Change | Where |
|---|---|
| The draft statement | `docs/accessibility-statement.md` |
| The bottom bar's labels and the lesson number badge at the smallest text size, not below it | `apps/web/src/styles.css` |
| A test that no stylesheet sets text below 1rem | `apps/web/src/design/tokens.test.ts` |
| Getting started moves focus to the first choice after Next with no answer | `apps/web/src/pages/start/GettingStarted.tsx`, test in `apps/web/src/pages/demo-screens.test.tsx` |
| A choice can name the form's error and take a ref | `apps/web/src/components/Choice.tsx` |
| Who is using this phone focuses its first choice after a missed answer, and clears the error once one is picked | `apps/web/src/pages/caregivers/WhoIsUsing.tsx`, tests in `apps/web/src/pages/caregivers/caregivers.test.tsx` |

## 2. Why this way

**Claim only what is checked.** A statement that says "meets WCAG 2.2 AA" is a promise families and the university rely on. Automatic tools find only part of the problems; the rest needs a person with a screen reader on a real phone. So the statement says the app aims for AA, lists each automatic check and when it runs, and says plainly that the hand check has not been done.

**Every claim was checked against the code, and the review found more.** For example, text sizes are in `rem`, so the browser's text size control works, but nothing in the styles uses Apple's system body font, so the iPhone-wide Larger Text setting does not reach the app. The statement says that, under "Known gaps", instead of claiming the phone's text setting works. The high-contrast claim is limited to Windows themes, and the known gaps say the styles are checked as code, not in a real theme. The independent review then found two style rules that set text below the base size (the bottom bar's labels and the lesson number badge), so the claim "none is smaller" was false. Both now use the smallest size token, and a new test in `src/design/tokens.test.ts` reads every stylesheet and fails on any smaller size. It also found that the reading-level, list and contrast lines claimed more than their tests check; they now say exactly what each test covers.

A second review found that "the screen reader moves to the first problem" held for the account and log forms but not for Getting started, where focus stayed on Next. The root fix was in the screen, not the statement: Getting started now moves focus to the first choice, which a screen reader reads with the question and the error. The same review found the size test missed the `font:` shorthand, so the test now reads each rule through the shared CSS reader and checks both. A third review found that phone screen readers often skip a fieldset's description, so the error was not said on a second miss. Now each choice names the error itself, and Who is using this phone sends focus to its first choice as well. A fourth review found that picking a relationship left its error in place, so every choice kept naming it; the error now clears on a pick, and "None of these" takes only the error link, not the first choice's ref.

### The code changes, old -> new

The bottom bar's labels (`styles.css`, `.bar-item`):

```css
/* old */ font-size: 0.9375rem;
/* new */ font-size: var(--font-size-small); /* 1rem */
```

The lesson number badge (`styles.css`, `.lesson-row__num`):

```css
/* old */ font-size: 0.875rem;
/* new */ font-size: var(--font-size-small);
```

Getting started, after Next with no answer (`GettingStarted.tsx`):

```tsx
// old: only show the error; focus stays on Next
if (!answered) {
  setMissing(true);
  return;
}

// new: send focus to the first choice with the shared hook the account and log forms use
if (!answered) {
  setMissing(true);
  focusAfterSubmit(firstChoice);
  return;
}
```

Each choice names the error itself (`Choice.tsx`, used by Getting started and Who is using this phone):

```tsx
// old: only the fieldset had aria-describedby, which phone screen readers often skip
<input className="choice__input" type={type} name={name} checked={checked} ... />

// new: while a problem shows, every choice points at the error
<input ref={ref} className="choice__input" type={type} name={name} checked={checked}
  {...(describedBy ? { "aria-describedby": describedBy } : {})} ... />
```

Who is using this phone used to send focus to the question's legend. It now sends it to the first choice too, so both choice forms work the same way (`WhoIsUsing.tsx`):

```tsx
// old: the ref sat on the legend
const relationshipRef = useRef<HTMLLegendElement>(null);
<legend ref={relationshipRef} tabIndex={-1} className="question__title">

// new: the ref sits on the first choice, and every choice names the error
const relationshipRef = useRef<HTMLInputElement>(null);
<legend className="question__title">
<Choice {...(i === 0 ? { ref: relationshipRef } : {})}
  {...(problems.relationship ? { describedBy: summaryId } : {})} ... />
```

Picking a relationship now clears that error, as picking a name already did, so no choice keeps naming an error that is fixed.

The size test (`tokens.test.ts`) is new. It reads every `.css` file under `src`, splits each into rules with `src/test/css-rules.ts` (which drops comments), and fails on any `font-size`, or size inside a `font` shorthand, that is not a `--font-size` token, `100%`, `inherit` or at least `1rem`, and on any rule outside `tokens.css` that sets a `--font-size` token again. To see it work, change one size back to `0.875rem` and run it: it fails and names the rule.

**The W3C's structure.** The sections follow the W3C's guidance on accessibility statements: the goal, what works, how it is checked, known gaps, and how to give feedback. The contact is a marked gap for the study team.

## 3. Steps in order

1. Read the manual phone pass checklist, the design tokens test, the styles and the browser tests to list what is actually checked.
2. Wrote each "what the app does" line, then looked for the code or test behind it. Removed or narrowed two lines that the code did not support.
3. Listed the known gaps from the build plan and the parked items.
4. Fixed the first review's findings: raised two text sizes to the base size, added the stylesheet size test, and narrowed three lines to what their tests check.
5. Fixed the second review's findings: focus on a missed answer in Getting started, the `font:` shorthand in the size test, and the old -> new code in this chapter.
6. Fixed the third review's findings: every choice names the error, both choice forms use the shared focus hook and the same target, and the size test catches a token set again outside `tokens.css`.
7. Fixed the fourth review's findings: picking a relationship clears its error, and "None of these" takes only the error link, not the first choice's ref.

## 4. Build it yourself

- Start from the checks, not the guideline list. For each check, write one line on what it proves. What no check proves goes under known gaps.
- Search the CSS for `prefers-reduced-motion`, `forced-colors` and font units before writing a line about motion, contrast themes or text size.

## 5. Run it

To see the checks the statement lists: `cd apps/web && npx vitest run src/design src/strings src/content src/list-semantics.test.ts`.

## 6. What is not done

- The hand check with VoiceOver and TalkBack (`docs/testing/manual-phone-and-screen-reader-pass.md`).
- iPhone Larger Text support.
- The contact line, and the client's review.

Written with AI assistance. Waiting for review by Devin Ferrell.
