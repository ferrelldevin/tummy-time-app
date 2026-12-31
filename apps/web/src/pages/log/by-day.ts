import type { LocalEntry } from "../../log/store";
import { dayHeading, localDayKey } from "../../log/format";

export interface DayGroup {
  key: string;
  heading: string;
  entries: LocalEntry[];
}

/**
 * Entries are already newest first; this cuts them into days on this phone's own calendar. Used
 * by the Log and by the recent log on the Timer screen, so both say a day the same way.
 */
export function byDay(entries: LocalEntry[], now: Date): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const entry of entries) {
    const start = new Date(entry.startedAt);
    const key = localDayKey(start);
    const last = groups.at(-1);
    if (last?.key === key) {
      last.entries.push(entry);
    } else {
      groups.push({ key, heading: dayHeading(start, now), entries: [entry] });
    }
  }
  return groups;
}
