import { useSyncExternalStore } from "react";
import { ageChoices, bornChoices } from "./corrected-age";
import type { AgeChoice, BornChoice } from "./corrected-age";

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

/**
 * One baby's "Getting started" answers on this phone (ADR 0026, approved 30 Dec 2026), and the
 * week they were given, as the Monday that started it ("2026-12-28"), so the age range moves on
 * as the weeks pass. Null for answers given before the week was kept: the app then asks once
 * whether the age is still right.
 */
export interface BabyAnswers {
  profile: Profile;
  week: string | null;
}

export interface PlanState {
  /**
   * This phone's answers that belong to no baby yet: answers given signed out, before any baby,
   * or before baby profiles. They become a baby's when the family has one baby, or when the person
   * says whose they are (pages/home/AnswersCard.tsx).
   */
  profile: Profile | null;
  /** The week `profile` was given (see BabyAnswers). */
  profileWeek: string | null;
  /** Each baby's answers, by the baby's random ID. Never sent anywhere. */
  babyAnswers: Record<string, BabyAnswers>;
  done: string[];
  /** Keyed by lesson ID. Only lessons with a "Try it" screen ever get an entry. */
  activities: Record<string, Activity>;
  /**
   * The baby picked last on this phone (ADR 0026, approved 30 Dec 2026), by the baby's random ID.
   * Null until a baby is picked. Never sent anywhere; the screens fall back to the first baby
   * showing when this one is gone or hidden.
   */
  pickedBabyId: string | null;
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
  answersAskPutOff = false;
}
/**
 * "Not now" on Home's "Whose are your Getting started answers?": holds for this visit only, in
 * memory, and sign-out ("Start over") clears it too.
 */
