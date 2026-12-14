// The clinician's sign-offs, kept honest (Block 14).
//
// A lesson or the "When to call" card shows without the placeholder label only when its file says
// `status: approved`, with `approvedBy` and `approvedOn`. Two rules from the plan are kept here:
//
// 1. A content change after approval resets that item to placeholder. `pnpm content:versions`
//    records, in content/approvals.json, a fingerprint of the words each approval covered and the
//    date of the sign-off. If the words change and the date does not, it refuses, and a test fails,
//    until the item is set back to placeholder or a new sign-off is recorded with its own date.
// 2. A release with any unapproved item visible to caregivers cannot be tagged as final.
//    `releaseBlockers` lists them; scripts/check-release.mjs runs it on every `v*` tag.
//
// approvals.json holds dates and fingerprints only, never a name.
import { createHash } from "node:crypto";

export const APPROVED = "approved";

/** The sign-off lines. They change when an approval is recorded, not when the words do. */
const SIGN_OFF_KEYS = ["status", "approvedBy", "approvedOn"];

const sha256 = (text) => createHash("sha256").update(text).digest("hex");

/**
 * A fingerprint of a lesson file's words: everything but its `version:` line and its sign-off
 * lines, so recording an approval does not change what the approval covers.
 */
export function lessonWords(source) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const kept = lines.filter((line) => !/^(version|status|approvedBy|approvedOn):/.test(line));
  return sha256(kept.join("\n"));
}

/** The sign-off a lesson file states: its `status:` and `approvedOn:` lines. */
export function lessonSignOff(source) {
  const read = (key) => {
    const match = new RegExp(`^${key}:\\s*(.*?)\\s*$`, "m").exec(source.replace(/\r\n/g, "\n"));
    return match ? match[1].replace(/^["']|["']$/g, "") : undefined;
  };
  return { status: read("status"), approvedOn: read("approvedOn") };
}

/** A fingerprint of the safety card's words: the parsed file without its sign-off keys. */
export function cardWords(source) {
  const data = JSON.parse(source);
  const words = Object.fromEntries(
    Object.entries(data)
      .filter(([key]) => !SIGN_OFF_KEYS.includes(key))
      .sort(([a], [b]) => a.localeCompare(b)),
  );
  return sha256(JSON.stringify(words));
}

/** The sign-off the safety card states. */
export function cardSignOff(source) {
  const data = JSON.parse(source);
  return { status: data.status, approvedOn: data.approvedOn };
}

/**
 * Each item a clinician signs off, as it is now: one per lesson file (`files` maps a file name to
 * its text) and one for the safety card. The keys are paths under content/.
 */
export function approvalItems(files, cardSource) {
  const lessons = Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([file, source]) => ({
      key: `lessons/${file}`,
      ...lessonSignOff(source),
      words: lessonWords(source),
    }));
  return [
    ...lessons,
    { key: "safety-card.json", ...cardSignOff(cardSource), words: cardWords(cardSource) },
  ];
}

/**
 * The approvals to record, from each item as it is now and what was recorded before.
 * `items` is a list of { key, status, approvedOn, words }. Returns { next, problems }.
 *
 * - Not approved: nothing recorded.
 * - Approved, words as recorded: kept (with the file's date, if it was re-dated).
 * - Approved, words changed, same sign-off date: refused. This is the change after approval.
 * - Approved, words changed, a new sign-off date: recorded as a new sign-off.
 */
export function nextApprovals(items, previous = {}) {
  const next = {};
  const problems = [];
  for (const item of items) {
    if (item.status !== APPROVED) continue;
    const before = previous[item.key];
    if (before && before.sha256 !== item.words && before.approvedOn === item.approvedOn) {
      problems.push(
        `${item.key}: its words changed after the sign-off on ${item.approvedOn}. Set its status back ` +
          `to placeholder and remove approvedBy and approvedOn until a clinician signs off on the new ` +
          `words, then record that sign-off with its own date.`,
      );
      continue;
    }
    next[item.key] = { approvedOn: item.approvedOn, sha256: item.words };
  }
  const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)));
  return { next: sorted, problems };
}

/**
 * What a test checks against the committed file: every approved item has a record for exactly
 * the words and date it has now, and nothing is recorded for an item that is not approved.
 */
export function approvalProblems(items, recorded) {
  const problems = [];
  const approvedKeys = new Set();
  for (const item of items) {
    if (item.status !== APPROVED) continue;
    approvedKeys.add(item.key);
    const record = recorded[item.key];
    if (!record) {
      problems.push(
        `${item.key} is approved but its sign-off is not recorded: run pnpm content:versions`,
      );
    } else if (record.sha256 !== item.words) {
      problems.push(
        record.approvedOn === item.approvedOn
          ? `${item.key}: its words changed after the sign-off on ${item.approvedOn}. Set it back to placeholder until it is signed off again.`
          : `${item.key} has a new sign-off date: run pnpm content:versions to record it.`,
      );
    } else if (record.approvedOn !== item.approvedOn) {
      problems.push(
        `${item.key}: its sign-off date changed: run pnpm content:versions to record it.`,
      );
    }
  }
  for (const key of Object.keys(recorded)) {
    if (!approvedKeys.has(key)) {
      problems.push(
        `${key} has a recorded sign-off but is not approved: run pnpm content:versions`,
      );
    }
  }
  return problems;
}

/**
 * Every item caregivers can see that has no sign-off. A final release needs this list empty.
 * Lessons not written yet ("planned") show no lesson words, so they are not on it, as in the
 * review pack. The coach and the lines shown on every lesson live in the word list, which has no
 * way to record a sign-off yet, so they stay on the list until it does.
 */
export function releaseBlockers({ lessons, card }) {
  const blockers = lessons
    .filter((lesson) => !lesson.planned && lesson.status !== APPROVED)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
    .map(
      (lesson) =>
        `Lesson ${lesson.code ? `${lesson.code} ` : ""}"${lesson.title}" (content/lessons/${lesson.id}.md)`,
    );
  if (card.status !== APPROVED) blockers.push(`"When to call" card (content/safety-card.json)`);
  blockers.push(
    `"Baby crying?" coach (word list: babyCrying; no sign-off record exists for it yet)`,
  );
  blockers.push(
    `Lines shown on every lesson (word list: guided.how; no sign-off record exists for them yet)`,
  );
  return blockers;
}

/**
 * A final release is any `v` tag without a dash, like v1.2.0. A tag with a dash (v1.2.0-demo,
 * v1.2.0-rc.1) is a pre-release for testing, and may still show placeholders.
 */
export function isFinalTag(tag) {
  return /^v[^-]*$/.test(tag);
}
