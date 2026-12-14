// The clinician's sign-offs, kept honest (Block 14).
//
// A lesson or the "When to call" card shows without the placeholder label only when its file says
// `status: approved`, with `approvedBy` and `approvedOn`. Two rules from the plan are kept here:
//
// 1. A content change after approval resets that item to placeholder. `pnpm content:versions`
//    records, in content/approvals.json, every sign-off date of each item with a fingerprint of the
//    words it covered (a new sign-off only when SIGN_OFF names the item). The record only grows:
//    going back to placeholder does not remove a date. Words that differ from what a recorded date
//    covered are refused, and a test fails, until the item is set back to placeholder or signed
//    off again on a later date.
// 2. A release with any unapproved item visible to caregivers cannot be tagged as final.
//    `releaseBlockers` lists them; scripts/check-release.mjs runs it on every `v*` tag.
//
// Every rule reads the content as the app reads it (the parsed lesson or card), never the raw
// text, so a YAML comment or a different spacing cannot make the rules and the app disagree.
// approvals.json holds dates and fingerprints only, never a name.
//
// Words that live in the app's word list, not in a content file, are signed off the same way
// (ADR 0019): the "Baby crying?" coach and the lines shown on every lesson have their status in
// content/word-list-signoffs.json, and a lesson's fingerprint includes the word-list descriptions
// of the photos it shows.
import { createHash } from "node:crypto";

export const APPROVED = "approved";

/** Not part of what an approval covers: the sign-off itself, and the research version number. */
const NOT_WORDS = new Set(["version", "status", "approvedBy", "approvedOn"]);

/** JSON with every object's keys sorted, at every depth, so key order never matters. */
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (typeof value === "number" && (!Number.isFinite(value) || Object.is(value, -0))) {
    throw new Error(`content-approvals: cannot fingerprint the number ${String(value)}`);
  }
  if (value !== null && typeof value === "object") {
    if (
      Object.getPrototypeOf(value) !== Object.prototype &&
      Object.getPrototypeOf(value) !== null
    ) {
      throw new Error("content-approvals: can only fingerprint plain data (JSON-like values)");
    }
    const keys = Object.keys(value)
      .filter((key) => value[key] !== undefined)
      .sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/**
 * A fingerprint of what an approval covers: a parsed lesson or card (as the app shows it), without
 * its version and sign-off fields. Every setting and the whole lesson text are in it.
 */
export function contentWords(parsed) {
  const words = Object.fromEntries(Object.entries(parsed).filter(([key]) => !NOT_WORDS.has(key)));
  return createHash("sha256").update(canonical(words)).digest("hex");
}

/** The word-list names of every photo a lesson shows, wherever on its screens it sits. */
function photoNames(value, names = new Set()) {
  if (Array.isArray(value)) {
    for (const entry of value) photoNames(entry, names);
  } else if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      if (key === "photo" && entry !== null && typeof entry === "object") {
        if (typeof entry.alt === "string") names.add(entry.alt);
      } else {
        photoNames(entry, names);
      }
    }
  }
  return names;
}

/** The word-list groups signed off in content/word-list-signoffs.json, in a fixed order. */
export const WORD_LIST_TITLES = {
  "baby-crying": '"Baby crying?" coach',
  "every-lesson": "Lines shown on every lesson",
};

/**
 * Each item a clinician signs off, as the app reads it now: one per parsed lesson, one for the
 * parsed safety card, and one per word-list group. The keys are paths under content/ (a lesson's
 * file is named after its id) or `word-list/<group>`.
 *
 * `wordList` (ADR 0019) has the word-list sign-offs (the parsed word-list-signoffs.json), the
 * words each group covers, and the photo descriptions. A lesson that shows a photo is
 * fingerprinted with that photo's description, so changing the description in the word list
 * counts as changing the lesson. Without `wordList`, only lessons and the card are listed.
 */
