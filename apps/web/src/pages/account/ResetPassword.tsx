import { useEffect, useId, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { passwordResetResponseSchema } from "@tummy/shared";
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
  ErrorSummary,
  failureText,
  NeedsConnection,
  newPasswordProblem,
  useFocusAfterSubmit,
} from "./forms";

const t = en.account.reset;

/** The shape the API takes (packages/shared/src/owner.ts): 256 random bits, base64url. */
const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/;

/**
 * Reads the token from the emailed link (/reset-password#token=...) once, keeps it in this
 * screen's memory only, and replaces the address at once, so the token does not stay in the
 * address bar or in the history where Back or a shared screenshot could show it. The API puts
 * the token after #, which the browser never sends to a server or in a Referer header.
 */
function useResetToken(): string | null {
  const location = useLocation();
  const navigate = useNavigate();
  const [token] = useState<string | null>(() => {
    const value = new URLSearchParams(location.hash.replace(/^#/, "")).get("token");
    return value !== null && TOKEN_SHAPE.test(value) ? value : null;
  });
  const hasQuery = location.search !== "" || location.hash !== "";
  useEffect(() => {
    if (hasQuery) void navigate(location.pathname, { replace: true });
  }, [hasQuery, location.pathname, navigate]);
  return token;
}

function BadLink() {
  return (
    <>
      <Alert kind="error">{t.badLink}</Alert>
      <Link to="/forgot-password" appearance="primary" block large>
        {t.askAgain}
      </Link>
    </>
  );
}

export function ResetPassword() {
  const token = useResetToken();
  const { refresh } = useSession();
  const summaryId = useId();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [badLink, setBadLink] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const offlineRef = useRef<HTMLDivElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();
  const online = useOnline();

  if (token === null || badLink) {
    return (
      <Page title={t.badLinkTitle}>
        <BadLink />
      </Page>
    );
  }
  if (done) {
    return (
      <Page title={t.title}>
        <Alert kind="success">{t.done}</Alert>
        <Link to="/sign-in" appearance="primary" block large>
          {t.signIn}
        </Link>
      </Page>
    );
  }

  async function submit() {
    if (!online || token === null) {
      focusAfterSubmit(offlineRef);
      return;
    }
    const next: { password?: string; confirm?: string } = {};
    const p = newPasswordProblem(password);
    if (p) next.password = p;
    else if (confirm !== password) next.confirm = en.account.errors.passwordMismatch;
    setErrors(next);
    setServerError(null);
    if (next.password) {
      focusAfterSubmit(passwordRef);
      return;
    }
    if (next.confirm) {
      focusAfterSubmit(confirmRef);
      return;
    }
    setSubmitting(true);
    const result = await apiCall("/api/auth/password/reset", passwordResetResponseSchema, {
      method: "POST",
      body: { token, password },
    });
    setSubmitting(false);
    if (result.ok) {
      setPassword("");
      setConfirm("");
      setDone(true);
      // A reset ends every session of that sign-in, perhaps this phone's too.
      void refresh();
      return;
    }
    if (result.error === "invalid_link") {
      setBadLink(true);
      return;
    }
    if (result.error === "weak_password") {
      setErrors({ password: en.account.errors.weakPassword });
      focusAfterSubmit(passwordRef);
      return;
    }
    setServerError(failureText(result.error, en.account.errors.unexpected));
    focusAfterSubmit(summaryRef);
  }

  const problems = [errors.password, errors.confirm, serverError].filter((p): p is string => !!p);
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
          enterKeyHint="done"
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
    </Page>
  );
}
