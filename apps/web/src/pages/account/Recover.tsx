import { useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  isWellFormedRecoveryCode,
  normalizeRecoveryCode,
  RECOVERY_CODE_INPUT_MAX,
  recoverResponseSchema,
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
import { RecoveryCodeDisplay, CopyCodeButton } from "./RecoveryCode";
import { FamilyCodeDisplay } from "./YourFamilyCode";

const t = en.account.recover;

function recoveryProblem(value: string): string | undefined {
  const code = normalizeRecoveryCode(value);
  if (code === "") return en.account.errors.recoveryMissing;
  if (!isWellFormedRecoveryCode(code)) return en.account.errors.recoveryShape;
  return undefined;
}

interface Problems {
  code?: string;
  pin?: string;
  confirm?: string;
}

/**
 * "Lost your family code or PIN?" (ADR 0025): the recovery code and a new PIN. For a family with
 * no owner; an owner resets with the email. On success this phone is signed in, every other phone
 * is signed out, and the family sees its code and a new recovery code once.
 */
export function Recover() {
  const navigate = useNavigate();
  const { refresh } = useSession();
  const summaryId = useId();
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Problems>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Memory only, for the next screen. Never stored anywhere.
  const [done, setDone] = useState<{ familyCode: string; recoveryCode: string } | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const offlineRef = useRef<HTMLDivElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();
  const online = useOnline();

  if (done !== null) {
    return (
      <BackIn
        {...done}
        onDone={() => {
          void navigate("/log", { replace: true });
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
    const c = recoveryProblem(code);
    const p = pinProblem(pin);
    if (c) next.code = c;
    if (p) next.pin = p;
    else if (cleanPin(confirm) !== cleanPin(pin)) next.confirm = en.account.errors.pinMismatch;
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
    if (next.confirm) {
      focusAfterSubmit(confirmRef);
      return;
    }

    setSubmitting(true);
    const result = await apiCall("/api/auth/recover", recoverResponseSchema, {
      method: "POST",
      body: { recoveryCode: code, pin: cleanPin(pin) },
    });
    if (result.ok) {
      setPin("");
      setConfirm("");
      setCode("");
      setSubmitting(false);
      // The codes first: the recovery code is now spent, and these are the only copies. Nothing
      // on this phone may stand in the way of showing them.
      setDone(result.data);
      // Then, as at every sign-in, a fresh, empty copy of the log on this phone (see SignIn.tsx).
      void wipeLocalData()
        .catch(() => undefined)
        .then(refresh);
      return;
    }
    setSubmitting(false);
    if (result.error === "weak_pin") {
      setErrors({ pin: en.account.errors.weakPin });
      focusAfterSubmit(pinRef);
      return;
    }
    setServerError(failureText(result.error, t.failed));
    focusAfterSubmit(summaryRef);
  }

  const problems = [errors.code, errors.pin, errors.confirm, serverError].filter(
    (x): x is string => !!x,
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
        <TextField
          enterKeyHint="next"
          label={t.codeLabel}
          hint={t.codeHint}
          {...(errors.code ? { error: errors.code } : {})}
          {...(serverError ? { describedBy: summaryId } : {})}
          ref={codeRef}
          type="text"
          name="recovery-code"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={RECOVERY_CODE_INPUT_MAX}
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
          }}
        />
        <PinField
          enterKeyHint="next"
          label={t.pinLabel}
          hint={t.pinHint}
          {...(errors.pin ? { error: errors.pin } : {})}
          value={pin}
          onChange={setPin}
          autoComplete="new-password"
          ref={pinRef}
        />
        <PinField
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
      <p>{t.noCode}</p>
      <p>
        <Link to="/sign-in/family-code">{t.backToSignIn}</Link>
      </p>
    </Page>
  );
}

/** After a recovery: the family code, and the new recovery code that replaced the used one. */
export function BackIn({
  familyCode,
  recoveryCode,
  onDone,
}: {
  familyCode: string;
  recoveryCode: string;
  onDone: () => void;
}) {
  const r = en.account.recovered;
  return (
    <Page title={r.title} focusHeading>
      <p role="status">{r.lead}</p>
      <section className="stack" aria-labelledby="back-in-code">
        <h2 id="back-in-code">{r.codeTitle}</h2>
        <FamilyCodeDisplay code={familyCode} />
      </section>
      <section className="stack" aria-labelledby="back-in-recovery">
        <h2 id="back-in-recovery">{r.newTitle}</h2>
        <p>{r.newBody}</p>
        <RecoveryCodeDisplay code={recoveryCode} />
        <CopyCodeButton code={recoveryCode} />
      </section>
      <Button block large onClick={onDone}>
        {r.done}
      </Button>
    </Page>
  );
}
