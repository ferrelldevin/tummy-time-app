import { useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { EMAIL_MAX_LENGTH, signInFinishResponseSchema } from "@tummy/shared";
import { apiCall } from "../../api";
import { wipeLocalData } from "../../log/local-data";
import { Button } from "../../components/Button";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { PasswordField } from "../../components/PasswordField";
import { TextField } from "../../components/TextField";
import { useSession } from "../../session";
import { en } from "../../strings/en";
import { useOnline } from "../../useOnline";
import { useSubmitOnce } from "../../useSubmitOnce";
import {
  currentPasswordProblem,
  emailProblem,
  ErrorSummary,
  failureText,
  NeedsConnection,
  useFocusAfterSubmit,
} from "./forms";
import {
  isGoodResult,
  ProviderButtons,
  SignInResultNotice,
  useAuthOptions,
  useSignInResult,
} from "./owner-shared";

const t = en.account.ownerSignIn;

/**
 * The owner's sign-in (ADR 0014): email and password, or a provider the server offers. The
 * family code sign-in, for helpers, is one tap away. A provider round trip that ends here comes
 * back as ?signin=<result>, shown at the top.
 */
export function OwnerSignIn() {
  const navigate = useNavigate();
  const { refresh, status } = useSession();
  const options = useAuthOptions();
  const result = useSignInResult();
  const summaryId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const offlineRef = useRef<HTMLDivElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();
  const online = useOnline();

  async function submit() {
    if (!online) {
      focusAfterSubmit(offlineRef);
      return;
    }
    const next: { email?: string; password?: string } = {};
    const e = emailProblem(email);
    const p = currentPasswordProblem(password);
    if (e) next.email = e;
    if (p) next.password = p;
    setErrors(next);
    setServerError(null);
    if (next.email) {
      focusAfterSubmit(emailRef);
      return;
    }
    if (next.password) {
      focusAfterSubmit(passwordRef);
      return;
    }

    setSubmitting(true);
    // Answers like sign-in/finish (packages/shared/src/owner.ts).
    const answer = await apiCall("/api/auth/owner/sign-in", signInFinishResponseSchema, {
      method: "POST",
      body: { email: email.trim(), password },
    });
    if (answer.ok) {
      setPassword("");
      // A new sign-in starts with an empty copy of the log (see SignIn.tsx).
      await wipeLocalData();
      await refresh();
      setSubmitting(false);
      // Replace, not push, as in SignIn.tsx (issue #110).
      void navigate("/log", { replace: true });
      return;
    }
    setSubmitting(false);
    setServerError(failureText(answer.error, en.account.errors.ownerSignInFailed));
    focusAfterSubmit(summaryRef);
  }

  const problems = [errors.email, errors.password, serverError].filter((x): x is string => !!x);
  return (
    <Page title={t.title}>
      <SignInResultNotice result={result} />
      {result && isGoodResult(result) && status === "signedIn" ? (
        <Link to="/log" appearance="primary" block large>
          {en.account.signInResult.goToLog}
        </Link>
      ) : null}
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
          enterKeyHint="next"
          label={t.emailLabel}
          {...(errors.email ? { error: errors.email } : {})}
          {...(serverError ? { describedBy: summaryId } : {})}
          ref={emailRef}
          type="email"
          name="email"
          // "username" tells a password manager which saved sign-in to fill with the password.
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
        <PasswordField
          enterKeyHint="go"
          label={t.passwordLabel}
          {...(errors.password ? { error: errors.password } : {})}
          {...(serverError ? { describedBy: summaryId } : {})}
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          ref={passwordRef}
        />
        <Button type="submit" block large busy={submitting}>
          {submitting ? t.submitting : t.submit}
        </Button>
      </form>
      <p>
        <Link to="/forgot-password">{t.forgot}</Link>
      </p>
      <ProviderButtons
        providers={options?.providers ?? []}
        label={en.account.providers.signInWith}
      />
      <section className="stack" aria-labelledby="sign-in-code">
        <h2 id="sign-in-code">{t.codeTitle}</h2>
        <p>{t.codeBody}</p>
        <Link to="/sign-in/family-code" appearance="secondary" block large>
          {t.codeSignIn}
        </Link>
      </section>
      <p>
        {t.noAccount} <Link to="/create-family">{t.createInstead}</Link>
      </p>
    </Page>
  );
}
