import { useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { EMAIL_MAX_LENGTH, ownerSignUpResponseSchema } from "@tummy/shared";
import { apiCall } from "../../api";
import { wipeLocalData } from "../../log/local-data";
import { Alert } from "../../components/Alert";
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
  emailProblem,
  ErrorSummary,
  failureText,
  NeedsConnection,
  newPasswordProblem,
  useFocusAfterSubmit,
} from "./forms";

const t = en.account.createFamily;

interface Problems {
  email?: string;
  password?: string;
  confirm?: string;
}

/**
 * The owner's sign-up (ADR 0014): an email and a password make a new family. The family code
 * the server answers is not kept here; the owner sees it on "Share with a caregiver".
 */
export function CreateFamily() {
  const navigate = useNavigate();
  const { refresh } = useSession();
  const summaryId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Problems>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const offlineRef = useRef<HTMLDivElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();
  const online = useOnline();

  if (done) {
    return (
      <FamilyReady
        onLater={() => {
          void navigate("/log");
        }}
      />
    );
  }

  async function submit() {
    if (!online) {
      focusAfterSubmit(offlineRef);
      return;
    }
    const next: Problems = {};
    const e = emailProblem(email);
    const p = newPasswordProblem(password);
    if (e) next.email = e;
    if (p) next.password = p;
    else if (confirm !== password) next.confirm = en.account.errors.passwordMismatch;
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
    if (next.confirm) {
      focusAfterSubmit(confirmRef);
      return;
    }

    setSubmitting(true);
    const result = await apiCall("/api/auth/owner/sign-up", ownerSignUpResponseSchema, {
      method: "POST",
      body: { email: email.trim(), password },
    });
    if (result.ok) {
      setPassword("");
      setConfirm("");
      // A new family starts with an empty copy of the log on this phone (see SignIn.tsx). If
      // the browser refuses the delete, the server has still signed this phone in: finish, as
      // owner-shared.tsx does, rather than leave the button spinning.
      await wipeLocalData().catch(() => undefined);
      await refresh();
      setSubmitting(false);
      setDone(true);
      return;
    }
    setSubmitting(false);
    if (result.error === "weak_password") {
      setErrors({ password: en.account.errors.weakPassword });
      focusAfterSubmit(passwordRef);
      return;
    }
    if (result.error === "email_taken") {
      setErrors({ email: en.account.errors.emailTaken });
      focusAfterSubmit(emailRef);
      return;
    }
    setServerError(failureText(result.error, en.account.errors.unexpected));
    focusAfterSubmit(summaryRef);
  }

  const problems = [errors.email, errors.password, errors.confirm, serverError].filter(
    (p): p is string => !!p,
  );
  return (
    <Page title={t.title}>
      <p>{t.intro}</p>
      {__DEMO__ ? <Alert>{en.account.demoMadeUp}</Alert> : null}
      <p>{t.notAdvice}</p>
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
          hint={t.emailHint}
          {...(errors.email ? { error: errors.email } : {})}
          {...(serverError ? { describedBy: summaryId } : {})}
          ref={emailRef}
          type="email"
          name="email"
          autoComplete="email"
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
          enterKeyHint="next"
          label={t.passwordLabel}
          hint={en.account.password.newHint}
          {...(errors.password ? { error: errors.password } : {})}
          {...(serverError ? { describedBy: summaryId } : {})}
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          ref={passwordRef}
        />
        <PasswordField
          enterKeyHint="go"
          label={t.confirmLabel}
          {...(errors.confirm ? { error: errors.confirm } : {})}
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          ref={confirmRef}
        />
        <Button type="submit" block large busy={submitting}>
          {submitting ? t.submitting : t.submit}
        </Button>
      </form>
      <p>
        {t.haveAccount} <Link to="/sign-in">{t.signInInstead}</Link>
      </p>
    </Page>
  );
}

/** Right after the owner's sign-up: share now, or go straight to the log. */
export function FamilyReady({ onLater }: { onLater: () => void }) {
  const r = en.account.familyReady;
  return (
    <Page title={r.title} focusHeading>
      <p role="status">{r.lead}</p>
      <p>{r.shareBody}</p>
      <Link to="/account/share" appearance="primary" block large>
        {r.share}
      </Link>
      <Button variant="secondary" block large onClick={onLater}>
        {r.later}
      </Button>
    </Page>
  );
}
