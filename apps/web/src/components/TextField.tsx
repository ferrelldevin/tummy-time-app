import { useId } from "react";
import type { InputHTMLAttributes, KeyboardEvent, ReactNode, Ref } from "react";
import { en } from "../strings/en";

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  hint?: string;
  /** When set, the field is marked invalid and the message is shown in text under it. */
  error?: string;
  /** IDs of other elements that describe this field, such as a form's error summary. */
  describedBy?: string;
  /** Lets a form move focus to this field (for example to the first one with an error). */
  ref?: Ref<HTMLInputElement> | undefined;
  /** Shown right after the input, inside the field (for example a "Show PIN" button). */
  after?: ReactNode;
}

/** Inputs that type text (not buttons, boxes or hidden fields), in a form's order. */
const TYPED = new Set([
  "text",
  "email",
  "password",
  "tel",
  "url",
  "search",
  "number",
  "date",
  "time",
]);

function nextTypedField(input: HTMLInputElement): HTMLInputElement | null {
  const fields = Array.from(input.form?.elements ?? []).filter(
    (el): el is HTMLInputElement =>
      el instanceof HTMLInputElement && TYPED.has(el.type) && !el.disabled,
  );
  return fields[fields.indexOf(input) + 1] ?? null;
}

/**
 * A field whose keyboard key says "Next" moves to the next field on Enter. Without this an
 * iPhone shows "next" but the key sends Enter, which sends the half-filled form.
 */
function enterGoesToNext(event: KeyboardEvent<HTMLInputElement>): void {
  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
  if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
  const next = nextTypedField(event.currentTarget);
  if (!next) return;
  event.preventDefault();
  next.focus();
}

/**
 * A labeled input. The label is always visible. The error is text, not only color.
 * Pass `enterKeyHint` to name the phone keyboard's Enter key: "next" on a field with another
 * field after it (Enter then moves there), "go", "done" or "send" on a form's last field.
 */
export function TextField({
  label,
  hint,
  error,
  required,
  describedBy: extraDescribedBy,
  ref,
  after,
  onKeyDown,
  ...rest
}: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : "", error ? errorId : "", extraDescribedBy ?? ""]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
        {required ? ` ${en.field.required}` : ""}
      </label>
      {hint ? (
        <p className="field__hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      <input
        {...rest}
        ref={ref}
        id={id}
        className="field__input"
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (!event.defaultPrevented && rest.enterKeyHint === "next") enterGoesToNext(event);
        }}
      />
      {after}
      {error ? (
        <p className="field__error" id={errorId}>
          {en.field.errorPrefix} {error}
        </p>
      ) : null}
    </div>
  );
}
