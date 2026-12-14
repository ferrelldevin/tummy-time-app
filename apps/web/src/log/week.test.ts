import { describe, expect, it } from "vitest";
import { weekRangeText } from "./format";
import { lastSevenDays, loggedBefore, weekDays } from "./week";

describe("lastSevenDays", () => {
  const now = new Date(2026, 10, 20, 15, 0);
  it("has 7 days ending today, oldest first, all zero with no entries", () => {
    const days = lastSevenDays([], now);
    expect(days).toHaveLength(7);
    expect(days.at(-1)?.key).toBe("2026-11-20");
    expect(days[0]?.key).toBe("2026-11-14");
    expect(days.every((d) => d.seconds === 0 && d.sessions === 0)).toBe(true);
  });

  it("adds up each day and skips deleted and older entries", () => {
    const at = (d: number, h: number) => new Date(2026, 10, d, h).toISOString();
    const days = lastSevenDays(
      [
        { startedAt: at(20, 9), durationSeconds: 120, deletedAt: null },
        { startedAt: at(20, 14), durationSeconds: 180, deletedAt: null },
        { startedAt: at(19, 9), durationSeconds: 60, deletedAt: "2026-11-19T10:00:00Z" },
        { startedAt: at(10, 9), durationSeconds: 600, deletedAt: null },
      ],
      now,
    );
    expect(days.at(-1)?.seconds).toBe(300);
    expect(days.at(-1)?.sessions).toBe(2);
    expect(days.at(-2)?.seconds).toBe(0);
    // The deleted entry is not counted as a session either.
    expect(days.at(-2)?.sessions).toBe(0);
    expect(days.reduce((s, d) => s + d.seconds, 0)).toBe(300);
  });
});

describe("weekDays and loggedBefore", () => {
  const now = new Date(2026, 10, 20, 15, 0);
  const at = (d: number, h: number) => new Date(2026, 10, d, h).toISOString();
  const entries = [
    { startedAt: at(20, 9), durationSeconds: 120, deletedAt: null },
    { startedAt: at(13, 9), durationSeconds: 300, deletedAt: null },
    { startedAt: at(13, 18), durationSeconds: 60, deletedAt: null },
    { startedAt: at(5, 9), durationSeconds: 60, deletedAt: "2026-11-05T10:00:00Z" },
  ];

  it("week 0 is the last 7 days; each step back is the 7 days before, with no gap or overlap", () => {
    expect(weekDays(entries, now, 0)).toEqual(lastSevenDays(entries, now));
    const back = weekDays(entries, now, 1);
    expect(back.map((d) => d.key)).toEqual([
      "2026-11-07",
      "2026-11-08",
      "2026-11-09",
      "2026-11-10",
      "2026-11-11",
      "2026-11-12",
      "2026-11-13",
    ]);
    expect(back.at(-1)).toMatchObject({ seconds: 360, sessions: 2 });
  });

  it("knows whether anything is logged before a week, leaving out deleted entries", () => {
    const [thisWeek] = weekDays(entries, now, 0);
    const [lastWeek] = weekDays(entries, now, 1);
    if (!thisWeek || !lastWeek) throw new Error("no days");
    expect(loggedBefore(entries, thisWeek.date)).toBe(true);
    // Only a deleted entry is older than the week before.
    expect(loggedBefore(entries, lastWeek.date)).toBe(false);
  });

  it("names a week's days, with the year only when it is not this year", () => {
    expect(weekRangeText(new Date(2026, 10, 14), new Date(2026, 10, 20), now)).toBe(
      "November 14 to November 20",
    );
    expect(weekRangeText(new Date(2025, 11, 29), new Date(2026, 0, 4), new Date(2026, 0, 10))).toBe(
      "December 29, 2025 to January 4, 2026",
    );
  });
});
