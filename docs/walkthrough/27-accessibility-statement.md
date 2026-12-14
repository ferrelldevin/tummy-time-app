# Writing the accessibility statement

Block 17 step 2 ends with "Write the accessibility statement." The hand audit on real phones in the same step needs people and phones, so this chapter writes the statement as a draft from what the code and the automatic checks show today, and lists the hand audit as not done.

**Where this stands.** A draft in `docs/accessibility-statement.md`, for the client and the study team. It claims no conformance level until the hand check is done.

## 1. What was built

| Change | Where |
|---|---|
| The draft statement | `docs/accessibility-statement.md` |
| The bottom bar's labels and the lesson number badge at the smallest text size, not below it | `apps/web/src/styles.css` |
| A test that no stylesheet sets text below 1rem | `apps/web/src/design/tokens.test.ts` |

## 2. Why this way

**Claim only what is checked.** A statement that says "meets WCAG 2.2 AA" is a promise families and the university rely on. Automatic tools find only part of the problems; the rest needs a person with a screen reader on a real phone. So the statement says the app aims for AA, lists each automatic check and when it runs, and says plainly that the hand check has not been done.

**Every claim was checked against the code, and the review found more.** For example, text sizes are in `rem`, so the browser's text size control works, but nothing in the styles uses Apple's system body font, so the iPhone-wide Larger Text setting does not reach the app. The statement says that, under "Known gaps", instead of claiming the phone's text setting works. The high-contrast claim is limited to Windows themes, and the known gaps say the styles are checked as code, not in a real theme. The independent review then found two style rules that set text below the base size (the bottom bar's labels and the lesson number badge), so the claim "none is smaller" was false. Both now use the smallest size token, and a new test in `src/design/tokens.test.ts` reads every stylesheet and fails on any smaller size. It also found that the reading-level, list and contrast lines claimed more than their tests check; they now say exactly what each test covers.

**The W3C's structure.** The sections follow the W3C's guidance on accessibility statements: the goal, what works, how it is checked, known gaps, and how to give feedback. The contact is a marked gap for the study team.

## 3. Steps in order

1. Read the manual phone pass checklist, the design tokens test, the styles and the browser tests to list what is actually checked.
2. Wrote each "what the app does" line, then looked for the code or test behind it. Removed or narrowed two lines that the code did not support.
3. Listed the known gaps from the build plan and the parked items.
4. Fixed the review's findings: raised two text sizes to the base size, added the stylesheet size test, and narrowed three lines to what their tests check.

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