export function approvalItems(lessons, card, wordList) {
  const item = (key, parsed) => ({
    key,
    status: parsed.status,
    approvedOn: parsed.approvedOn,
    words: contentWords(parsed),
  });
  const photoAlt = wordList?.photoAlt ?? {};
  const withPhotos = (lesson) => {
    const names = [...photoNames(lesson)].sort();
    if (names.length === 0) return lesson;
    // A missing description is a failing content test; here it fingerprints as null.
    return { ...lesson, photoAlt: Object.fromEntries(names.map((n) => [n, photoAlt[n] ?? null])) };
  };
  const groups = wordList
    ? Object.keys(WORD_LIST_TITLES).map((group) => {
        const signOff = wordList.signOffs[group];
        const words = wordList.words[group];
        if (!signOff || !words) throw new Error(`content-approvals: no word-list group ${group}`);
        return item(`word-list/${group}`, { ...signOff, words });
      })
    : [];
  return [
    ...lessons
      .map((lesson) => item(`lessons/${lesson.id}.md`, withPhotos(lesson)))
      .sort((a, b) => a.key.localeCompare(b.key)),
    item("safety-card.json", card),
    ...groups,
  ];
}

/**
 * A recorded key with no item now: a signed-off lesson was renamed or removed. Its new name would
 * start with no record, so its sign-off history would be lost; the build stops instead.
 */
function orphanProblems(items, recorded) {
  const keys = new Set(items.map((item) => item.key));
  return Object.keys(recorded)
    .filter((key) => !keys.has(key))
    .map(
      (key) =>
        `${key} has sign-offs recorded but no file now. A signed-off item cannot be renamed or ` +
        `removed by the scripts: whoever approves merges edits content/approvals.json by hand, ` +
        `with the reason in the pull request.`,
    );
}

/** The latest date in an item's record (dates are written YYYY-MM-DD, so they sort as text). */
const latest = (history) => Object.keys(history).sort().at(-1);

/** The problem with an approved item against its record, or null. Shared by the script and the test. */
function signOffProblem(item, history) {
  const covered = history[item.approvedOn];
  if (covered !== undefined && covered !== item.words) {
    return (
      `${item.key}: its words changed after the sign-off on ${item.approvedOn}. Set its status back ` +
      `to placeholder and remove approvedBy and approvedOn until a clinician signs off on the new ` +
      `words, then record that sign-off with its own date.`
    );
  }
  const last = latest(history);
  if (covered === undefined && last !== undefined && item.approvedOn <= last) {
    return (
      `${item.key}: its sign-off date ${item.approvedOn} is not after the last one recorded ` +
      `(${last}). A new sign-off needs a later date.`
    );
  }
  return null;
}

/**
 * The record to write, from each item as it is now and the record so far.
 * `items` is a list of { key, status, approvedOn, words }; `previous` maps each key to
 * { date: fingerprint }. Returns { next, problems }.
 *
 * - Every date already recorded stays, whatever the item's status now.
 * - Approved, with words its date already covers: nothing new.
 * - Approved, with words that differ from what its date covered: refused.
 * - Approved, with a new date that is not later than the item's last: refused.
 * - Approved, with a new later date: recorded only if `signOff` names the item. Recording a
 *   sign-off is a person saying "the clinician signed off on these words on this date", so it is
 *   never a side effect of recording versions. A copied file that still says `approved` is
 *   refused until someone names it, and every new line shows in the pull request for review.
 *   The record cannot prove a sign-off happened; that check is the reviewer's.
 * - A name in `signOff` with no new sign-off to record is refused, so a typo is never silent.
 * - With `today` (YYYY-MM-DD), a sign-off dated after it is refused: a mistyped year would
 *   otherwise stay in the record for good and push every later sign-off past it.
 */
