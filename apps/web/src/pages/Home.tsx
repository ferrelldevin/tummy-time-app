import { lazy, Suspense, type ReactNode } from "react";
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

// Each loads its own files, so Home stays small: the lesson files and the log code.
const NextLesson = lazy(() =>
  import("./ContentRoutes").then((m) => ({ default: m.NextLessonRoute })),
);
const YourLessons = lazy(() =>
  import("./ContentRoutes").then((m) => ({ default: m.YourLessonsRoute })),
);
const TodayCard = lazy(() => import("./log/LogRoutes").then((m) => ({ default: m.TodayCard })));

/**
 * A word joiner (U+2060): no line break here, so an icon stays on the line of the word beside it
 * when a pill's words wrap. Hidden from screen readers, so link names stay plain words.
 */
function NoBreak() {
  return <span aria-hidden="true">{"\u2060"}</span>;
}

/**
 * Home. By Devin's decision it leads with "Start tummy time" and, under it, the small
 * "Baby crying?" pill (studio-picks.json, "departures"). Then the design studio's four sections in
 * its saved order (HOME_ORDER): the next lesson card, today's tummy time, when to call, and
 * "Your lessons". Each section's wrapper carries its studio key in data-studio, so the order test
 * can check both where a section sits and that it is the section the studio means by that key.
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

  // Each studio section is built once here; HOME_ORDER (the studio's saved order) says where it
  // goes. The keys mean what they mean in the studio (studio-picks.json, "homeSections").
  const sections: Record<HomeSection, ReactNode> = {
    // The studio's "hero" is the next lesson card. Before there is a plan there is no next lesson
    // yet, so its place holds "Make it yours", which makes the plan.
    hero: profile ? (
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
    today: (
      <section className="stack" aria-labelledby="today-title">
        <div className="section-head">
          <h2 id="today-title">{en.home.todayTitle}</h2>
          {/* The studio's round play button: tummy time starts from Today too. It goes where the
              lead's "Start tummy time" goes, so it has the same name: one place, one name. */}
          <RouterLink
            to="/start-tummy-time"
            className="today-go"
            aria-label={en.home.startTummyTime}
          >
            <Icon name="play" filled />
          </RouterLink>
        </div>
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
    journey: (
      <Suspense fallback={null}>
        <YourLessons />
      </Suspense>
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
      {/* Devin's lead (studio-picks.json, "departures"): one primary action and one quiet one,
          centered and sized to their words. The words sit in one inline label, so when they wrap
          (large text) every line is centered in the pill, the icons with them. */}
      <div className="home-lead" data-home-lead="">
        <Link to="/start-tummy-time" appearance="primary" large className="btn--lead">
          <span className="pill-label">
            <Icon name="clock" />
            <NoBreak />
            {en.home.startTummyTime}
          </span>
        </Link>
        <RouterLink to="/baby-crying" className="crying-link">
          <span className="crying-link__chip">
            <span className="pill-label">
              <Icon name="heart" size={20} />
              <NoBreak />
              {en.home.babyCrying}
              <NoBreak />
              <Icon name="arrowRight" size={18} />
            </span>
          </span>
          <span className="crying-link__hint">{en.home.babyCryingHint}</span>
        </RouterLink>
      </div>
      {HOME_ORDER.map((key) => (
        <div key={key} data-studio={key}>
          {sections[key]}
        </div>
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
