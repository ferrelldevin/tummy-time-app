import { useId, useRef, useState } from "react";
import { EMAIL_MAX_LENGTH, passwordForgotResponseSchema } from "@tummy/shared";
import { apiCall } from "../../api";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { LoadingState } from "../../components/StateViews";
import { TextField } from "../../components/TextField";
import { en } from "../../strings/en";
import { useOnline } from "../../useOnline";
import { useSubmitOnce } from "../../useSubmitOnce";
import {
  emailProblem,
  ErrorSummary,
  failureText,
  NeedsConnection,
  useFocusAfterSubmit,
} from "./forms";
import { useAuthOptions } from "./owner-shared";

const t = en.account.forgot;

/** No mail service yet (ADR 0014): say so plainly and point to the ways that still work. */
function NotReady() {
  return (
    <>
      <Alert kind="info">{t.off}</Alert>
      <p>{t.offCode}</p>
      <p>{t.offTeam}</p>
      <Link to="/sign-in/family-code" appearance="primary" block large>
        {t.codeSignIn}
      </Link>
    </>
  );
}

/**
 * "Forgot your password?". The answer on screen is the same whether or not the email has a
 * sign-in, so this screen cannot be used to find out who uses the app.
 */
export function ForgotPassword() {
  const options = useAuthOptions();
  const summaryId = useId();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  // The server said mail is off after all (404 not_available).
  const [off, setOff] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const offlineRef = useRef<HTMLDivElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();
  const online = useOnline();

  if (options === null) return <LoadingState />;

  async function submit() {
    if (!online) {
      focusAfterSubmit(offlineRef);
      return;
    }
    const problem = emailProblem(email);
    setError(problem ?? null);
    setServerError(null);
    if (problem) {
      focusAfterSubmit(emailRef);
      return;
    }
    setSubmitting(true);
    const result = await apiCall("/api/auth/password/forgot", passwordForgotResponseSchema, {
      method: "POST",
      body: { email: email.trim() },
    });
    setSubmitting(false);
    if (result.ok) {
      setSent(true);
      return;
    }
    if (result.error === "not_available") {
      setOff(true);
      return;
    }
    setServerError(failureText(result.error, en.account.errors.unexpected));
    focusAfterSubmit(summaryRef);
  }

  let body;
  if (!options.passwordReset || off) {
    body = <NotReady />;
  } else if (sent) {
    body = <Alert kind="success">{t.sent}</Alert>;
  } else {
    const problems = [error, serverError].filter((p): p is string => !!p);
    body = (
      <>
        <p>{t.intro}</p>
        {online ? null : <NeedsConnection text={t.needsConnection} ref={offlineRef} />}
        <form
          className="stack"
          noValidate
          onSubmit={(e) => {
            submitOnce(e, submit);
          }}
        >
          <ErrorSummary id={summaryId} problems={problems} ref={summaryRef} />
          <TextField
            enterKeyHint="send"
            label={t.emailLabel}
            {...(error ? { error } : {})}
            {...(serverError ? { describedBy: summaryId } : {})}
            ref={emailRef}
            type="email"
            name="email"
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={EMAIL_MAX_LENGTH}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
          <Button type="submit" block large busy={submitting}>
            {submitting ? t.submitting : t.submit}
          </Button>
        </form>
      </>
    );
  }

  return (
    <Page title={t.title}>
      {body}
      <p>
        <Link to="/sign-in">{t.backToSignIn}</Link>
      </p>
    </Page>
  );
}
