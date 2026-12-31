import { lazy, Suspense, useState } from "react";
import { Alert } from "../components/Alert";
import { pageCommit } from "../buildCommit";
import { Button } from "../components/Button";
import { Illustration } from "../components/Illustration";
import { Link } from "../components/Link";
import { Page } from "../components/Page";
import { fill } from "../plan/format";
import { planStore } from "../plan/store";
import { en } from "../strings/en";

// Demo build only. In every other build __DEMO__ is false and this import is dropped.
const DemoPanel = __DEMO__
  ? lazy(() => import("./DemoPanel").then((m) => ({ default: m.DemoPanel })))
  : null;

/**
 * What this app is, what is still a draft, the way to Add to home screen, what it keeps, and
 * "Start over" on this phone.
 */
export function About() {
  const [cleared, setCleared] = useState(false);
  return (
    <Page title={en.about.title}>
      <Illustration scene="welcome" tone={1} className="hero-art" />
      {DemoPanel ? (
        <Suspense fallback={null}>
          <DemoPanel />
        </Suspense>
      ) : null}
      <section className="soft-card soft-card--sun stack" aria-labelledby="about-draft">
        <h2 id="about-draft">{en.about.draftTitle}</h2>
        <p>{en.about.draftBody}</p>
        <p>
          <strong>{en.about.notAdvice}</strong>
        </p>
      </section>
      {/* Home's footer used to link here and to Add to home screen. Both links now live in the
          Draft badge's popover (at Home's foot); About keeps the way on to Add to home screen, which also works
          once the badge is gone (all signed off, real site). */}
      <p>
        <Link to="/add-to-home-screen">{en.home.addToHomeScreen}</Link>
      </p>
      <section className="stack" aria-labelledby="about-privacy">
        <h2 id="about-privacy">{en.about.privacyTitle}</h2>
        <p>{en.about.privacyBody}</p>
        <p>
          <Link to="/privacy">{en.about.privacyLink}</Link>
        </p>
        <Button
          variant="secondary"
          onClick={() => {
            planStore.clear();
            setCleared(true);
          }}
        >
          {en.about.startOver}
        </Button>
        <div role="status">
          {cleared ? (
            <Alert kind="success" live={false}>
              {en.about.startOverDone}
            </Alert>
          ) : null}
        </div>
      </section>
      <p className="fine-print">{en.about.credits}</p>
      <p className="fine-print" data-testid="build-version">
        {fill(en.about.version, { commit: pageCommit() })}
      </p>
    </Page>
  );
}
