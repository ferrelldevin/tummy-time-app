import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { LOG_MAX_AGE_MS, type PutLogBody } from "@tummy/shared";
import { Button } from "../../components/Button";
import { TextField } from "../../components/TextField";
import {
  checkAddTime,
  type AddTimeErrors,
  type AddTimeInput,
  type Unchanged,
} from "../../log/add-time-rules";
import { localDayKey } from "../../log/format";
import { en } from "../../strings/en";
import { useSubmitOnce } from "../../useSubmitOnce";
import { ErrorSummary, useFocusAfterSubmit } from "../account/forms";
import type { BabyRead } from "@tummy/shared";
import { BabyPicker } from "../../babies/BabyPicker";

const t = en.addTime;

export interface TimeFormProps {
  /** Text above the fields. */
  intro: ReactNode;
  /** Changing a logged time: its starting values and exact start and length. */
  unchanged?: Unchanged;
  /** The words under Minutes, when they need more than the usual range. */
  minutesHint?: string;
  /**
   * Saves the checked time and moves on. Answers a problem to show in the summary (such as "that
   * time was deleted"), or nothing when it saved. A thrown error shows the general message.
   */
  onSave: (body: PutLogBody) => Promise<string | undefined>;
  /**
   * Which baby (ADR 0026), when the family shows two or more: the babies to pick from and the
   * one picked at first. The body then carries babyId; on a change, only when it changed, so a
   * baby fixed on another phone is not overwritten (the engine sends it only then).
   */
  baby?: { babies: readonly BabyRead[]; initial: string | null; allowNone?: boolean };
}

/**
 * The day, start time and minutes fields of "Add a time" and "Change a time", with one set of
 * checks (log/add-time-rules.ts). The same error pattern as the sign-in forms: words, tied to
 * each field, a summary at the top, focus on the first field with a problem.
 */
export function TimeForm({
  intro,
  unchanged,
  minutesHint = t.minutesHint,
  onSave,
  baby,
}: TimeFormProps) {
  const [babyId, setBabyId] = useState<string | null>(() => baby?.initial ?? null);
  // Whether the person picked a baby here. Until they do, a picker that appears late (a second
  // baby arrived while the form was open) takes its first value, and a change sends no baby.
  const [babyTouched, setBabyTouched] = useState(false);
  const babyInitial = baby?.initial ?? null;
  useEffect(() => {
    if (!babyTouched) setBabyId(babyInitial);
  }, [babyInitial, babyTouched]);
  const [now] = useState(() => new Date());
  const [day, setDay] = useState(() => unchanged?.input.day ?? localDayKey(now));
  const [time, setTime] = useState(() => unchanged?.input.time ?? "");
  const [minutes, setMinutes] = useState(() => unchanged?.input.minutes ?? "");
  const [errors, setErrors] = useState<AddTimeErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const summaryId = useId();
  const summaryRef = useRef<HTMLDivElement>(null);
  const dayRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const minutesRef = useRef<HTMLInputElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();

  async function submit() {
    setServerError(null);
    const input: AddTimeInput = { day, time, minutes };
    const checked = checkAddTime(input, new Date(), unchanged);
    if (!checked.ok) {
      setErrors(checked.errors);
      if (checked.errors.day) focusAfterSubmit(dayRef);
      else if (checked.errors.time) focusAfterSubmit(timeRef);
      else focusAfterSubmit(minutesRef);
      return;
    }
    setErrors({});
    setSaving(true);
    let problem: string | undefined;
    try {
      // A new time carries the baby picked. A change carries it only when the person changed it
      // here, so a baby fixed on another phone meanwhile is not put back.
      const sendBaby = baby !== undefined && (unchanged === undefined || babyTouched);
      problem = await onSave(sendBaby ? { ...checked.body, babyId } : checked.body);
    } catch {
      problem = en.account.errors.unexpected;
    }
    if (problem !== undefined) {
      setSaving(false);
      setServerError(problem);
      focusAfterSubmit(summaryRef);
    }
  }

  const problems = [errors.day, errors.time, errors.minutes, serverError].filter(
    (p): p is string => !!p,
  );
  return (
    <>
      {intro}
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          submitOnce(e, submit);
        }}
      >
        <ErrorSummary id={summaryId} problems={problems} ref={summaryRef} />
        {baby ? (
          <BabyPicker
            babies={baby.babies}
            value={babyId}
            onChange={(id) => {
              setBabyTouched(true);
              setBabyId(id);
            }}
            allowNone={baby.allowNone ?? false}
          />
        ) : null}
        <TextField
          enterKeyHint="next"
          label={t.dayLabel}
          type="date"
          value={day}
          min={localDayKey(new Date(now.getTime() - LOG_MAX_AGE_MS))}
          max={localDayKey(now)}
          onChange={(e) => {
            setDay(e.target.value);
          }}
          {...(errors.day ? { error: errors.day } : {})}
          ref={dayRef}
        />
        <TextField
          enterKeyHint="next"
          label={t.timeLabel}
          type="time"
          value={time}
          onChange={(e) => {
            setTime(e.target.value);
          }}
          {...(errors.time ? { error: errors.time } : {})}
          ref={timeRef}
        />
        <TextField
          enterKeyHint="done"
          label={t.minutesLabel}
          hint={minutesHint}
          inputMode="numeric"
          autoComplete="off"
          value={minutes}
          onChange={(e) => {
            setMinutes(e.target.value);
          }}
          {...(errors.minutes ? { error: errors.minutes } : {})}
          ref={minutesRef}
        />
        <Button type="submit" block large busy={saving}>
          {t.submit}
        </Button>
      </form>
    </>
  );
}
