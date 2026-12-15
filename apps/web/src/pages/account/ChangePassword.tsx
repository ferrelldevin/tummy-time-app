import { useId, useRef, useState } from "react";
import { passwordChangeResponseSchema } from "@tummy/shared";
import { apiCall } from "../../api";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { PasswordField } from "../../components/PasswordField";
import { useSession } from "../../session";
import { en } from "../../strings/en";
import { useOnline } from "../../useOnline";
import { useSubmitOnce } from "../../useSubmitOnce";
import {
  currentPasswordProblem,
  ErrorSummary,
  failureText,
  NeedsConnection,
  newPasswordProblem,
  useFocusAfterSubmit,
} from "./forms";
import { OnlyOwner, RoleNotKnownYet, roleKnown } from "./ShareWithCaregiver";

const t = en.account.changePassword;

interface Problems {
  current?: string;
  next?: string;
  confirm?: string;
}

/** Owner with an email sign-in only. The API signs out the owner's other phones. */
export function ChangePassword() {
  const session = useSession();
  const { role, ownerSignIn } = session;
  if (!roleKnown(session)) return <RoleNotKnownYet title={t.title} message={t.needsConnection} />;
  if (role !== "owner" || !ownerSignIn?.email) {
    return <OnlyOwner title={t.title} message={t.onlyEmail} />;
  }
  return <ChangePasswordForm />;
}

function ChangePasswordForm() {
  const { refresh } = useSession();
  const online = useOnline();
  const summaryId = useId();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Problems>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const currentRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const offlineRef = useRef<HTMLDivElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();

  if (done) {
    return (
      <Page title={t.title}>
        <Alert kind="success">{t.done}</Alert>
        <Link to="/account" appearance="primary" block large>
          {t.backToAccount}
        </Link>
      </Page>
    );
  }

  async function submit() {
    if (!online) {
      focusAfterSubmit(offlineRef);
      return;
    }
    const found: Problems = {};
    const c = currentPasswordProblem(current);
    const n = newPasswordProblem(next);
    if (c) found.current = c;
    if (n) found.next = n;
    else if (confirm !== next) found.confirm = en.account.errors.passwordMismatch;
    setErrors(found);
    setServerError(null);
    if (found.current) {
      focusAfterSubmit(currentRef);
      return;
    }
    if (found.next) {
      focusAfterSubmit(nextRef);
      return;
    }
    if (found.confirm) {
      focusAfterSubmit(confirmRef);
      return;
    }
    setBusy(true);
    const result = await apiCall("/api/me/password", passwordChangeResponseSchema, {
      method: "POST",
      body: { currentPassword: current, newPassword: next },
    });
    setBusy(false);
    if (result.ok) {
      setCurrent("");
      setNext("");
      setConfirm("");
      setDone(true);
      // The other phones are signed out now: the count on Account changes.
      void refresh();
      return;
    }
    if (result.error === "sign_in_failed") {
      setErrors({ current: en.account.errors.wrongCurrentPassword });
      focusAfterSubmit(currentRef);
      return;
    }
    if (result.error === "weak_password") {
      setErrors({ next: en.account.errors.weakPassword });
      focusAfterSubmit(nextRef);
      return;
    }
    setServerError(failureText(result.error, en.account.errors.unexpected));
    focusAfterSubmit(summaryRef);
  }

  const problems = [errors.current, errors.next, errors.confirm, serverError].filter(
    (p): p is string => !!p,
  );
  return (
    <Page title={t.title}>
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
        <PasswordField
          enterKeyHint="next"
          label={t.currentLabel}
          {...(errors.current ? { error: errors.current } : {})}
          {...(serverError ? { describedBy: summaryId } : {})}
          value={current}
          onChange={setCurrent}
          autoComplete="current-password"
          ref={currentRef}
        />
        <PasswordField
          enterKeyHint="next"
          label={t.newLabel}
          hint={en.account.password.newHint}
          {...(errors.next ? { error: errors.next } : {})}
          value={next}
          onChange={setNext}
          autoComplete="new-password"
          ref={nextRef}
        />
        <PasswordField
          enterKeyHint="done"
          label={t.confirmLabel}
          {...(errors.confirm ? { error: errors.confirm } : {})}
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          ref={confirmRef}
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
