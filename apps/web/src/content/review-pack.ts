import type {
  Lesson,
  LessonPhoto,
  LessonScreen,
  SafetyCard,
  WordListSignOffs,
} from "@tummy/shared";
import type { en } from "../strings/en";

/**
 * The clinical review pack (Block 14): every word a caregiver can read that a clinician must
 * approve, in one printable page. Lessons, the "Baby crying?" coach and the "When to call" card.
 *
 * The clinician marks each item "Approve" or "Change" and signs it. Approved items then get
 * `status: approved`, `approvedBy` and `approvedOn` in their content file (docs/adding-a-lesson.md),
 * which is the only thing that takes the placeholder label off a screen. The coach and the lines
 * on every lesson live in the word list; their sign-off goes in content/word-list-signoffs.json
 * (ADR 0019), and the pack shows every word that sign-off covers.
 *
 * Pure: it takes the parsed content and returns HTML. It adds no date of its own: the pack names
 * each lesson's content version, which is what an approval is tied to. Every piece of content is
 * escaped, the page loads nothing from anywhere, and it prints on plain paper.
 */

export interface ReviewPackInput {
  lessons: readonly Lesson[];
  card: SafetyCard;
  strings: typeof en;
  wordList: WordListSignOffs;
}

/** A word-list group's sign-off, worded as a lesson's is. */
const approvalText = (signOff: WordListSignOffs["baby-crying"]) =>
  signOff.status === "approved"
    ? `Approved by ${escape(signOff.approvedBy ?? "?")} on ${escape(signOff.approvedOn ?? "?")}`
    : "Not yet approved";

const escape = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/**
 * The text as written, so nothing a mark changes (for example "<30" or "*not*") is hidden from
 * the clinician. Only links are shown as "words (address)".
 */
const words = (s: string) => s.replace(/\[([^\]]*)\]\(([^)]*)\)/g, "$1 ($2)").trim();

