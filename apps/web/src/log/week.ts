import { localDayKey } from "./format";

export interface DayTotal {
  key: string;
  date: Date;
  seconds: number;
  /** How many tummy times were logged that day. */
  sessions: number;
}

interface WeekEntry {
  startedAt: string;
  durationSeconds: number;
  deletedAt: string | null;
}

/**
 * The last 7 days on this phone's calendar, oldest first, with the total tummy time and the
 * number of tummy times (sessions) of each.
 * Entries deleted on this phone and not yet confirmed are left out, as on the log list.
 */
export function lastSevenDays(entries: readonly WeekEntry[], now: Date): DayTotal[] {
  return weekDays(entries, now, 0);
}

/**
 * Seven days in a row, oldest first, like lastSevenDays: `weeksBack` 0 ends today, 1 ends 7 days
 * ago, and so on. The same rolling weeks the chart has always shown, stepped back 7 days at a
 * time, so "this week" never changes meaning when the person goes back and forth.
 */
export function weekDays(entries: readonly WeekEntry[], now: Date, weeksBack: number): DayTotal[] {
  const days: DayTotal[] = [];
  for (let back = 6; back >= 0; back -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back - 7 * weeksBack);
    days.push({ key: localDayKey(date), date, seconds: 0, sessions: 0 });
  }
  const byKey = new Map(days.map((d) => [d.key, d]));
  for (const e of entries) {
    if (e.deletedAt !== null) continue;
    const day = byKey.get(localDayKey(new Date(e.startedAt)));
    if (day) {
      day.seconds += e.durationSeconds;
      day.sessions += 1;
    }
  }
  return days;
}

/** True when something is logged before `day` (a local midnight): an earlier week to show. */
export function loggedBefore(entries: readonly WeekEntry[], day: Date): boolean {
  return entries.some((e) => e.deletedAt === null && Date.parse(e.startedAt) < day.getTime());
}
