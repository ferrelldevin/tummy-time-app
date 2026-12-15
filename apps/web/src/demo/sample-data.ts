/**
 * DEMO BUILD ONLY. Four made-up weeks of tummy time for the sample family, so the log, its week
 * chart and the history behind it have something to show. Not from any real baby. Times are
 * placed relative to "now" so the last session is always yesterday.
 */

/** How many days back the sample log starts. Four weeks, ending yesterday. */
export const SAMPLE_DAYS = 28;

/**
 * Hours of the day (24 h) the sessions fall on, by week: two a day at first, then three, then
 * four in the last week, the way the lessons describe building up.
 */
const HOURS_BY_WEEK: readonly (readonly number[])[] = [
  [9, 16],
  [9, 14, 18],
  [10, 13, 18],
  [9, 12, 15, 19],
];

/**
 * Minutes per session at the start and end of each week: short at first and growing. A day's
 * sessions step from the first number to the second, so later weeks show longer sessions.
 */
const MINUTES_BY_WEEK: readonly (readonly [number, number])[] = [
  [1, 3],
  [2, 4],
  [3, 6],
  [4, 8],
];

/**
 * Days ago with no tummy time at all (a busy day, a doctor's visit), so the log looks like a
 * real family's and not a perfect streak.
 */
const SKIPPED_DAYS: ReadonlySet<number> = new Set([25, 19, 12]);

/**
 * Three made-up caregivers for the sample family (ADR 0015), so the "Who is using this phone?"
 * screen and the "By ..." lines have something to show. Not real people.
 */
export const SAMPLE_CAREGIVERS = [
  { id: "0d3e5a10-0000-4000-8000-c00000000001", name: "Jordan", relationship: "mother" },
  { id: "0d3e5a10-0000-4000-8000-c00000000002", name: "Nana", relationship: "grandparent" },
  { id: "0d3e5a10-0000-4000-8000-c00000000003", name: "Alex", relationship: "father" },
] as const;

/** Mornings are Jordan's, afternoons Nana's and evenings Alex's in the sample log. */
function caregiverFor(hour: number): string {
  if (hour >= 18) return SAMPLE_CAREGIVERS[2].id;
  if (hour >= 13) return SAMPLE_CAREGIVERS[1].id;
  return SAMPLE_CAREGIVERS[0].id;
}

function idFor(n: number): string {
  const tail = n.toString(16).padStart(12, "0");
  return `0d3e5a10-0000-4000-8000-${tail}`;
}

/**
 * How each day of the week differs from the plan above, so no two days in a row look the same:
 * a session more or fewer, a minute longer or shorter. Picked by days ago, so it is the same every
 * time. Without this every day in a week had the same bar, which reads as made up at a glance.
 */
const DAY_SESSIONS: readonly number[] = [0, -1, 1, 0, -2, 1, -1];
const DAY_MINUTES: readonly number[] = [0, 1, -1, 2, 0, -1, 1];

/** An extra session late in the day, for a day with one more than its week's plan. */
const EXTRA_HOUR = 20;

/** Days ago, hour of day, minutes long, oldest first. Worked out once, the same every time. */
const PLAN: readonly (readonly [number, number, number])[] = (() => {
  const plan: [number, number, number][] = [];
  for (let daysAgo = SAMPLE_DAYS; daysAgo >= 1; daysAgo--) {
    if (SKIPPED_DAYS.has(daysAgo)) continue;
    const week = Math.min(3, Math.floor((SAMPLE_DAYS - daysAgo) / 7));
    const planned = HOURS_BY_WEEK[week] ?? [];
    const count = Math.max(1, planned.length + (DAY_SESSIONS[daysAgo % 7] ?? 0));
    const hours = count > planned.length ? [...planned, EXTRA_HOUR] : planned.slice(0, count);
    const [low, high] = MINUTES_BY_WEEK[week] ?? [1, 1];
    const shift = DAY_MINUTES[daysAgo % 7] ?? 0;
    hours.forEach((hour, i) => {
      const step = hours.length > 1 ? i / (hours.length - 1) : 0;
      const minutes = Math.round(low + (high - low) * step) + shift;
      plan.push([daysAgo, hour, Math.min(8, Math.max(1, minutes))]);
    });
  }
  return plan;
})();

/** The sample family's log, oldest first, laid out so its last day is the day before `now`. */
export function sampleLog(
  now: Date,
): { id: string; startedAt: string; durationSeconds: number; caregiverId: string }[] {
  return PLAN.map(([daysAgo, hour, minutes], i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, (i * 7) % 60, 0, 0);
    return {
      id: idFor(i + 1),
      startedAt: d.toISOString(),
      durationSeconds: minutes * 60,
      caregiverId: caregiverFor(hour),
    };
  });
}
