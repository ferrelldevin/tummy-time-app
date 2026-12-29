import { useId, useRef, useState } from "react";
import type { RefObject } from "react";
import { deleteMeResponseSchema, signedOutResponseSchema } from "@tummy/shared";
import { nameWithRelationship } from "../../caregivers/caregivers";
import { fill } from "../../log/format";
import type { MeResponse, SignInProvider } from "@tummy/shared";
import { apiCall } from "../../api";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { PasswordField } from "../../components/PasswordField";
import { PinField } from "../../components/PinField";
import { sendBeforeSignOut } from "../../log/local-data";
import { useSession, type SignedOutReason } from "../../session";
import { en } from "../../strings/en";
import { useOnline } from "../../useOnline";
import { LinkProviders } from "./LinkProviders";
import { useSubmitOnce } from "../../useSubmitOnce";
import {
  cleanPin,
  currentPasswordProblem,
  ErrorSummary,
  failureText,
  NeedsConnection,
  pinProblem,
  useFocusAfterSubmit,
} from "./forms";
import {
  providerName,
  ProviderButtons,
  SignInResultNotice,
  useAuthOptions,
  useSignInResult,
} from "./owner-shared";

const t = en.account.manage;

/**
 * Signed in only (see RequireSignIn). Sign out here, everywhere, or delete the account. What
 * else shows depends on the role the server gave this session (ADR 0014):
 * - owner: their ways in, "Share with a caregiver", delete with the password;
 * - helper: who manages the family, and sign out only;
 * - family with no owner: delete with the PIN, as before, and "Add your own sign-in".
 * The server checks every request itself; this only decides what to show.
 */
