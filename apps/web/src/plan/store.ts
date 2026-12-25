import { useSyncExternalStore } from "react";
import { ageChoices, bornChoices, type AgeChoice, type BornChoice } from "./corrected-age";

/**
 * The "Getting started" answers and lesson progress. Kept ON THIS PHONE ONLY (localStorage), never
 * sent to the server, and holding no personal information: two age ranges, a few yes/no topics,
 * which lessons are done, and what happened to each lesson's "Try it" activity. docs/data-map.md
 * lists every field; Devin approved them on 29 Nov and 3 Dec 2026.
 *
 * Nothing here is study data. The quick-check answers are not stored at all; only "done".
 */

export const topicChoices = ["spit-up", "equipment", "head-turn"] as const;
export type Topic = (typeof topicChoices)[number];

export const goingChoices = ["not-started", "crying", "some", "going-well"] as const;
export type Going = (typeof goingChoices)[number];

export interface Profile {
  age: AgeChoice;
  born: BornChoice;
  topics: Topic[];
  going: Going;
}

/** "How did it go?" after a lesson's "Try it" activity. Fixed choices, never free text. */
export const howChoices = ["really-well", "okay", "a-little-hard", "had-to-stop"] as const;
export type How = (typeof howChoices)[number];

/**
 * What happened to one lesson's "Try it" activity (docs/data-map.md, approved 3 Dec 2026).
 * `checkInClosed`: the later check-in was closed with its X, so it is not shown again.
 */
export interface Activity {
  status: "done" | "later";
  how?: How;
  checkInClosed?: boolean;
}

export interface PlanState {
  profile: Profile | null;
  done: string[];
  /** Keyed by lesson ID. Only lessons with a "Try it" screen ever get an entry. */
  activities: Record<string, Activity>;
}

const KEY = "tummy-plan";

/**
 * "This visit", kept in memory only, never stored: what was saved during it, and whether the
 * check-in has been shown. The check-in waits for a later visit, so it never asks about something
 * the caregiver chose "later" for a minute ago, and it asks at most once a visit.
 *
 * A visit starts when the app is opened, or when it comes back after being out of sight for
 * NEW_VISIT_AFTER_MS. Phones often keep a page in memory and bring it back without a reload, so a
 * reload alone would almost never start a new visit.
 */
export const NEW_VISIT_AFTER_MS = 30 * 60 * 1000;
const savedThisVisit = new Set<string>();
let checkInShown = false;
let hiddenAt: number | null = null;

export function wasSavedThisVisit(lessonId: string): boolean {
  return savedThisVisit.has(lessonId);
}
export function checkInShownThisVisit(): boolean {
  return checkInShown;
}
export function markCheckInShown(): void {
  checkInShown = true;
}
/** Starts a new visit. Also used by tests. */
export function resetVisit(): void {
  savedThisVisit.clear();
  checkInShown = false;
}
/** The app was hidden or shown. Coming back after a long time away starts a new visit. */
export function onVisibility(hidden: boolean, now: number = Date.now()): void {
  if (hidden) {
    hiddenAt = now;
    return;
  }
  if (hiddenAt !== null && now - hiddenAt >= NEW_VISIT_AFTER_MS) resetVisit();
  hiddenAt = null;
}
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    onVisibility(document.visibilityState === "hidden");
  });
}

const EMPTY: PlanState = { profile: null, done: [], activities: {} };

/** Keeps only well-formed entries, so a hand-edited or old value cannot break a screen. */
function readActivities(raw: unknown): Record<string, Activity> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const out: Record<string, Activity> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value !== "object" || value === null) continue;
    const v = value as Record<string, unknown>;
    if (v.status !== "done" && v.status !== "later") continue;
    const entry: Activity = { status: v.status };
    if (howChoices.includes(v.how as How)) entry.how = v.how as How;
    if (v.checkInClosed === true) entry.checkInClosed = true;
    out[id] = entry;
  }
  return out;
}
/**
 * Keeps a saved profile only if every answer is one of today's choices. A choice renamed in a
 * later version, an old shape or a half-written value would otherwise reach the corrected-age
 * math, which throws on an answer it does not know, and Home would crash on every open. A bad
 * profile is dropped: "Getting started" simply asks again.
 */
function readProfile(raw: unknown): Profile | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const v = raw as Record<string, unknown>;
  if (!ageChoices.includes(v.age as AgeChoice)) return null;
  if (!bornChoices.includes(v.born as BornChoice)) return null;
  if (!goingChoices.includes(v.going as Going)) return null;
  if (!Array.isArray(v.topics)) return null;
  const topics = v.topics as unknown[];
  if (!topics.every((t) => topicChoices.includes(t as Topic))) return null;
  return {
    age: v.age as AgeChoice,
    born: v.born as BornChoice,
    topics: topics as Topic[],
    going: v.going as Going,
  };
}
let state: PlanState = read();
const listeners = new Set<() => void>();

function read(): PlanState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<PlanState>;
    return {
      profile: readProfile(parsed.profile),
      done: Array.isArray(parsed.done) ? parsed.done.filter((d) => typeof d === "string") : [],
      activities: readActivities(parsed.activities),
    };
  } catch {
    return EMPTY;
  }
}

function write(next: PlanState): void {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked (for example a private window): keep it for this visit only.
  }
  for (const l of listeners) l();
}

// Another tab on this phone changed the plan (for example, signed out there): read it again, so
// this tab does not write the old answers back.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY && e.key !== null) return;
    state = read();
    for (const l of listeners) l();
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const getState = (): PlanState => state;

export const planStore = {
  get: getState,
  subscribe,
  saveProfile(profile: Profile) {
    write({ ...state, profile });
  },
  markDone(lessonId: string) {
    if (!state.done.includes(lessonId)) write({ ...state, done: [...state.done, lessonId] });
  },
  /** The caregiver did the activity now ("done", with how it went if they said) or saved it. */
  saveActivity(lessonId: string, status: Activity["status"], how?: How) {
    const entry: Activity = { status };
    if (how) entry.how = how;
    savedThisVisit.add(lessonId);
    write({ ...state, activities: { ...state.activities, [lessonId]: entry } });
  },
  /** The later check-in was closed without an answer: keep the activity, stop asking. */
  closeCheckIn(lessonId: string) {
    const current = state.activities[lessonId];
    if (current?.status !== "later") return;
    write({
      ...state,
      activities: { ...state.activities, [lessonId]: { ...current, checkInClosed: true } },
    });
  },
  /** "Start over": forgets the answers and progress on this phone. */
  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Nothing stored.
    }
    // Not write(): that would store the empty state again, and sign-out must leave nothing.
    state = EMPTY;
    for (const l of listeners) l();
  },
  /** Tests only: read again from storage. */
  reload() {
    state = read();
  },
};

export function usePlan(): PlanState {
  return useSyncExternalStore(subscribe, getState, getState);
}
