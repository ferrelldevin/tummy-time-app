import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import {
  EMAIL_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PIN_PATTERN,
  passwordLength,
} from "@tummy/shared";
import type { ApiFailure } from "../../api";
import { Alert } from "../../components/Alert";
import { en } from "../../strings/en";

/** What a person typed as a PIN, made comparable: spaces removed (some people type "482 916"). */
export function cleanPin(value: string): string {
  return value.replace(/\s/g, "");
}

export function pinProblem(value: string): string | undefined {
  const pin = cleanPin(value);
  if (pin === "") return en.account.errors.pinMissing;
  if (!PIN_PATTERN.test(pin)) return en.account.errors.pinShape;
  return undefined;
}

/**
 * The same light check as the API (packages/shared/src/owner.ts): one @, something on each side,
 * no spaces. Whether an address works is only known by mailing it.
 */
export function emailProblem(value: string): string | undefined {
  const email = value.trim();
  if (email === "") return en.account.errors.emailMissing;
  if (email.length < 3 || email.length > EMAIL_MAX_LENGTH || !/^[^\s@]+@[^\s@]+$/u.test(email)) {
    return en.account.errors.emailShape;
  }
  return undefined;
}

/**
 * A new password: 15 to 128 characters, counted the way the API counts them (code points). No
 * other rules here; the API also checks a list of common passwords and answers weak_password.
 * Spaces count, and nothing is trimmed: a password is used exactly as typed.
 */
export function newPasswordProblem(value: string): string | undefined {
  if (value === "") return en.account.errors.passwordMissing;
  const length = passwordLength(value);
  if (length < PASSWORD_MIN_LENGTH) return en.account.errors.passwordShort;
  if (length > PASSWORD_MAX_LENGTH) return en.account.errors.passwordLong;
  return undefined;
}

/** A password typed to sign in or to say "this is really me": only that something was typed. */
export function currentPasswordProblem(value: string): string | undefined {
  return value === "" ? en.account.errors.passwordMissing : undefined;
}

/** The words for an answer from the API that is not a success. */
export function failureText(error: ApiFailure, wrongCredential: string): string {
  switch (error) {
    case "sign_in_failed":
      return wrongCredential;
    case "account_locked":
      return en.account.errors.locked;
    case "rate_limited":
      return en.account.errors.rateLimited;
    case "weak_pin":
      return en.account.errors.weakPin;
    case "weak_password":
      return en.account.errors.weakPassword;
    case "email_taken":
      return en.account.errors.emailTaken;
    case "invalid_link":
      return en.account.errors.invalidLink;
    case "sign_in_again":
      return en.account.errors.signInAgain;
    case "forbidden":
      return en.account.errors.forbidden;
    case "unauthorized":
      return en.account.errors.signedOutAlready;
    case "network":
      return en.account.errors.network;
    default:
      return en.account.errors.unexpected;
  }
}

/**
 * Moves focus after a failed submit: to the first field with a problem, or to the summary when
 * the problem came from the server. A screen reader then reads the field and its error. The
 * request counter makes a second failed submit move focus again.
 */
export function useFocusAfterSubmit() {
  const [request, setRequest] = useState<{
    target: RefObject<HTMLElement | null>;
    n: number;
  } | null>(null);
  useEffect(() => {
    request?.target.current?.focus();
  }, [request]);
  return (target: RefObject<HTMLElement | null>) => {
    setRequest((r) => ({ target, n: (r?.n ?? 0) + 1 }));
  };
}

/**
 * The list of problems at the top of a form. role="alert" (from Alert) makes a screen reader
 * announce it as soon as it appears; fields name it in aria-describedby; focus can land on it.
 */
export function ErrorSummary({
  id,
  problems,
  ref,
}: {
  id: string;
  problems: string[];
  ref: RefObject<HTMLDivElement | null>;
}) {
  if (problems.length === 0) {
    return <div id={id} ref={ref} tabIndex={-1} hidden />;
  }
  return (
    <div id={id} ref={ref} tabIndex={-1} className="error-summary">
      <Alert kind="error">
        {/* One problem is said on its own: Alert already labels it, and it may be a server
            message, which is not something the person can "fix". */}
        {problems.length === 1 ? (
          problems[0]
        ) : (
          <span className="error-summary__list">
            {en.account.errors.summary}{" "}
            {problems.map((p) => (
              <span key={p} className="error-summary__item">
                {p}
              </span>
            ))}
          </span>
        )}
      </Alert>
    </div>
  );
}

/**
 * Shown on a screen that needs the server while the phone is offline: one plain sentence, in
 * place of pretending to try. Focus moves here when the person presses the button anyway.
 */
export function NeedsConnection({
  text,
  ref,
}: {
  text: string;
  ref: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div ref={ref} tabIndex={-1} className="needs-connection">
      <Alert kind="info">{text}</Alert>
    </div>
  );
}

export function useSummaryRef() {
  return useRef<HTMLDivElement>(null);
}
