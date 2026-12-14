import { useId, useState } from "react";
import type { Lesson } from "@tummy/shared";
import { en } from "../strings/en";
import { Icon } from "./Icon";

type Check = Pick<Lesson["checks"][number], "question" | "choices" | "explain">;

/**
 * A quick check: one question, tap an answer, see why. Not a test: no score, and the answer is
 * not saved on the phone. A wrong answer can be changed. Only while a research study is on and
 * the caregiver has consented is the choice recorded, by its place (Block 10, ADR 0012).
 */
export function QuickCheck({
  check,
  number,
  onAnswer,
}: {
  check: Check;
  /** Shown beside the question when a page has several checks. Left out on a check screen. */
  number?: number;
  /** A choice was picked (counted from 0). Records a research event (Block 10). */
  onAnswer?: (choice: number) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const id = useId();
  const right = picked !== null && check.choices[picked]?.right === true;
  return (
    <fieldset className="check">
      <legend className="check__question">
        {number === undefined ? null : (
          <span className="check__num" aria-hidden="true">
            {number}
          </span>
        )}
        {check.question}
      </legend>
      <div className="check__choices">
        {check.choices.map((choice, i) => {
          const chosen = picked === i;
          const state = !chosen
            ? ""
            : choice.right
              ? " check__choice--right"
              : " check__choice--wrong";
          return (
            <label key={i} className={`check__choice${state}`}>
              <input
                type="radio"
                name={id}
                className="choice__input"
                checked={chosen}
                onChange={() => {
                  setPicked(i);
                  onAnswer?.(i);
                }}
              />
              <span className="check__mark" aria-hidden="true">
                {chosen ? <Icon name={choice.right ? "check" : "close"} size={16} /> : null}
              </span>
              <span>{choice.text}</span>
            </label>
          );
        })}
      </div>
      <div className="check__feedback" role="status">
        {picked === null ? null : (
          <p className={right ? "check__result check__result--right" : "check__result"}>
            <strong>{right ? en.lessons.checkRight : en.lessons.checkNotQuite}</strong>{" "}
            {right ? check.explain : en.lessons.checkTryAnother}
          </p>
        )}
      </div>
    </fieldset>
  );
}
