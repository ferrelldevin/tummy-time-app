import { useId, useRef, useState } from "react";
import { EMAIL_MAX_LENGTH, ownerAddResponseSchema } from "@tummy/shared";
import { apiCall } from "../../api";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { PasswordField } from "../../components/PasswordField";
import { PinField } from "../../components/PinField";
import { TextField } from "../../components/TextField";
import { useSession } from "../../session";
import { en } from "../../strings/en";
import { useOnline } from "../../useOnline";
import { useSubmitOnce } from "../../useSubmitOnce";
import {
  cleanPin,
  emailProblem,
  ErrorSummary,
  failureText,
  NeedsConnection,
  newPasswordProblem,
  pinProblem,
  useFocusAfterSubmit,
} from "./forms";
import { OnlyOwner, RoleNotKnownYet, roleKnown } from "./ShareWithCaregiver";

const t = en.account.addSignIn;

interface Problems {
  email?: string;
  password?: string;
  confirm?: string;
  pin?: string;
}

/**
 * A family with no owner yet (every family made with the code alone) gets one: the person on
 * this phone adds an email and password and from then on manages the family. The family PIN is
 * typed again, as it is to delete the family, because the new owner can do everything. Phones
 * signed in with the code keep working, as helpers (ADR 0014).
 */
export function AddSignIn() {
  const session = useSession();
  const { role } = session;
  const [done, setDone] = useState(false);
  if (done) {
    return (
      <Page title={t.title}>
        <Alert kind="success">{t.done}</Alert>
        <Link to="/account/share" appearance="primary" block large>
          {t.share}
        </Link>
        <Link to="/account" appearance="secondary" block large>
          {t.backToAccount}
        </Link>
      </Page>
    );
  }
  if (!roleKnown(session)) return <RoleNotKnownYet title={t.title} message={t.needsConnection} />;
  if (role !== "family") return <OnlyOwner title={t.title} message={t.notNeeded} />;
  return (
    <AddSignInForm
      onDone={() => {
        setDone(true);
      }}
    />
  );
}

function AddSignInForm({ onDone }: { onDone: () => void }) {
  const { refresh } = useSession();
  const online = useOnline();
  const summaryId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pin, setPin] = useState("");
  const [errors, setErrors] = useState<Problems>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const offlineRef = useRef<HTMLDivElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();

  async function submit() {
    if (!online) {
      focusAfterSubmit(offlineRef);
      return;
    }
    const found: Problems = {};
    const e = emailProblem(email);
    const p = newPasswordProblem(password);
    if (e) found.email = e;
    if (p) found.password = p;
    else if (confirm !== password) found.confirm = en.account.errors.passwordMismatch;
    const n = pinProblem(pin);
    if (n) found.pin = n;
    setErrors(found);
    setServerError(null);
    if (found.email) {
      focusAfterSubmit(emailRef);
      return;
    }
    if (found.password) {
      focusAfterSubmit(passwordRef);
      return;
    }
    if (found.confirm) {
      focusAfterSubmit(confirmRef);
      return;
    }
    if (found.pin) {
      focusAfterSubmit(pinRef);
      return;
    }
    setBusy(true);
    const result = await apiCall("/api/auth/owner/add", ownerAddResponseSchema, {
      method: "POST",
      body: { email: email.trim(), password, pin: cleanPin(pin) },
    });
    setBusy(false);
    if (result.ok) {
      setPassword("");
      setConfirm("");
      setPin("");
      // Done first: once the session says "owner", this form is no longer the screen to show.
      onDone();
      void refresh();
      return;
    }
    if (result.error === "weak_password") {
      setErrors({ password: en.account.errors.weakPassword });
      focusAfterSubmit(passwordRef);
      return;
    }
    if (result.error === "sign_in_failed" || result.error === "account_locked") {
      // A wrong PIN, or too many wrong tries: the same words as the other PIN screens.
      setErrors({ pin: failureText(result.error, en.account.errors.wrongPin) });
      focusAfterSubmit(pinRef);
      return;
    }
    if (result.error === "email_taken") {
      setErrors({ email: en.account.errors.emailTaken });
      focusAfterSubmit(emailRef);
      return;
    }
    setServerError(
      result.error === "forbidden"
        ? t.notNeeded
        : failureText(result.error, en.account.errors.unexpected),
    );
    focusAfterSubmit(summaryRef);
  }

  const problems = [errors.email, errors.password, errors.confirm, errors.pin, serverError].filter(
    (p): p is string => !!p,
  );
  return (
    <Page title={t.title}>
      <p>{t.intro}</p>
      {__DEMO__ ? <Alert>{en.account.demoMadeUp}</Alert> : null}
      <p>{t.helpers}</p>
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
          hint={en.account.createFamily.emailHint}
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
          enterKeyHint="next"
          label={t.confirmLabel}
          {...(errors.confirm ? { error: errors.confirm } : {})}
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          ref={confirmRef}
        />
        <PinField
          enterKeyHint="done"
          label={t.pinLabel}
          hint={t.pinHint}
          {...(errors.pin ? { error: errors.pin } : {})}
          {...(serverError ? { describedBy: summaryId } : {})}
          value={pin}
          onChange={setPin}
          autoComplete="current-password"
          ref={pinRef}
        />
        <Button type="submit" block large busy={busy}>
          {busy ? t.submitting : t.submit}
        </Button>
      </form>
      <p>
        <Link to="/account">{t.backToAccount}</Link>
      </p>
    </Page>
  );
}
