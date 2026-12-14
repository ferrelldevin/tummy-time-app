import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { RefObject } from "react";
import {
  familyCodeResponseSchema,
  familyCodeRotateResponseSchema,
  familyPinResponseSchema,
  formatFamilyCode,
  normalizeFamilyCode,
} from "@tummy/shared";
import { apiCall } from "../../api";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { PinField } from "../../components/PinField";
import { Spinner } from "../../components/Spinner";
import { useSession } from "../../session";
import type { SessionState } from "../../session";
import { en } from "../../strings/en";
import { useOnline } from "../../useOnline";
import { useSubmitOnce } from "../../useSubmitOnce";
import { cleanPin, ErrorSummary, NeedsConnection, pinProblem, useFocusAfterSubmit } from "./forms";
import { ConfirmPasswordField, useOwnerConfirm } from "./confirm-owner";
import { FamilyCodeDisplay } from "./YourFamilyCode";

const t = en.account.share;

/** For screens only the owner may use: anyone else is told so and sent back to Account. */
export function OnlyOwner({ title, message }: { title: string; message: string }) {
  return (
    <Page title={title}>
      <Alert kind="info">{message}</Alert>
      <Link to="/account" appearance="primary" block large>
        {t.backToAccount}
      </Link>
    </Page>
  );
}

/**
 * Whether the server has said what this phone's session may do. Opened with no signal,
 * RequireSignIn lets an account screen open from the phone's copy of the log (signed in, not
 * confirmed), but the role comes only from /api/me, so it is null until the server answers.
 * "Not known yet" is not "the wrong role": a screen for one role must not tell the real owner
 * that only the owner can, or tell a family with no manager that it has one.
 */
export function roleKnown(session: Pick<SessionState, "role" | "confirmed">): boolean {
  return session.confirmed && session.role !== null;
}

/**
 * Shown by a screen for one role while the role is not known yet: the screen's own "you need a
 * connection" sentence. When the phone is back online the session asks the server again, and the
 * screen shows itself or the wrong-role note.
 */
export function RoleNotKnownYet({ title, message }: { title: string; message: string }) {
  return <OnlyOwner title={title} message={message} />;
}

/** Whatever the API sends ("ABCD EFGH JKMN" or "ABCDEFGHJKMN"), shown as three groups of four. */
function shown(code: string): string {
  return formatFamilyCode(normalizeFamilyCode(code));
}

type CodeState = { kind: "loading" } | { kind: "failed" } | { kind: "ready"; code: string | null };

/**
 * "Share with a caregiver" (owner only, ADR 0014). Shows the family code, sets or changes the
 * PIN (the code opens nothing until there is one), counts the phones signed in with the code,
 * and makes a new code, which signs all of them out. The code is held in this screen's memory
 * only, never stored.
 */
export function ShareWithCaregiver() {
  const session = useSession();
  const { role, pinSet, codePhones, refresh } = session;
  if (!roleKnown(session)) return <RoleNotKnownYet title={t.title} message={t.needsConnection} />;
  if (role !== "owner") return <OnlyOwner title={t.title} message={t.onlyOwner} />;
  return <ShareScreen pinSet={pinSet} codePhones={codePhones} refresh={refresh} />;
}

