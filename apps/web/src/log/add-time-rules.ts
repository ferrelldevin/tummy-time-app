import { LOG_MAX_AGE_MS, LOG_MAX_FUTURE_MS, type PutLogBody } from "@tummy/shared";
import { en } from "../strings/en";

const errors = en.addTime.errors;

export const MAX_MINUTES = 120;

export interface AddTimeInput {
  /** "2026-11-10", from <input type="date">. */
  day: string;
  /** "09:05", from <input type="time">. */
  time: string;
  minutes: string;
}

export type AddTimeErrors = Partial<Record<keyof AddTimeInput, string>>;

/**
 * Changing a logged time: the form's starting values, and the entry's exact start and length.
 * The form shows whole minutes, but a timed entry can be "5 minutes 30 seconds" (or longer
 * than 120 minutes) and start part way through a minute. A field left as it was keeps the
 * exact value, so changing only the start time never rounds the length, and the other way round.
 */
export interface Unchanged {
  input: AddTimeInput;
  startedAt: string;
  durationSeconds: number;
}

/** The form's starting values for an entry: its day, start time and length in whole minutes. */
export function inputFor(entry: { startedAt: string; durationSeconds: number }): Unchanged {
  const start = new Date(entry.startedAt);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    input: {
      day: `${String(start.getFullYear())}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
      time: `${pad(start.getHours())}:${pad(start.getMinutes())}`,
      minutes: String(Math.max(1, Math.round(entry.durationSeconds / 60))),
    },
    startedAt: entry.startedAt,
    durationSeconds: entry.durationSeconds,
  };
}

/**
 * Checks the "Add a time" form (and "Change a time", with `unchanged`) against the same limits
 * the server uses, with words a caregiver can act on. The day and time are read on this
 * phone's own clock and time zone.
 */
export function checkAddTime(
  input: AddTimeInput,
  now: Date,
  unchanged?: Unchanged,
): { ok: true; body: PutLogBody } | { ok: false; errors: AddTimeErrors } {
  const found: AddTimeErrors = {};
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.day.trim());
  const time = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(input.time.trim());
  const minutesText = input.minutes.trim();
  const keepLength = unchanged?.input.minutes === minutesText;
  const keepStart =
    unchanged?.input.day === input.day.trim() && unchanged.input.time === input.time.trim();
  if (!day) found.day = errors.dayMissing;
  if (!time) found.time = errors.timeMissing;
  // Minutes left as they were keep the exact length, which the server already took.
  if (!keepLength) {
    if (minutesText === "") found.minutes = errors.minutesMissing;
    else if (
      !/^\d{1,3}$/.test(minutesText) ||
      Number(minutesText) < 1 ||
      Number(minutesText) > MAX_MINUTES
    ) {
      found.minutes = errors.minutesShape;
    }
  }
  if (!day || !time) return { ok: false, errors: found };

  const startedAt = keepStart
    ? new Date(unchanged.startedAt)
    : new Date(
        Number(day[1]),
        Number(day[2]) - 1,
        Number(day[3]),
        Number(time[1]),
        Number(time[2]),
      );
  if (Number.isNaN(startedAt.getTime())) {
    found.day = errors.dayMissing;
  } else if (startedAt.getTime() > now.getTime() + LOG_MAX_FUTURE_MS) {
    found.time = errors.future;
  } else if (startedAt.getTime() < now.getTime() - LOG_MAX_AGE_MS) {
    found.day = errors.tooOld;
  }
  if (Object.keys(found).length > 0) return { ok: false, errors: found };
  return {
    ok: true,
    body: {
      startedAt: startedAt.toISOString(),
      durationSeconds: keepLength ? unchanged.durationSeconds : Number(minutesText) * 60,
    },
  };
}