let answersAskPutOff = false;
export function answersAskIsPutOff(): boolean {
  return answersAskPutOff;
}
export function putOffAnswersAsk(): void {
  answersAskPutOff = true;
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

const EMPTY: PlanState = {
  profile: null,
  profileWeek: null,
  babyAnswers: {},
  done: [],
  activities: {},
  pickedBabyId: null,
};

/** The Monday that starts `date`'s week, on this phone's calendar, as "YYYY-MM-DD". */
export function weekOf(date: Date): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const two = (n: number) => String(n).padStart(2, "0");
  return `${String(d.getFullYear())}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** Whole weeks from the week given to `now`'s week. 0 for unknown or a week in the future. */
export function weeksSince(week: string | null, now: Date = new Date()): number {
  if (week === null) return 0;
  const [y, m, d] = week.split("-").map(Number);
  const start = new Date(y ?? 0, (m ?? 1) - 1, d ?? 1);
  const thisWeek = weekOf(now).split("-").map(Number);
  const current = new Date(thisWeek[0] ?? 0, (thisWeek[1] ?? 1) - 1, thisWeek[2] ?? 1);
  // Rounded, so a clock change inside the span cannot lose a week.
  return Math.max(0, Math.round((current.getTime() - start.getTime()) / (7 * 86_400_000)));
}

const WEEK = /^\d{4}-\d{2}-\d{2}$/;
function readWeek(raw: unknown): string | null {
  return typeof raw === "string" && WEEK.test(raw) ? raw : null;
}

/** Only well-formed answers: a hand-edited or old value cannot break a screen. */
function readProfile(raw: unknown): Profile | null {
  if (typeof raw !== "object" || raw === null) return null;
  const v = raw as Record<string, unknown>;
  if (!ageChoices.includes(v.age as AgeChoice)) return null;
  if (!bornChoices.includes(v.born as BornChoice)) return null;
  if (!goingChoices.includes(v.going as Going)) return null;
  const topics = Array.isArray(v.topics)
    ? topicChoices.filter((t) => (v.topics as unknown[]).includes(t))
    : [];
  return { age: v.age as AgeChoice, born: v.born as BornChoice, topics, going: v.going as Going };
}

function readBabyAnswers(raw: unknown): Record<string, BabyAnswers> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const out: Record<string, BabyAnswers> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const babyId = readBabyId(id);
    if (babyId === null || typeof value !== "object" || value === null) continue;
    const v = value as Record<string, unknown>;
    const profile = readProfile(v.profile);
    if (profile) out[babyId] = { profile, week: readWeek(v.week) };
  }
  return out;
}

/** Every set of answers on this phone, for the lesson plan: lessons cover every baby. */
export function allAnswers(s: PlanState): Profile[] {
  return [...(s.profile ? [s.profile] : []), ...Object.values(s.babyAnswers).map((a) => a.profile)];
}

/**
 * The answers the age line shows: the picked baby's own, or none yet; with no baby picked (no
 * baby yet, or signed out), this phone's own. Answers that belong to no baby are never shown as
 * the picked baby's, since they may be another baby's.
 */
export function currentAnswers(s: PlanState): BabyAnswers | null {
  if (s.pickedBabyId !== null) return s.babyAnswers[s.pickedBabyId] ?? null;
  return s.profile ? { profile: s.profile, week: s.profileWeek } : null;
}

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
/** A baby ID as the server makes them (a UUID), or null: nothing else is kept. */
function readBabyId(raw: unknown): string | null {
  return typeof raw === "string" && /^[0-9a-f-]{36}$/i.test(raw) ? raw.toLowerCase() : null;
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
      profileWeek: readWeek(parsed.profileWeek),
      babyAnswers: readBabyAnswers(parsed.babyAnswers),
      done: Array.isArray(parsed.done) ? parsed.done.filter((d) => typeof d === "string") : [],
      activities: readActivities(parsed.activities),
      pickedBabyId: readBabyId(parsed.pickedBabyId),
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
  /**
   * This phone's own answers (no baby yet). `week` defaults to this week; a change that keeps the
   * age and how early passes the week they were first given, so the age does not jump back.
   */
  saveProfile(profile: Profile, now: Date = new Date(), week: string | null = weekOf(now)) {
    write({ ...state, profile, profileWeek: week });
  },
  /** "Remove these old answers": this phone's own answers, when no baby is left to give them to. */
  forgetOwnAnswers() {
    if (state.profile !== null) write({ ...state, profile: null, profileWeek: null });
  },
  /** A baby deleted on this phone: its answers go at once. */
  forgetAnswers(babyId: string) {
    if (!(babyId in state.babyAnswers)) return;
    write({
      ...state,
      babyAnswers: Object.fromEntries(
        Object.entries(state.babyAnswers).filter(([id]) => id !== babyId),
      ),
    });
  },
  /**
   * A baby's answers. `week` defaults to this week; "Same age and just as early?" passes the other
   * baby's week, so the two ages move on together.
   */
  saveBabyAnswers(babyId: string, profile: Profile, week: string | null = weekOf(new Date())) {
    const id = readBabyId(babyId);
    if (id === null) return;
    write({ ...state, babyAnswers: { ...state.babyAnswers, [id]: { profile, week } } });
  },
  /** This phone's own answers become this baby's (one baby, or the person said whose they are). */
  giveAnswersTo(babyId: string) {
    const id = readBabyId(babyId);
    if (id === null || state.profile === null) return;
    write({
      ...state,
      profile: null,
      profileWeek: null,
      babyAnswers: {
        ...state.babyAnswers,
        [id]: { profile: state.profile, week: state.profileWeek },
      },
    });
  },
  /** "Is 2 to 4 months still right?" Yes: the answers count from this week. */
  confirmAnswers(babyId: string, now: Date = new Date()) {
    const current = state.babyAnswers[babyId];
    if (!current) return;
    write({
      ...state,
      babyAnswers: { ...state.babyAnswers, [babyId]: { ...current, week: weekOf(now) } },
    });
  },
  /**
   * A baby deleted on another phone: its answers go too. Hidden babies keep theirs. Called only
   * with a list a server with babies gave (log/engine.ts): a server from before baby profiles
   * leaves the babies not known, so a rollback never wipes the answers. A baby deleted on this
   * phone goes at once by forgetAnswers.
   */
  keepAnswersFor(babyIds: readonly string[]) {
    const keep = new Set(babyIds);
    const gone = Object.keys(state.babyAnswers).filter((id) => !keep.has(id));
    if (gone.length === 0) return;
    const babyAnswers = Object.fromEntries(
      Object.entries(state.babyAnswers).filter(([id]) => keep.has(id)),
    );
    write({ ...state, babyAnswers });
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
  /** Picks the baby the screens show and save for (the round button, the timer). */
  pickBaby(babyId: string | null) {
    const id = babyId === null ? null : readBabyId(babyId);
    if (state.pickedBabyId !== id) write({ ...state, pickedBabyId: id });
  },
  /** No baby left showing: no baby is picked, so no screen shows or edits a gone baby's answers. */
  forgetPick() {
    if (state.pickedBabyId !== null) write({ ...state, pickedBabyId: null });
  },
  /** "Start over": forgets the answers and progress on this phone. */
  clear() {
    answersAskPutOff = false;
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
