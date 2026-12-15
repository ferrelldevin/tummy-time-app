import { useRef, useState } from "react";
import type { RefObject } from "react";
import type { ApiFailure } from "../../api";
import { Alert } from "../../components/Alert";
import { PasswordField } from "../../components/PasswordField";
import { en } from "../../strings/en";
import { useSession } from "../../session";
import { failureText } from "./forms";
import { ProviderButtons } from "./owner-shared";

const t = en.account.confirm;

/**
 * ADR 0018: a new PIN, a new family code or a provider added to the owner's sign-in needs the
 * owner now, not only a phone that was left signed in. Within 10 minutes of signing in, the API
 * just does it. After that it answers "password_needed", and the form shows a password field;
 * the next try sends the password. An owner with no password is asked to sign in again.
 */
export interface OwnerConfirm {
  needed: boolean;
  /** The API said to sign in again (an owner with no password): show their provider buttons. */
  again: boolean;
  password: string;
  setPassword: (value: string) => void;
  error: string | undefined;
  ref: RefObject<HTMLInputElement | null>;
  /** What to add to the request body: the password, once it has been asked for. */
  body: () => { password?: string };
  /**
   * Before sending: when the password was asked for and the field is empty, says so and returns
   * the field to move focus to. Otherwise clears the field's error and returns null.
   */
  check: () => RefObject<HTMLInputElement | null> | null;
  /**
   * After a refused request: shows the field (password_needed) or its error (a wrong password),
   * and returns it to move focus to. Returns null for any other answer.
   */
  handle: (error: ApiFailure) => RefObject<HTMLInputElement | null> | null;
  /** The words for any other refused answer. */
  message: (error: ApiFailure) => string;
  /** After a success, or when the person cancels: the field and its words go away again. */
  done: () => void;
}

export function useOwnerConfirm(): OwnerConfirm {
  const [needed, setNeeded] = useState(false);
  const [again, setAgain] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const ref = useRef<HTMLInputElement>(null);
  return {
    needed,
    again,
    password,
    setPassword,
    error,
    ref,
    body: () => (needed && password !== "" ? { password } : {}),
    check() {
      if (needed && password === "") {
        setError(t.empty);
        return ref;
      }
      setError(undefined);
      return null;
    },
    handle(failure) {
      setAgain(failure === "sign_in_again");
      if (failure === "password_needed") {
        setNeeded(true);
        setError(undefined);
        return ref;
      }
      if (failure === "sign_in_failed" && needed) {
        setError(en.account.errors.wrongPassword);
        return ref;
      }
      return null;
    },
    message: (failure) =>
      failure === "sign_in_again"
        ? t.signInAgain
        : failureText(failure, en.account.errors.unexpected),
    done() {
      setNeeded(false);
      setAgain(false);
      setPassword("");
      setError(undefined);
    },
  };
}

/**
 * The password field, shown only once the API asked for it. When the API asked an owner with no
 * password to sign in again, their own provider buttons instead; the phone's copy of the log is
 * kept, as for deleting (Account.tsx), since it is the same family.
 */
export function ConfirmPasswordField({
  confirm,
  enterKeyHint = "done",
}: {
  confirm: OwnerConfirm;
  enterKeyHint?: "next" | "go" | "done" | "send";
}) {
  const providers = useSession().ownerSignIn?.providers ?? [];
  if (confirm.again) {
    return (
      <ProviderButtons
        providers={providers}
        sameFamily
        label={en.account.providers.signInAgainWith}
      />
    );
  }
  if (!confirm.needed) return null;
  return (
    <div className="stack">
      <Alert kind="info">{t.needed}</Alert>
      <PasswordField
        label={t.label}
        {...(confirm.error ? { error: confirm.error } : {})}
        value={confirm.password}
        onChange={confirm.setPassword}
        autoComplete="current-password"
        enterKeyHint={enterKeyHint}
        ref={confirm.ref}
      />
    </div>
  );
}
