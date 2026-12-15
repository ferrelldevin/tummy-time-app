import { describe, expect, it } from "vitest";
import { SAMPLE_CAREGIVERS, SAMPLE_DAYS, sampleLog } from "./sample-data";

describe("sample log (demo build only, made up)", () => {
  const now = new Date(2026, 0, 30, 12);
  const log = sampleLog(now);
  const dayOf = (iso: string) => {
    const d = new Date(iso);
    return Math.round((new Date(now).setHours(0, 0, 0, 0) - d.setHours(0, 0, 0, 0)) / 86_400_000);
  };

  it("covers four weeks, oldest first, ending yesterday", () => {
    expect(SAMPLE_DAYS).toBe(28);
    expect(dayOf(log[0]?.startedAt ?? "")).toBe(28);
    expect(dayOf(log.at(-1)?.startedAt ?? "")).toBe(1);
    const times = log.map((e) => Date.parse(e.startedAt));
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it("has a few days with no tummy time, like a real family", () => {
    const days = new Set(log.map((e) => dayOf(e.startedAt)));
    expect(days.size).toBeLessThan(SAMPLE_DAYS);
    expect(days.size).toBeGreaterThanOrEqual(SAMPLE_DAYS - 4);
  });

  it("grows: the last week's sessions are longer and more often than the first week's", () => {
    const week = (from: number, to: number) =>
      log.filter((e) => dayOf(e.startedAt) <= from && dayOf(e.startedAt) >= to);
    const first = week(28, 22);
    const last = week(7, 1);
    const avg = (w: typeof log) => w.reduce((s, e) => s + e.durationSeconds, 0) / w.length;
    expect(last.length).toBeGreaterThan(first.length);
    expect(avg(last)).toBeGreaterThan(avg(first));
    expect(log.every((e) => e.durationSeconds >= 60 && e.durationSeconds <= 8 * 60)).toBe(true);
  });

  it("varies from day to day: the last week's days do not all have the same total", () => {
    const perDay = new Map<number, number>();
    for (const e of log) {
      const d = dayOf(e.startedAt);
      if (d <= 7) perDay.set(d, (perDay.get(d) ?? 0) + e.durationSeconds);
    }
    expect(new Set(perDay.values()).size).toBeGreaterThanOrEqual(4);
    const counts = new Set(
      [...perDay.keys()].map((d) => log.filter((e) => dayOf(e.startedAt) === d).length),
    );
    expect(counts.size).toBeGreaterThanOrEqual(2);
  });

  it("each of the three made-up caregivers logs some of it, and ids are unique", () => {
    const by = new Set(log.map((e) => e.caregiverId));
    expect(by).toEqual(new Set(SAMPLE_CAREGIVERS.map((c) => c.id)));
    expect(new Set(log.map((e) => e.id)).size).toBe(log.length);
  });

  it("is the same every time for the same day", () => {
    expect(sampleLog(now)).toEqual(log);
  });
});
