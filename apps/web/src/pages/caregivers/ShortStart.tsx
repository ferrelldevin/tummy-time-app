import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { markBasicsDone } from "../../caregivers/caregivers";
import { useTimerOpen } from "../../plan/timer-lock";
import { useSession } from "../../session";
import { en } from "../../strings/en";
import { safeFrom, type StartState } from "./WhoIsUsing";

const t = en.caregivers;

/**
 * The short start for someone new to the family's log (ADR 0015), step 1: the safety basics.
 * Every safety line is word for word from docs/knowledge/content-style-guide.md and carries the
 * draft label until a clinician signs off. The lessons and When to call go deeper.
 */
export function Basics() {
  const location = useLocation();
  const from = safeFrom(location.state);
  const state: StartState = { from };
  return (
    <Page title={t.basics.title} eyebrow={t.basics.eyebrow}>
      <p>{t.basics.intro}</p>
      <Alert kind="info">{en.draftLabel}</Alert>
      <Card>
        <ul className="short-start__list">
          <li>{t.basics.setUp}</li>
          <li>{t.basics.fussing}</li>
          <li>
            {t.basics.asleepLead} {t.basics.asleep}
          </li>
          <li>
            <strong>{t.basics.emergency}</strong>
          </li>
          <li>{t.basics.getHelp}</li>
        </ul>
      </Card>
      <section className="stack" aria-labelledby="basics-more">
        <h2 id="basics-more">{t.basics.moreTitle}</h2>
        <ul className="short-start__links">
          <li>
            <Link to="/lessons/safe-setup">{t.basics.lessonSafeSetup}</Link>
          </li>
          <li>
            <Link to="/lessons/when-baby-cries">{t.basics.lessonCrying}</Link>
          </li>
          <li>
            <Link to="/when-to-call">{t.basics.whenToCall}</Link>
          </li>
        </ul>
      </section>
      <Link to="/new-caregiver/how-to-log" state={state} appearance="primary" block large>
        {t.basics.next}
      </Link>
      <Link to={from} appearance="secondary" block>
        {t.basics.skip}
      </Link>
    </Page>
  );
}

/**
 * Step 2: how to log a session, so every time this person logs is saved the same way. While the
 * timer is still closed on this phone (ADR 0024), the first lesson is the first step. Done marks
 * the short start finished on the server; Skip leaves it open, and the log offers it again.
 */
export function HowToLog() {
  const { refresh } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const from = safeFrom(location.state);
  // Until the first lesson is done on this phone, "Tap Start tummy time" would lead to the
  // locked timer, so the lesson comes first in the list.
  const timerOpen = useTimerOpen();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const failedRef = useRef<HTMLDivElement>(null);

  async function done() {
    setSaving(true);
    setFailed(false);
    const result = await markBasicsDone();
    if (!result.ok) {
      setSaving(false);
      setFailed(true);
      failedRef.current?.focus();
      return;
    }
    await refresh();
    void navigate(from);
  }

  return (
    <Page title={t.howToLog.title} eyebrow={t.howToLog.eyebrow}>
      <ol className="short-start__steps">
        {timerOpen ? null : <li>{t.howToLog.firstLesson}</li>}
        {t.howToLog.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p>{t.howToLog.yourName}</p>
      <div ref={failedRef} tabIndex={-1}>
        {failed ? <Alert kind="error">{t.howToLog.failed}</Alert> : null}
      </div>
      <Button block large busy={saving} onClick={() => void done()}>
        {saving ? t.howToLog.saving : t.howToLog.done}
      </Button>
      <Link to={from} appearance="secondary" block>
        {t.howToLog.skip}
      </Link>
    </Page>
  );
}
