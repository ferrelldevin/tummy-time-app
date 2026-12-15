import { Fragment, lazy, Suspense, type ReactNode } from "react";
import { Link as RouterLink } from "react-router";
import { Icon } from "../components/Icon";
import { Illustration } from "../components/Illustration";
import { Link } from "../components/Link";
import { Page } from "../components/Page";
import { correctedAgeText } from "../plan/format";
import { usePlan } from "../plan/store";
import { useServerStatus } from "../health-status";
import { useSession } from "../session";
import { en } from "../strings/en";
import { useOnline } from "../useOnline";
import { HOME_ORDER, type HomeSection } from "./home/order";

// Both load their own files, so Home stays small: the lesson files and the log code.
const NextLesson = lazy(() =>
  import("./ContentRoutes").then((m) => ({ default: m.NextLessonRoute })),
);
const TodayCard = lazy(() => import("./log/LogRoutes").then((m) => ({ default: m.TodayCard })));

/**
 * Home, in the design studio's saved order (HOME_ORDER, from docs/design/studio-picks.json): the
 * two things a tired caregiver most often needs (start tummy time, and a quieter link for help
 * with crying), then
 * today's tummy time, then when to call, then the next lesson.
 *
 * The header already shows the logo and "TeleTummy", so Home shows no second title and no
 * greeting: "Start tummy time" is the first thing in the main area. The h1 stays, for screen
 * readers only, so Home still has one h1 that names the screen and takes focus like every other.
 */
export function Home() {
  const { profile } = usePlan();
  const { status } = useSession();
  const server = useServerStatus();
  const online = useOnline();
  const age = profile ? correctedAgeText(profile).short : null;

  // Each section is built once here; HOME_ORDER (the studio's saved order) says where it goes.
  const sections: Record<HomeSection, ReactNode> = {
    hero: (
      // One primary action and one quiet one, centered and sized to their words (chapter 34,
      // section 7): a full-width bar reads as a banner, not as a button.
      <div className="hero-actions">
        <Link to="/start-tummy-time" appearance="primary" large className="btn--hero">
          <Icon name="clock" />
          {en.home.startTummyTime}
        </Link>
        <RouterLink to="/baby-crying" className="crying-link">
          <span className="crying-link__chip">
            <Icon name="heart" size={20} />
            {en.home.babyCrying}
            <Icon name="arrowRight" size={18} />
          </span>
          <span className="crying-link__hint">{en.home.babyCryingHint}</span>
        </RouterLink>
      </div>
    ),
    today: (
      <section className="stack" aria-labelledby="today-title">
        <h2 id="today-title">{en.home.todayTitle}</h2>
        {status === "signedIn" ? (
          <Suspense fallback={<p className="today-line">{en.states.loading}</p>}>
            <TodayCard />
          </Suspense>
        ) : (
          <p>
            {en.home.todaySignedOut} <Link to="/welcome">{en.home.todaySignInLink}</Link>
          </p>
        )}
      </section>
    ),
    call: (
      <RouterLink to="/when-to-call" className="calm-card call-card">
        <span className="calm-card__icon call-card__icon" aria-hidden="true">
          <Icon name="phone" />
        </span>
        <span className="calm-card__text">
          <span className="calm-card__title">{en.whenToCall.title}</span>
          <span className="calm-card__hint">{en.whenToCall.getHelp}</span>
        </span>
        <Icon name="arrowRight" />
      </RouterLink>
    ),
    journey: profile ? (
      <Suspense fallback={null}>
        <NextLesson />
      </Suspense>
    ) : (
      <section className="soft-card soft-card--teal setup-card" aria-labelledby="setup-title">
        <Illustration scene="welcome" className="setup-card__art" />
        <div className="stack">
          <h2 id="setup-title">{en.home.setUpTitle}</h2>
          <p>{en.home.setUpBody}</p>
          <Link to="/getting-started" appearance="primary">
            {en.home.setUpButton}
            <Icon name="arrowRight" />
          </Link>
        </div>
      </section>
    ),
  };

  return (
    <Page title={en.home.title} titleHidden>
      {age ? (
        <p className="chip">
          <Icon name="sparkle" size={18} />
          {en.home.correctedChip}: {age}
        </p>
      ) : null}
      {HOME_ORDER.map((key) => (
        <Fragment key={key}>{sections[key]}</Fragment>
      ))}

      <ul className="footer-links" role="list">
        <li>
          <Link to="/add-to-home-screen">{en.home.addToHomeScreen}</Link>
        </li>
        <li>
          <Link to="/about">{en.about.link}</Link>
        </li>
      </ul>
      {__DEMO__ ? (
        <p className="fine-print">{en.server.demo}</p>
      ) : (
        // Says nothing while all is well, so nothing is read out each time Home opens. The line
        // appears in a polite live region that is always here, so it is heard when it appears.
        // Offline, the app shell's offline notice already says it, so this stays empty.
        <div className="server-slot" role="status">
          {online && server === "unreachable" ? (
            <p className="fine-print">{en.server.unreachable}</p>
          ) : null}
        </div>
      )}
    </Page>
  );
}
