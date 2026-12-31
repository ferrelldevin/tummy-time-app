import { useId } from "react";
import type { BabyRead } from "@tummy/shared";
import { Icon } from "../components/Icon";
import { en } from "../strings/en";
import { BabyAvatar, babyWord } from "./BabyAvatar";

/**
 * "This time is for": one baby, picked from round chips with the icon and its word (Dec 30
 * drawings). A real radio group, so it works with a keyboard and a screen reader. Shown only when
 * the family shows two or more babies; with one, every time is that baby's.
 *
 * `allowNone` adds "No baby picked", for Change a time on an older time with no baby, so saving
 * the form never gives it a baby nobody chose.
 */
export function BabyPicker({
  babies,
  value,
  onChange,
  legend = en.babies.forLegend,
  allowNone = false,
  noneLabel = en.babies.noBaby,
  name,
}: {
  babies: readonly BabyRead[];
  value: string | null;
  onChange: (babyId: string | null) => void;
  legend?: string;
  allowNone?: boolean;
  /** The words for the null choice: "No baby picked", or "Everyone" in the log's filter. */
  noneLabel?: string;
  name?: string;
}) {
  const autoName = useId();
  const group = name ?? autoName;
  return (
    <fieldset className="baby-picker">
      <legend className="baby-picker__legend">{legend}</legend>
      <div className="baby-picker__chips">
        {babies.map((baby) => {
          const on = value === baby.id;
          return (
            <label key={baby.id} className={on ? "baby-chip baby-chip--on" : "baby-chip"}>
              <input
                className="baby-chip__input"
                type="radio"
                name={group}
                checked={on}
                onChange={() => {
                  onChange(baby.id);
                }}
              />
              <BabyAvatar baby={baby} size={30} />
              <span className="baby-chip__word">{babyWord(baby)}</span>
              {on ? <Icon name="check" size={16} /> : null}
            </label>
          );
        })}
        {allowNone ? (
          <label className={value === null ? "baby-chip baby-chip--on" : "baby-chip"}>
            <input
              className="baby-chip__input"
              type="radio"
              name={group}
              checked={value === null}
              onChange={() => {
                onChange(null);
              }}
            />
            <span className="baby-chip__word">{noneLabel}</span>
            {value === null ? <Icon name="check" size={16} /> : null}
          </label>
        ) : null}
      </div>
    </fieldset>
  );
}
