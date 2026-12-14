import { useState } from "react";
import type { Ref } from "react";
import { en } from "../strings/en";
import { Button } from "./Button";
import { TextField } from "./TextField";

export interface PasswordFieldProps {
  label: string;
  hint?: string;
  error?: string;
  describedBy?: string;
  value: string;
  onChange: (value: string) => void;
  /** "new-password" when choosing one, "current-password" when typing it, so a password manager can help. */
  autoComplete: "new-password" | "current-password";
  ref?: Ref<HTMLInputElement>;
  /** The phone keyboard's Enter key: "next" when another field follows (see TextField). */
  enterKeyHint?: "next" | "go" | "done" | "send";
}

/**
 * A password input with a Show password button, like PinField. Paste is allowed and there is no
 * length cap on the input itself: a password manager's long password must not be cut short
 * without a word. The form checks the length and says so (ADR 0014: 15 to 128 characters).
 */
export function PasswordField({
  label,
  hint,
  error,
  describedBy,
  value,
  onChange,
  autoComplete,
  ref,
  enterKeyHint,
}: PasswordFieldProps) {
  const [shown, setShown] = useState(false);
  return (
    <TextField
      label={label}
      {...(hint ? { hint } : {})}
      {...(error ? { error } : {})}
      {...(describedBy ? { describedBy } : {})}
      ref={ref}
      {...(enterKeyHint ? { enterKeyHint } : {})}
      type={shown ? "text" : "password"}
      autoComplete={autoComplete}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      value={value}
      onChange={(event) => {
        onChange(event.target.value);
      }}
      after={
        <Button
          variant="secondary"
          className="field__toggle"
          aria-pressed={shown}
          onClick={() => {
            setShown((s) => !s);
          }}
        >
          {en.account.password.show}
        </Button>
      }
    />
  );
}