export function Account() {
  const { phonesSignedIn, confirmed, markSignedOut, role, ownerSignIn, recoveryCode } =
    useSession();
  const result = useSignInResult();
  const online = useOnline();
  const offlineRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const summaryId = useId();
  const deleteSummaryId = useId();
  const summaryRef = useRef<HTMLDivElement>(null);
  const deleteSummaryRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();
  const [unsent, setUnsent] = useState<{
    count: number;
    path: string;
    reason: SignedOutReason;
  } | null>(null);
  const unsentRef = useRef<HTMLDivElement>(null);

  /**
   * Signed out: this screen needs sign-in, so RequireSignIn shows "Signed out" in its place, at
   * once and only once. No navigation to /signed-out as well: that drew the screen a second time,
   * so focus moved twice and a screen reader heard the message twice.
   */
  function done(reason: SignedOutReason) {
    markSignedOut(reason);
  }

  /**
   * Signing out deletes this phone's copy of the log. So first, try once to send any tummy
   * times still waiting; if some could not be sent, say so and let the person choose.
   */
  async function signOut(path: string, reason: SignedOutReason, evenIfUnsent = false) {
    if (!online) {
      // The server must end the session. Signing out offline would only delete this phone's
      // copy and leave the session alive, so nothing happens but the sentence that says so.
      setUnsent(null);
      focusAfterSubmit(offlineRef);
      return;
    }
    setBusy(true);
    setProblem(null);
    setUnsent(null);
    if (!evenIfUnsent) {
      const left = await sendBeforeSignOut().catch(() => 0);
      if (left > 0) {
        setBusy(false);
        setUnsent({ count: left, path, reason });
        focusAfterSubmit(unsentRef);
        return;
      }
    }
    const result = await apiCall(path, signedOutResponseSchema, { method: "POST" });
    setBusy(false);
    if (result.ok || result.error === "unauthorized") {
      done(reason);
      return;
    }
    setProblem(failureText(result.error, en.account.errors.unexpected));
    focusAfterSubmit(summaryRef);
  }

  async function deleteAccount() {
    setPinError(null);
    const p = pinProblem(pin);
    if (p) {
      setPinError(p);
      focusAfterSubmit(pinRef);
      return;
    }
    if (!online) {
      focusAfterSubmit(offlineRef);
      return;
    }
    setBusy(true);
    const result = await apiCall("/api/me", deleteMeResponseSchema, {
      method: "DELETE",
      body: { pin: cleanPin(pin) },
    });
    setBusy(false);
    if (result.ok) {
      setPin("");
      done("deleted");
      return;
    }
    setPinError(failureText(result.error, en.account.errors.wrongPin));
    focusAfterSubmit(deleteSummaryRef);
  }

  return (
    <Page title={t.title}>
      <SignInResultNotice result={result} />
      {online ? null : <NeedsConnection text={t.needsConnection} ref={offlineRef} />}
      <ErrorSummary id={summaryId} problems={problem ? [problem] : []} ref={summaryRef} />
      {unsent ? (
        <div className="stack unsent-warning" ref={unsentRef} tabIndex={-1}>
          <Alert kind="error">
            {unsent.count === 1 ? t.unsentOne : t.unsentMany.replace("{n}", String(unsent.count))}{" "}
            {unsent.count === 1 ? t.unsentLossOne : t.unsentLossMany}
          </Alert>
          <Button
            block
            onClick={() => {
              setUnsent(null);
            }}
          >
            {t.stay}
          </Button>
          <Button
            variant="secondary"
            block
            busy={busy}
            onClick={() => void signOut(unsent.path, unsent.reason, true)}
          >
            {t.signOutAnyway}
          </Button>
        </div>
      ) : null}
      <p>
        {t.signedIn}{" "}
        {!confirmed
          ? t.checkLater
          : phonesSignedIn > 1
            ? t.manyPhones.replace("{n}", String(phonesSignedIn))
            : t.onePhone}
      </p>
      {role === "owner" && ownerSignIn ? <OwnerParts ownerSignIn={ownerSignIn} /> : null}
      {role === "helper" ? (
        <Card title={t.helperTitle}>
          <p>{t.helperBody}</p>
          <p>{t.helperCan}</p>
        </Card>
      ) : null}
      <CaregiversCard />
      {role === "family" ? (
        <Card title={t.addSignInTitle}>
          <p>{t.addSignInBody}</p>
          <Link to="/account/add-sign-in" appearance="secondary" block>
            {t.addSignIn}
          </Link>
        </Card>
      ) : null}
      <Button
        block
        large
        busy={busy}
        onClick={() => void signOut("/api/auth/sign-out", "thisPhone")}
      >
        {t.signOut}
      </Button>
      {role === "helper" ? null : (
        <>
          <p>{t.everywhereHint}</p>
          <Button
            variant="secondary"
            block
            large
            busy={busy}
            onClick={() => void signOut("/api/auth/sign-out-everywhere", "everywhere")}
          >
            {t.signOutEverywhere}
          </Button>
        </>
      )}
      {role === "owner" && ownerSignIn ? (
        <OwnerDelete
          hasPassword={ownerSignIn.email}
          providers={ownerSignIn.providers}
          busy={busy}
          setBusy={setBusy}
          online={online}
          offlineRef={offlineRef}
          onDeleted={() => {
            done("deleted");
          }}
        />
      ) : null}
      {role === "family" ? (
        <Card title={t.recoveryTitle}>
          <p>{recoveryCode ? t.recoveryBody : t.recoveryNone}</p>
          <Link
            to="/account/recovery-code"
            appearance={recoveryCode ? "secondary" : "primary"}
            block
          >
            {recoveryCode ? t.recoveryLink : t.recoveryFirst}
          </Link>
        </Card>
      ) : null}
      {role === "family" ? (
        <Card title={t.deleteTitle}>
          <p>{t.deleteWarning}</p>
          <form
            className="stack"
            noValidate
            onSubmit={(e) => {
              submitOnce(e, deleteAccount);
            }}
          >
            <ErrorSummary
              id={deleteSummaryId}
              problems={pinError ? [pinError] : []}
              ref={deleteSummaryRef}
            />
            <PinField
              label={t.deletePinLabel}
              hint={t.deletePinHint}
              {...(pinError ? { error: pinError, describedBy: deleteSummaryId } : {})}
              value={pin}
              onChange={setPin}
              autoComplete="current-password"
              ref={pinRef}
            />
            <Button type="submit" variant="secondary" block busy={busy}>
              {busy ? t.working : t.deleteSubmit}
            </Button>
          </form>
        </Card>
      ) : null}
      <p>
        <Link to="/add-to-home-screen">{t.addToHomeScreen}</Link>
      </p>
      <p>
        <Link to="/privacy">{en.privacy.link}</Link>
      </p>
      {/* Always here: the header's Draft badge, the other way to About, goes once every lesson is
          signed off. */}
      <p>
        <Link to="/about">{en.about.link}</Link>
      </p>
    </Page>
  );
}

/** The owner's ways in, and the way to share the family. */
function OwnerParts({ ownerSignIn }: { ownerSignIn: NonNullable<MeResponse["ownerSignIn"]> }) {
  const options = useAuthOptions();
  const notLinked = (options?.providers ?? []).filter((p) => !ownerSignIn.providers.includes(p));
  return (
    <>
      <Card title={t.shareTitle}>
        <p>{t.shareBody}</p>
        <Link to="/account/share" appearance="primary" block>
          {t.share}
        </Link>
      </Card>
      <Card title={t.waysInTitle}>
        <ul>
          <li>{ownerSignIn.email ? t.emailYes : t.emailNo}</li>
          {ownerSignIn.providers.map((p) => (
            <li key={p}>{t.providerLinked.replace("{provider}", providerName(p))}</li>
          ))}
        </ul>
        {ownerSignIn.email ? (
          <p>
            <Link to="/account/password">{t.changePassword}</Link>
          </p>
        ) : null}
        <LinkProviders providers={notLinked} />
      </Card>
    </>
  );
}

