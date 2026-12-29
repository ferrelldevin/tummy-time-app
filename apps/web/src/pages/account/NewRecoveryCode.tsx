import { useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { newRecoveryCodeResponseSchema } from "@tummy/shared";
import { apiCall } from "../../api";
import { Button } from "../../components/Button";
import { Page } from "../../components/Page";
import { PinField } from "../../components/PinField";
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
import { YourRecoveryCode } from "./RecoveryCode";

const t = en.account.newRecoveryCode;

/**
 * Account > "Make a new recovery code" (ADR 0025), for a family with no owner. The PIN first; the
 * old code stops working the moment the new one is made. The new code is shown once.
 */
export function NewRecoveryCode() {
  const navigate = useNavigate();
  const summaryId = useId();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Memory only, for the next screen. Never stored anywhere.
  const [code, setCode] = useState<string | null>(null);
  const pinRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const offlineRef = useRef<HTMLDivElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();
  const online = useOnline();

  if (code !== null) {
    return (
      <YourRecoveryCode
        code={code}
        doneLabel={t.done}
        onDone={() => {
          void navigate("/account", { replace: true });
        }}
      />
    );
  }

  async function submit() {
    if (!online) {
      focusAfterSubmit(offlineRef);
      return;
    }
    const p = pinProblem(pin);
    setError(p ?? null);
    if (p) {
      focusAfterSubmit(pinRef);
      return;
    }
    setSubmitting(true);
    const result = await apiCall("/api/auth/recovery-code", newRecoveryCodeResponseSchema, {
      method: "POST",
      body: { pin: cleanPin(pin) },
    });
    setSubmitting(false);
    if (result.ok) {
      setPin("");
      setCode(result.data.recoveryCode);
      return;
    }
    setError(failureText(result.error, en.account.errors.wrongPin));
    focusAfterSubmit(summaryRef);
  }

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
        <ErrorSummary id={summaryId} problems={error ? [error] : []} ref={summaryRef} />
        <PinField
          enterKeyHint="go"
          label={t.pinLabel}
          {...(error ? { error, describedBy: summaryId } : {})}
          value={pin}
          onChange={setPin}
          autoComplete="current-password"
          ref={pinRef}
        />
        <Button type="submit" block large busy={submitting}>
          {submitting ? t.submitting : t.submit}
        </Button>
      </form>
    </Page>
  );
}
