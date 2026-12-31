import type { BabyRead } from "@tummy/shared";
import { babyWord } from "../../babies/BabyAvatar";
import { babyFor } from "../../babies/rules";
import { dayTotalText } from "../../log/format";
import type { LocalEntry } from "../../log/store";
import { en } from "../../strings/en";

/**
 * Under each day in the Everyone view: one total per baby, in the order the babies were added,
 * and one for times with no baby. Never one sum over all babies.
 */
export function DayTotalsByBaby({
  entries,
  babies,
}: {
  entries: readonly LocalEntry[];
  babies: readonly BabyRead[];
}) {
  const showing = babies.filter((b) => !b.hidden);
  const groups: { key: string; label: string; list: LocalEntry[] }[] = [];
  const order = [...showing, ...babies.filter((b) => b.hidden)];
  for (const baby of order) {
    const list = entries.filter((e) => babyFor(e, babies)?.id === baby.id);
    if (list.length > 0) groups.push({ key: baby.id, label: babyWord(baby), list });
  }
  const none = entries.filter((e) => babyFor(e, babies) === null);
  if (none.length > 0) groups.push({ key: "none", label: en.babies.noBaby, list: none });
  return (
    <ul className="log-day__totals" role="list">
      {groups.map((g) => (
        <li key={g.key} className="log-day__total">
          {`${g.label}: ${dayTotalText(
            g.list.length,
            g.list.reduce((sum, e) => sum + e.durationSeconds, 0),
          )}`}
        </li>
      ))}
    </ul>
  );
}