/** A line of text, with a care-team gap called out so it cannot be missed. */
function line(label: string, text: string): string {
  const t = words(text);
  const gap = /^["'*_]*CARE TEAM:/i.test(t);
  return `<div class="row${gap ? " gap" : ""}"><span class="label">${escape(label)}</span><span class="text">${escape(t)}</span></div>`;
}

/** A photo's description (from the word list) and credit, when a screen has one (ADR 0017). */
function photoLines(at: string, photo: LessonPhoto | undefined, strings: typeof en): string[] {
  if (!photo) return [];
  return [
    line(
      `${at}, photo: what it shows`,
      strings.photoAlt[photo.alt] ?? `(no description in the word list for "${photo.alt}")`,
    ),
    line(`${at}, photo: credit`, photo.credit),
  ];
}

/** A quick check's lines: the same labels on a scrolling page and on a check screen. */
function checkLines(
  label: string,
  c: Pick<Lesson["checks"][number], "question" | "choices" | "explain">,
) {
  return [
    line(`${label}: question`, c.question),
    ...c.choices.map((ch, j) =>
      line(`${label}: choice ${String(j + 1)}${ch.right ? " (right answer)" : ""}`, ch.text),
    ),
    line(`${label}: explanation`, c.explain),
  ];
}

function screenLines(
  screen: LessonScreen,
  n: number,
  screens: readonly LessonScreen[],
  strings: typeof en,
): string[] {
  const at = `Screen ${String(n)}`;
  switch (screen.type) {
    case "intro":
      return [
        ...photoLines(at, screen.photo, strings),
        // With no text, the intro shows the goal, which is listed at the top.
        line(`${at}, opening`, screen.text ?? "(shows the goal)"),
      ];
    case "learn":
      return [
        ...(screen.heading ? [line(`${at}, learn: heading`, screen.heading)] : []),
        line(`${at}, learn`, screen.text),
        ...(screen.transcript ? [line(`${at}, video transcript`, screen.transcript)] : []),
        ...(screen.videoPlanned
          ? [line(`${at}, video still to make (shown to families)`, screen.videoPlanned)]
          : []),
      ];
    case "sort":
      return [
        line(`${at}, sort: question`, screen.question),
        line(`${at}, sort: groups`, screen.groups.join(" / ")),
        ...screen.items.flatMap((item, i) => [
          line(`${at}, picture ${String(i + 1)}: what it shows`, item.alt),
          line(`${at}, picture ${String(i + 1)}: right group`, item.answer),
          line(`${at}, picture ${String(i + 1)}: explanation`, item.explain),
        ]),
      ];
    case "remember":
      return [
        ...screen.panels.flatMap((p, i) => [
          ...photoLines(`${at}, remember ${String(i + 1)}`, p.photo, strings),
          line(`${at}, remember ${String(i + 1)}: heading`, p.heading),
          line(`${at}, remember ${String(i + 1)}`, p.text),
        ]),
        ...(screen.note ? [line(`${at}, note`, screen.note)] : []),
      ];
    case "steps": {
      // Numbered as the caregiver sees them: on from the steps screens before this one.
      const first =
        screens.slice(0, n - 1).reduce((k, s) => k + (s.type === "steps" ? s.steps.length : 0), 0) +
        1;
      return screen.steps.flatMap((step, i) => [
        line(`${at}, step ${String(first + i)}`, step.text),
        ...(step.alt
          ? [line(`${at}, step ${String(first + i)}: picture description`, step.alt)]
          : []),
      ]);
    }
    case "check": {
      const k = screens.slice(0, n).filter((s) => s.type === "check").length;
      return checkLines(`${at}, quick check ${String(k)}`, screen);
    }
    case "try":
      return [
        ...photoLines(at, screen.photo, strings),
        line(`${at}, try it: heading`, screen.heading),
        line(`${at}, try it`, screen.text),
        ...(screen.careTeam
          ? [line(`${at}, care team to fill in`, `CARE TEAM: ${screen.careTeam}`)]
          : []),
      ];
    case "finish":
      return [
        ...photoLines(at, screen.photo, strings),
        ...(screen.text ? [line(`${at}, closing`, screen.text)] : []),
      ];
  }
}

function lessonSection(lesson: Lesson, strings: typeof en): string {
  const name = lesson.code ? `${lesson.code}. ${lesson.title}` : lesson.title;
  const status =
    lesson.status === "approved"
      ? `Approved by ${lesson.approvedBy ?? "?"} on ${lesson.approvedOn ?? "?"}`
      : "Not yet approved";
  if (lesson.planned) {
    return `<section class="item planned" id="${escape(lesson.id)}"><h2>${escape(name)}</h2><p class="meta">Not written yet. Nothing to review.</p></section>`;
  }
  const rows = [
    line("Title", lesson.title),
    line("Goal", lesson.goal),
    ...lesson.body
      .split(/\n\s*\n/)
      .filter((p) => p.trim() !== "")
      .map((p, i) => line(`Text, part ${String(i + 1)}`, p)),
    ...lesson.steps.flatMap((s, i) => [
      line(`Step ${String(i + 1)}`, s.text),
      ...(s.alt ? [line(`Step ${String(i + 1)}: picture description`, s.alt)] : []),
    ]),
    ...(lesson.transcript ? [line("Video transcript", lesson.transcript)] : []),
    ...(lesson.videoPlanned
      ? [line("Video still to make (shown to families)", lesson.videoPlanned)]
      : []),
    ...(lesson.screens ?? []).flatMap((s, i, all) => screenLines(s, i + 1, all, strings)),
    ...lesson.checks.flatMap((c, i) => checkLines(`Quick check ${String(i + 1)}`, c)),
  ];
  return `<section class="item" id="${escape(lesson.id)}">
<h2>${escape(name)}</h2>
<p class="meta">File: content/lessons/${escape(lesson.id)}.md · Content version ${String(lesson.version)} · ${escape(status)}</p>
${rows.join("\n")}
${decision()}
</section>`;
}

/** The boxes the clinician fills in for one item. */
const decision = () => `<div class="decision">
<span class="box">☐ Approve as written</span><span class="box">☐ Change (write the change above or here)</span>
<div class="sign"><span>Name</span><span>Signature</span><span>Date</span></div>
</div>`;

// The coach and the every-lesson lines are signed off as word-list groups (ADR 0019). Each row
// is one string of the group, as written, so the pack shows exactly the words the sign-off
// covers: a test compares these rows with wordListWords in both directions.

function coachSection(
  t: (typeof en)["babyCrying"],
  signOff: WordListSignOffs["baby-crying"],
): string {
  const rows = [
    line("Screen title", t.title),
    line("Opening", t.intro),
    line("Step counter", t.stepLabel),
    line("Step: breathe, heading", t.breatheTitle),
    line("Step: breathe, text", t.breatheBody),
    line("Breathing prompt", t.breatheIn),
    line("Breathing prompt", t.breatheOut),
    line("Read aloud by screen readers during breathing", t.breatheCount),
    line("Button", t.breatheStart),
    line("Button, when the breaths are done", t.breatheDone),
    line("Step: try one thing, heading", t.tryTitle),
    line("Step: try one thing, text", t.tryBody),
    ...t.ideas.map((idea, i) => line(`Idea ${String(i + 1)}`, idea)),
    line("Label under the ideas", t.ideasDraft),
    line("Button", t.startTimer),
    line("Button, when a timer is already running", t.backToTimer),
    line("Button, before the first lesson opens the timer", t.firstLesson),
    line("Step: how is it going", t.howTitle),
    line("Button", t.better),
    line("Button", t.stillCrying),
    line("Link", t.callLink),
    line("If still crying, heading", t.stopTitle),
    line("If still crying, text", t.stopBody),
    line("If still crying, under the text", t.stopCounts),
    line("Button", t.again),
    line("If better, heading", t.goodTitle),
    line("If better, text", t.goodBody),
    line("Button", t.backHome),
  ];
  return `<section class="item" id="baby-crying">
<h2>"Baby crying? Try this" coach</h2>
<p class="meta">Words: apps/web/src/strings/en.ts, babyCrying · Sign-off: content/word-list-signoffs.json, "baby-crying" · Shown from Home and from a running timer · ${approvalText(signOff)}</p>
${rows.join("\n")}
${decision()}
</section>`;
}

/** Lines the app shows on every lesson, whatever the lesson. One approval covers them all. */
function sharedSection(strings: typeof en, signOff: WordListSignOffs["every-lesson"]): string {
  const { lessons, guided } = strings;
  const rows = [
    line("End of every lesson", lessons.getHelp),
    line("Next to a care-team gap", lessons.careTeamNote),
    line("Where a video will go, heading", lessons.videoSoon),
    line("Where a video will go, text", lessons.videoSoonBody),
    line("Where a video will go, after the text", lessons.captionsSoon),
    line("Before a planned video's description", lessons.videoPlannedLabel),
    line("Under a photo ({credit} is the photo's credit)", guided.photoCredit),
    line("Before the questions", lessons.checkIntro),
    line("Try-it activity: button", guided.tryDid),
    line("Try-it activity: button", guided.tryLater),
    line("After a try-it activity: question", guided.howTitle),
    ...Object.values(guided.how).map((choice, i) =>
      line(`After a try-it activity: answer ${String(i + 1)}`, choice),
    ),
    line("After a try-it activity: button", guided.howSkip),
    line("After an answer", guided.savedDone),
    line("After skipping or saving for later", guided.savedLater),
    line("Check-in about an activity saved for later: heading", guided.checkInTitle),
    line("Check-in: text ({activity} is the activity's name)", guided.checkInBody),
    line("Check-in: button", guided.checkInYes),
    line("Check-in: button", guided.checkInNotYet),
    line("Check-in: button", guided.checkInGo),
    line("Check-in: button", guided.checkInClose),
  ];
  return `<section class="item" id="every-lesson">
<h2>Lines shown on every lesson</h2>
<p class="meta">Words: apps/web/src/strings/en.ts · Sign-off: content/word-list-signoffs.json, "every-lesson" · ${approvalText(signOff)}</p>
${rows.join("\n")}
${decision()}
</section>`;
}

function cardSection(card: SafetyCard, t: (typeof en)["whenToCall"]): string {
  const status = card.status === "approved" ? "Approved" : "Not yet approved";
  const rows = [
    line("Emergency line (fixed, always shown)", card.emergencyLine),
    line("List heading", t.callTodayHeading),
    ...card.callToday.map((item, i) => line(`Call today ${String(i + 1)}`, item)),
    line("Under the list", t.getHelp),
    line("Under the list", t.notAdvice),
  ];
  return `<section class="item" id="when-to-call">
<h2>"When to call" card</h2>
<p class="meta">File: content/safety-card.json · ${status}</p>
${rows.join("\n")}
${decision()}
</section>`;
}

const STYLE = `
body{font:11pt/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1a2128;max-width:52rem;margin:2rem auto;padding:0 1rem}
h1{font-size:1.6rem;margin:0 0 .25rem}h2{font-size:1.2rem;margin:0 0 .25rem}
.how{border:1px solid #76818c;padding:.75rem 1rem;margin:1rem 0 2rem}
.how li{margin:.2rem 0}
.item{border-top:2px solid #1a2128;padding-top:1rem;margin-top:2rem;break-inside:auto}
.planned{border-top:1px dashed #76818c;color:#4b5560}
.meta{color:#4b5560;font-size:.9rem;margin:0 0 .75rem}
.row{display:grid;grid-template-columns:13rem 1fr;gap:.75rem;padding:.35rem 0;border-bottom:1px solid #d9dee3;break-inside:avoid}
.label{color:#4b5560;font-size:.9rem}
.text{white-space:pre-line}
.gap{background:#fff4e5;border:1px dashed #d4500a;border-radius:.375rem;padding-left:.5rem;padding-right:.5rem}
.decision{margin-top:.75rem;padding:.5rem;border:1px solid #76818c;break-inside:avoid}
.box{display:inline-block;margin-right:2rem}
.sign{display:grid;grid-template-columns:1fr 1fr 1fr;gap:1rem;margin-top:1.5rem}
.sign span{border-top:1px solid #1a2128;padding-top:.2rem;font-size:.85rem;color:#4b5560}
nav ol{columns:2}
@media print{body{margin:0;max-width:none}.item{break-before:page}nav{break-after:page}}
`;

export function reviewPackHtml({ lessons, card, strings, wordList }: ReviewPackInput): string {
  const written = lessons.filter((l) => !l.planned);
  const planned = lessons.filter((l) => l.planned);
  const toc = [...written, ...planned]
    .map(
      (l) =>
        `<li><a href="#${escape(l.id)}">${escape(l.code ? `${l.code}. ${l.title}` : l.title)}</a>${l.planned ? " (not written yet)" : ""}</li>`,
    )
    .concat([
      `<li><a href="#baby-crying">"Baby crying?" coach</a></li>`,
      `<li><a href="#when-to-call">"When to call" card</a></li>`,
    ])
    .join("");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>TeleTummy: content for clinical review</title>
<style>${STYLE}</style>
</head>
<body>
<h1>TeleTummy: content for clinical review</h1>
<p>Every word a caregiver can read in the app that needs a clinician's approval: ${String(written.length)} written lessons, the lines shown on every lesson, the "Baby crying?" coach and the "When to call" card.</p>
<div class="how">
<strong>How to review</strong>
<ol>
<li>Read each item as a tired parent at home would.</li>
<li>Tick <em>Approve as written</em>, or tick <em>Change</em> and write the change next to the line.</li>
<li>Lines marked in orange start with <strong>CARE TEAM</strong>: the app has a gap there that only the care team can fill. Please write what it should say.</li>
<li>Sign and date each item. An approval covers the words as printed here, and the content version shown under the item's title.</li>
</ol>
</div>
<nav><strong>Contents</strong><ol>${toc}</ol></nav>
${written.map((l) => lessonSection(l, strings)).join("\n")}
${sharedSection(strings, wordList["every-lesson"])}
${coachSection(strings.babyCrying, wordList["baby-crying"])}
${cardSection(card, strings.whenToCall)}
${planned.map((l) => lessonSection(l, strings)).join("\n")}
</body>
</html>
`;
}