function ShareScreen({
  pinSet,
  codePhones,
  refresh,
}: {
  pinSet: boolean;
  codePhones: number;
  refresh: () => Promise<void>;
}) {
  const online = useOnline();
  const offlineRef = useRef<HTMLDivElement>(null);
  const [code, setCode] = useState<CodeState>({ kind: "loading" });
  const [newCodeShown, setNewCodeShown] = useState(false);

  const loadCode = useCallback(async (signal?: AbortSignal) => {
    setCode({ kind: "loading" });
    const result = await apiCall("/api/family/code", familyCodeResponseSchema, {
      ...(signal ? { signal } : {}),
    });
    if (signal?.aborted) return;
    setCode(result.ok ? { kind: "ready", code: result.data.familyCode } : { kind: "failed" });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadCode(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadCode]);

  return (
    <Page title={t.title}>
      {online ? null : <NeedsConnection text={t.needsConnection} ref={offlineRef} />}
      <p>{t.intro}</p>
      <Card title={t.canTitle}>
        <ul>
          {t.can.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Card>
      <Card title={t.cannotTitle}>
        <ul>
          {t.cannot.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Card>

      <section className="stack" aria-labelledby="share-code">
        <h2 id="share-code">{t.codeTitle}</h2>
        {code.kind === "loading" ? <Spinner /> : null}
        {code.kind === "failed" ? (
          <>
            <Alert kind="error">{t.codeLoadFailed}</Alert>
            <Button variant="secondary" block onClick={() => void loadCode()}>
              {t.tryAgain}
            </Button>
          </>
        ) : null}
        {code.kind === "ready" && code.code !== null ? (
          <>
            {newCodeShown ? <Alert kind="success">{t.newCodeDone}</Alert> : null}
            <FamilyCodeDisplay code={shown(code.code)} />
          </>
        ) : null}
        {code.kind === "ready" && code.code === null ? <p>{t.codeGone}</p> : null}
      </section>

      <PinSection pinSet={pinSet} refresh={refresh} online={online} offlineRef={offlineRef} />

      <section className="stack" aria-labelledby="share-phones">
        <h2 id="share-phones">{t.phonesTitle}</h2>
        <p>
          {codePhones === 0
            ? t.phonesNone
            : codePhones === 1
              ? t.phonesOne
              : t.phonesMany.replace("{n}", String(codePhones))}
        </p>
      </section>

      <NewCodeSection
        online={online}
        offlineRef={offlineRef}
        onNewCode={(familyCode) => {
          setCode({ kind: "ready", code: familyCode });
          setNewCodeShown(true);
          void refresh();
        }}
      />

      <p>
        <Link to="/account">{t.backToAccount}</Link>
      </p>
    </Page>
  );
}

function PinSection({
  pinSet,
  refresh,
  online,
  offlineRef,
}: {
  pinSet: boolean;
  refresh: () => Promise<void>;
  online: boolean;
  offlineRef: RefObject<HTMLDivElement | null>;
}) {
  const summaryId = useId();
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ pin?: string; confirm?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const pinRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();
  const owner = useOwnerConfirm();

  async function submit() {
    setSaved(false);
    if (!online) {
      focusAfterSubmit(offlineRef);
      return;
    }
    const next: { pin?: string; confirm?: string } = {};
    const p = pinProblem(pin);
    if (p) next.pin = p;
    else if (cleanPin(confirm) !== cleanPin(pin)) next.confirm = en.account.errors.pinMismatch;
    setErrors(next);
    setServerError(null);
    if (next.pin) {
      focusAfterSubmit(pinRef);
      return;
    }
    if (next.confirm) {
      focusAfterSubmit(confirmRef);
      return;
    }
    const passwordMissing = owner.check();
    if (passwordMissing) {
      focusAfterSubmit(passwordMissing);
      return;
    }
    setBusy(true);
    const result = await apiCall("/api/family/pin", familyPinResponseSchema, {
      method: "POST",
      body: { pin: cleanPin(pin), ...owner.body() },
    });
    setBusy(false);
    if (result.ok) {
      setPin("");
      setConfirm("");
      owner.done();
      setSaved(true);
      await refresh();
      return;
    }
    if (result.error === "weak_pin") {
      setErrors({ pin: en.account.errors.weakPin });
      focusAfterSubmit(pinRef);
      return;
    }
    const passwordField = owner.handle(result.error);
    if (passwordField) {
      focusAfterSubmit(passwordField);
      return;
    }
    setServerError(owner.message(result.error));
    focusAfterSubmit(summaryRef);
  }

  const problems = [errors.pin, errors.confirm, owner.error, serverError].filter(
    (p): p is string => !!p,
  );
  return (
    <section className="stack" aria-labelledby="share-pin">
      <h2 id="share-pin">{t.pinTitle}</h2>
      {pinSet ? <p>{t.pinIsSet}</p> : <Alert kind="info">{t.pinNeeded}</Alert>}
      <div role="status">
        {saved ? (
          <Alert kind="success" live={false}>
            {t.pinSaved}
          </Alert>
        ) : null}
      </div>
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          submitOnce(e, submit);
        }}
      >
        <ErrorSummary id={summaryId} problems={problems} ref={summaryRef} />
        <PinField
          enterKeyHint="next"
          label={t.pinLabel}
          hint={t.pinHint}
          {...(errors.pin ? { error: errors.pin } : {})}
          {...(serverError ? { describedBy: summaryId } : {})}
          value={pin}
          onChange={setPin}
          autoComplete="new-password"
          ref={pinRef}
        />
        <PinField
          enterKeyHint={owner.needed ? "next" : "done"}
          label={t.confirmLabel}
          {...(errors.confirm ? { error: errors.confirm } : {})}
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          ref={confirmRef}
        />
        <ConfirmPasswordField confirm={owner} />
        <Button type="submit" block busy={busy}>
          {busy ? t.working : pinSet ? t.changePin : t.setPin}
        </Button>
      </form>
    </section>
  );
}

function NewCodeSection({
  online,
  offlineRef,
  onNewCode,
}: {
  online: boolean;
  offlineRef: RefObject<HTMLDivElement | null>;
  onNewCode: (familyCode: string) => void;
}) {
  const summaryId = useId();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const sureRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const owner = useOwnerConfirm();

  async function rotate() {
    if (!online) {
      focusAfterSubmit(offlineRef);
      return;
    }
    setProblem(null);
    const passwordMissing = owner.check();
    if (passwordMissing) {
      focusAfterSubmit(passwordMissing);
      return;
    }
    setBusy(true);
    const result = await apiCall("/api/family/code/rotate", familyCodeRotateResponseSchema, {
      method: "POST",
      body: owner.body(),
    });
    setBusy(false);
    if (result.ok) {
      setAsking(false);
      owner.done();
      onNewCode(result.data.familyCode);
      return;
    }
    const passwordField = owner.handle(result.error);
    if (passwordField) {
      focusAfterSubmit(passwordField);
      return;
    }
    setProblem(owner.message(result.error));
    focusAfterSubmit(summaryRef);
  }

  return (
    <section className="stack" aria-labelledby="share-new-code">
      <h2 id="share-new-code">{t.newCodeTitle}</h2>
      <p>{t.newCodeBody}</p>
      <ErrorSummary
        id={summaryId}
        problems={[owner.error, problem].filter((p): p is string => !!p)}
        ref={summaryRef}
      />
      {asking ? (
        <div className="stack" ref={sureRef} tabIndex={-1}>
          <Alert kind="info">{t.newCodeSure}</Alert>
          <ConfirmPasswordField confirm={owner} />
          <Button block busy={busy} onClick={() => void rotate()}>
            {busy ? t.working : t.newCodeYes}
          </Button>
          <Button
            variant="secondary"
            block
            onClick={() => {
              setAsking(false);
              setProblem(null);
              owner.done();
            }}
          >
            {t.newCodeNo}
          </Button>
        </div>
      ) : (
        <Button
          variant="secondary"
          block
          onClick={() => {
            setAsking(true);
            focusAfterSubmit(sureRef);
          }}
        >
          {t.newCode}
        </Button>
      )}
    </section>
  );
}
