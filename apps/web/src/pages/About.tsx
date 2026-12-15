import { lazy, Suspense, useState } from "react";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { Illustration } from "../components/Illustration";
import { Link } from "../components/Link";
import { Page } from "../components/Page";
import { SiteNotice } from "../components/SiteNotice";
import { planStore } from "../plan/store";
import { en } from "../strings/en";

// Demo build only. In every other build __DEMO__ is false and this import is dropped.
const DemoPanel = __DEMO__
  ? lazy(() => import("./DemoPanel").then((m) => ({ default: m.DemoPanel })))
  : null;

/** What this app is, what is still a draft, what it keeps, and "Start over" on this phone. */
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
      {/* The test-site line of Home's notice (components/SiteNotice.tsx). Not its draft line: the
          card below already says that everything here is a draft, so About says it once. */}
      <SiteNotice draftLessons={false} />
      <section className="soft-card soft-card--sun stack" aria-labelledby="about-draft">
        <h2 id="about-draft">{en.about.draftTitle}</h2>
        <p>{en.about.draftBody}</p>
        <p>
          <strong>{en.about.notAdvice}</strong>
        </p>
      </section>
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
    </Page>
  );
}
