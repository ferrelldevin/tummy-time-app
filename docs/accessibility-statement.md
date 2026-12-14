# TeleTummy accessibility statement (draft)

**Bottom line.** TeleTummy aims to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA. Automatic checks for that run on every change. The check by hand on real phones with VoiceOver and TalkBack has not been done yet, so the app does not claim to meet AA until it is. This page is a draft for the client and the study team to review. It becomes the statement families can read once that hand check is done and the study team adds a contact.

## Who this is for

Parents and family caring for a baby born early, often tired, often holding the baby, often on an older phone. Some will use a screen reader, larger text, high-contrast settings, or one hand.

## What the app does today

- **Screen readers.** Every screen has one main heading, read first. Buttons and links have names. Lists are announced as lists on iPhone, with how many items. Problems on a form are read out, and the screen reader moves to the first one. The tummy time timer says once that it is running instead of reading the time every second.
- **Tap targets.** Buttons and links a finger has to hit are at least 44 by 44 pixels, larger than the 24 pixels WCAG 2.2 AA asks for. Links inside a sentence are the one exception WCAG allows.
- **Text size.** Every text size is set relative to the browser's base size, and none is smaller than it. Pinch zoom is not turned off, and the browser's own text size control (aA in Safari, text scaling in Chrome) makes the text larger.
- **Small screens.** The account and log screens are checked at 320 pixels wide, the narrowest common phone, and do not scroll sideways.
- **Color and contrast.** Text on its background is at least 4.5 to 1 in both the day and night themes. Lines and chart bars are at least 3 to 1. The app follows Windows high-contrast themes.
- **Motion.** Animations only run when the phone has not asked to reduce motion.
- **Plain words.** Screen text is written for a 6th to 8th grade reading level, and an automatic test fails any sentence above 8th grade.
- **Video.** Lesson videos are planned with captions and a written version. No videos are in the app yet.
- **Language.** The app is in English. Spanish is planned; the words are kept in one place so they can be translated.

## How this is checked

| Check | When it runs | What it covers |
|---|---|---|
| axe accessibility scan in unit tests | On every change | Every screen with its own test |
| axe scan in a real browser, phone-sized screen | On every change | The main screens, signed in and signed out |
| Screen tour on three phone sizes, light and dark | On every change | Every screen in the demo: axe, no sideways scrolling, no control under 44 pixels |
| Contrast test on the color palette | On every change | Every text, line and chart color in both themes |
| Reading-level test | On every change | Every sentence of screen text |
| List test for VoiceOver on iPhone | On every change | Every list the app's styles strip of bullets |
| By hand, real iPhone with VoiceOver and real Android phone with TalkBack | **Not done yet** | The checklist in `docs/testing/manual-phone-and-screen-reader-pass.md` |

Automatic checks find only part of what matters. A person using a screen reader on a real phone finds the rest, which is why the hand check is needed before the app claims AA.

## Known gaps

- The hand check with VoiceOver and TalkBack is not done.
- Not tested with people who use assistive technology day to day. Block 16 of the build plan plans testing with caregivers and NICU nurses; it should include at least one screen reader user if the study team can find one.
- Not yet checked on an older phone with a slow connection (Block 17, step 4).
- The lesson words, the "When to call" card and the crying coach are placeholders until a clinician signs them off. Their reading level is checked; their final wording is not set.
- On iPhone, the phone-wide Larger Text setting does not yet change the app's text. Safari's own text size control and zoom do.
- No videos yet, so captions and transcripts are not yet testable.
- The "When to call" emergency line cannot be tapped to call. Making it tappable changes medical wording and waits for a clinician or the client.

## Feedback and contact

STUDY TEAM TO ADD: who families contact about a problem using the app, and how.

## Standards and sources

- [WCAG 2.2](https://www.w3.org/TR/WCAG22/), level AA, from the W3C.
- [axe-core](https://github.com/dequelabs/axe-core) by Deque, used for the automatic scans (MPL-2.0).
- The statement's sections follow the W3C's [guidance on writing an accessibility statement](https://www.w3.org/WAI/planning/statements/).

Selection and arrangement by Devin Ferrell, produced with AI assistance. © 2026 Devin Ferrell.