/**
 * Deleting the family as its owner: with the password, or, for an owner who signs in only with
 * a provider, after a second "are you sure", as long as they signed in within the last 10
 * minutes (the server answers sign_in_again otherwise).
 */
function OwnerDelete({
  hasPassword,
  providers,
  busy,
  setBusy,
  online,
  offlineRef,
  onDeleted,
}: {
  hasPassword: boolean;
  providers: readonly SignInProvider[];
  busy: boolean;
  setBusy: (busy: boolean) => void;
  online: boolean;
  offlineRef: RefObject<HTMLDivElement | null>;
  onDeleted: () => void;
}) {
  const summaryId = useId();
  const summaryRef = useRef<HTMLDivElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const sureRef = useRef<HTMLDivElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [signInAgain, setSignInAgain] = useState(false);

  async function send(body: { password: string } | Record<string, never>) {
    if (!online) {
      focusAfterSubmit(offlineRef);
      return;
    }
    setBusy(true);
    const result = await apiCall("/api/me", deleteMeResponseSchema, { method: "DELETE", body });
    setBusy(false);
    if (result.ok) {
      setPassword("");
      onDeleted();
      return;
    }
    setProblem(failureText(result.error, en.account.errors.wrongPassword));
    if (result.error === "sign_in_again") {
      // Not a typing mistake: offer the way to sign in again, and read the message first.
      setSignInAgain(true);
      setAsking(false);
      focusAfterSubmit(summaryRef);
      return;
    }
    focusAfterSubmit(hasPassword ? passwordRef : summaryRef);
  }

  async function submit() {
    setProblem(null);
    const p = currentPasswordProblem(password);
    if (p) {
      setProblem(p);
      focusAfterSubmit(passwordRef);
      return;
    }
    await send({ password });
  }

  if (hasPassword) {
    return (
      <Card title={t.deleteTitle}>
        <p>{t.deleteWarning}</p>
        <form
          className="stack"
          noValidate
          onSubmit={(e) => {
            submitOnce(e, submit);
          }}
        >
          <ErrorSummary id={summaryId} problems={problem ? [problem] : []} ref={summaryRef} />
          <PasswordField
            label={t.ownerDeletePasswordLabel}
            hint={t.ownerDeletePasswordHint}
            {...(problem ? { error: problem, describedBy: summaryId } : {})}
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            ref={passwordRef}
          />
          <Button type="submit" variant="secondary" block busy={busy}>
            {busy ? t.working : t.deleteSubmit}
          </Button>
        </form>
      </Card>
    );
  }

  return (
    <Card title={t.deleteTitle}>
      <p>{t.deleteWarning}</p>
      <p>{t.providerDeleteHint}</p>
      <ErrorSummary id={summaryId} problems={problem ? [problem] : []} ref={summaryRef} />
      {signInAgain ? (
        <ProviderButtons
          providers={providers}
          sameFamily
          label={en.account.providers.signInAgainWith}
        />
      ) : null}
      {asking ? (
        <div className="stack" ref={sureRef} tabIndex={-1}>
          <Alert kind="info">{t.providerDeleteSure}</Alert>
          <Button block busy={busy} onClick={() => void send({})}>
            {busy ? t.working : t.providerDeleteYes}
          </Button>
          <Button
            variant="secondary"
            block
            onClick={() => {
              setAsking(false);
            }}
          >
            {t.providerDeleteNo}
          </Button>
        </div>
      ) : (
        <Button
          variant="secondary"
          block
          onClick={() => {
            setProblem(null);
            setAsking(true);
            focusAfterSubmit(sureRef);
          }}
        >
          {t.providerDeleteStart}
        </Button>
      )}
    </Card>
  );
}

/**
 * Who is using this phone, and the ways to the caregiver screens (ADR 0015): "Who is logging" for
 * the owner or a family with no owner, and "Change who is using this phone" for a family-code
 * phone. Shown once the server has answered, since names come from the server.
 */
function CaregiversCard() {
  const { role, confirmed, caregiver } = useSession();
  if (!confirmed || role === null) return null;
  const c = en.caregivers;
  return (
    <Card title={c.accountTitle}>
      <p>
        {caregiver ? fill(c.onThisPhone, { name: nameWithRelationship(caregiver) }) : c.nobodyYet}
      </p>
      {role === "owner" || role === "family" ? (
        <Link to="/account/who-is-logging" appearance="secondary" block>
          {c.whoLogging.accountLink}
        </Link>
      ) : null}
      {role !== "owner" ? (
        <Link to="/account/who-is-using" appearance="secondary" block>
          {c.changePerson}
        </Link>
      ) : null}
    </Card>
  );
}
