import { useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  FAMILY_CODE_INPUT_MAX,
  isWellFormedFamilyCode,
  normalizeFamilyCode,
  signInFinishResponseSchema,
} from "@tummy/shared";
import { apiCall } from "../../api";
import { wipeLocalData } from "../../log/local-data";
import { Button } from "../../components/Button";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { PinField } from "../../components/PinField";
import { TextField } from "../../components/TextField";
import { useSession } from "../../session";
import { en } from "../../strings/en";
import { useOnline } from "../../useOnline";
import { useSubmitOnce } from "../../useSubmitOnce";
import {
  cleanPin,
  ErrorSummary,
  failureText,
  NeedsConnection,
  pinProblem,
  useFocusAfterSubmit,
} from "./forms";

const t = en.account.signIn;

function codeProblem(value: string): string | undefined {
  const code = normalizeFamilyCode(value);
  if (code === "") return en.account.errors.codeMissing;
  if (!isWellFormedFamilyCode(code)) return en.account.errors.codeShape;
  return undefined;
}

export function SignIn() {
  const navigate = useNavigate();
  const { refresh } = useSession();
  const summaryId = useId();
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [errors, setErrors] = useState<{ code?: string; pin?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const offlineRef = useRef<HTMLDivElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();
  const online = useOnline();

  async function submit() {
    if (!online) {
      // Signing in needs the server. Say so; keep what was typed.
      focusAfterSubmit(offlineRef);
      return;
    }
    const next: { code?: string; pin?: string } = {};
    const c = codeProblem(code);
    const p = pinProblem(pin);
    if (c) next.code = c;
    if (p) next.pin = p;
    setErrors(next);
    setServerError(null);
    if (next.code) {
      focusAfterSubmit(codeRef);
      return;
    }
    if (next.pin) {
      focusAfterSubmit(pinRef);
      return;
    }

    setSubmitting(true);
    const result = await apiCall("/api/auth/sign-in/finish", signInFinishResponseSchema, {
      method: "POST",
      body: { familyCode: code, pin: cleanPin(pin) },
    });
    if (result.ok) {
      setPin("");
      // A new sign-in starts with an empty copy of the log, so nothing from an account that was
      // signed in here before can be shown, or sent to this one.
      await wipeLocalData();
      await refresh();
      setSubmitting(false);
      // Replace, not push: if Log was tapped while this ran, the phone is already on /log and a
      // push would add a second /log to the history (issue #110). Otherwise this takes the
      // sign-in form's place, so Back does not reopen a form that is already done.
      void navigate("/log", { replace: true });
      return;
    }
    setSubmitting(false);
    setServerError(failureText(result.error, en.account.errors.signInFailed));
    focusAfterSubmit(summaryRef);
  }

  const problems = [errors.code, errors.pin, serverError].filter((x): x is string => !!x);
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
        <TextField
          enterKeyHint="next"
          label={t.codeLabel}
          hint={t.codeHint}
          {...(errors.code ? { error: errors.code } : {})}
          {...(serverError ? { describedBy: summaryId } : {})}
          ref={codeRef}
          type="text"
          name="username"
          autoComplete="username"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={FAMILY_CODE_INPUT_MAX}
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
          }}
        />
        <PinField
          enterKeyHint="go"
          label={t.pinLabel}
          hint={t.pinHint}
          {...(errors.pin ? { error: errors.pin } : {})}
          {...(serverError ? { describedBy: summaryId } : {})}
          value={pin}
          onChange={setPin}
          autoComplete="current-password"
          ref={pinRef}
        />
        <Button type="submit" block large busy={submitting}>
          {submitting ? t.submitting : t.submit}
        </Button>
      </form>
      <p>
        {t.lostIt} <Link to="/sign-in/recover">{t.recover}</Link>
      </p>
      <p>
        {t.noAccount} <Link to="/welcome">{t.createInstead}</Link>
      </p>
    </Page>
  );
}