export function nextApprovals(items, previous, { today, signOff = [] } = {}) {
  const next = structuredClone(previous);
  const problems = orphanProblems(items, previous);
  const named = new Set(signOff);
  const recorded = new Set();
  const refused = new Set();
  for (const item of items) {
    if (item.status !== APPROVED) continue;
    if (today !== undefined && item.approvedOn > today) {
      refused.add(item.key);
      problems.push(
        `${item.key}: its sign-off date ${item.approvedOn} is after today (${today}). Check the date.`,
      );
      continue;
    }
    const history = next[item.key] ?? {};
    const problem = signOffProblem(item, history);
    if (problem) {
      refused.add(item.key);
      problems.push(problem);
      continue;
    }
    if (history[item.approvedOn] !== undefined) continue;
    if (!named.has(item.key)) {
      problems.push(
        `${item.key} says approved on ${item.approvedOn}, but that sign-off is not recorded. If a ` +
          `clinician signed off on these exact words on that date, record it with ` +
          `SIGN_OFF=${item.key} pnpm content:versions. If not (for example, the file was copied ` +
          `from an approved one), set its status back to placeholder.`,
      );
      continue;
    }
    next[item.key] = { ...history, [item.approvedOn]: item.words };
    recorded.add(item.key);
  }
  for (const key of named) {
    if (!recorded.has(key) && !refused.has(key)) {
      problems.push(`SIGN_OFF names ${key}, but it has no new sign-off to record.`);
    }
  }
  const sorted = Object.fromEntries(
    Object.entries(next)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, history]) => [
        key,
        Object.fromEntries(Object.entries(history).sort(([a], [b]) => a.localeCompare(b))),
      ]),
  );
  return { next: sorted, problems };
}

/**
 * What a test checks against the committed record: every approved item's date is recorded, for
 * exactly the words it has now. Going back to words an earlier date covered, with that date,
 * passes: those words were signed off.
 */
export function approvalProblems(items, recorded) {
  const problems = orphanProblems(items, recorded);
  for (const item of items) {
    if (item.status !== APPROVED) continue;
    const history = recorded[item.key] ?? {};
    if (history[item.approvedOn] === undefined) {
      problems.push(
        signOffProblem(item, history) ??
          `${item.key} is approved on ${item.approvedOn}, but that sign-off is not recorded. If a ` +
            `clinician signed off on these exact words on that date, record it with ` +
            `SIGN_OFF=${item.key} pnpm content:versions; if not, set it back to placeholder.`,
      );
      continue;
    }
    const problem = signOffProblem(item, history);
    if (problem) problems.push(problem);
  }
  return problems;
}

/**
 * Every item caregivers can see that has no sign-off. A final release needs this list empty.
 * Lessons not written yet ("planned") show no lesson words, so they are not on it, as in the
 * review pack. The coach and the lines shown on every lesson are signed off in
 * content/word-list-signoffs.json (ADR 0019); without that file they always count as unsigned.
 */
export function releaseBlockers({ lessons, card, wordList = {} }) {
  const blockers = lessons
    .filter((lesson) => !lesson.planned && lesson.status !== APPROVED)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
    .map(
      (lesson) =>
        `Lesson ${lesson.code ? `${lesson.code} ` : ""}"${lesson.title}" (content/lessons/${lesson.id}.md)`,
    );
  if (card.status !== APPROVED) blockers.push(`"When to call" card (content/safety-card.json)`);
  for (const [group, title] of Object.entries(WORD_LIST_TITLES)) {
    if (wordList[group]?.status !== APPROVED) {
      blockers.push(`${title} (content/word-list-signoffs.json, "${group}")`);
    }
  }
  return blockers;
}

/**
 * A final release is any `v` tag without a dash, like v1.2.0. A tag with a dash (v1.2.0-demo,
 * v1.2.0-rc.1) is a pre-release for testing, and may still show placeholders.
 */
export function isFinalTag(tag) {
  return /^v[^-]*$/.test(tag);
}

/**
 * Whether the release check passes. A problem with the sign-off record fails every tag, a
 * pre-release too: words that changed after their sign-off would show without the placeholder
 * label. Otherwise a pre-release passes with items still on the list, and a final release (or no
 * tag) needs the list empty.
 */
export function releasePasses({ tag, blockers, recordProblems }) {
  if (recordProblems.length > 0) return false;
  if (blockers.length === 0) return true;
  return tag !== undefined && tag.startsWith("v") && !isFinalTag(tag);
}
