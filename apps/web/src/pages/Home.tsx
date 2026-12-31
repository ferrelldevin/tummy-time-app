import { Fragment, lazy, Suspense, type ReactNode } from "react";
import { Link as RouterLink } from "react-router";
import { Icon } from "../components/Icon";
import { Illustration } from "../components/Illustration";
import { Link } from "../components/Link";
import { DraftBadgeSlot } from "../components/DraftBadgeSlot";
import { Page } from "../components/Page";
import { correctedAgeText } from "../plan/format";
import { allAnswers, currentAnswers, usePlan, weeksSince } from "../plan/store";
import { TIMER_OPENS_AFTER, useTimerOpen } from "../plan/timer-lock";
import { useServerStatus } from "../health-status";
import { useSession } from "../session";
import { en } from "../strings/en";
import { useOnline } from "../useOnline";
import { installSlot } from "../install/slot";
import { HOME_ORDER, LEAD_AFTER, type HomeSection } from "./home/order";

// Each loads its own files, so Home stays small: the lesson files and the log code.
const NextLesson = lazy(() =>
  import("./ContentRoutes").then((m) => ({ default: m.NextLessonRoute })),
);
const YourLessons = lazy(() =>
  import("./ContentRoutes").then((m) => ({ default: m.YourLessonsRoute })),
);
const TodayCard = lazy(() => import("./log/LogRoutes").then((m) => ({ default: m.TodayCard })));
const AnswersCard = lazy(() => import("./log/LogRoutes").then((m) => ({ default: m.AnswersCard })));
const GettingStartedLink = lazy(() =>
  import("./log/LogRoutes").then((m) => ({ default: m.GettingStartedLink })),
);

/**
 * Home. By Devin's decision (studio-picks.json "departures") it opens with the next lesson
 * card (or "Make it yours" before there is a plan), then one row with the two quick actions,
 * "Start tummy time" and "Baby crying?", side by side. The other three studio sections follow in
 * the studio's saved order (HOME_ORDER). Each section's wrapper carries its studio key in
 * data-studio, so the order test can check both where a section sits and that it is the section
 * the studio means by that key.
 *
 * The header already shows the logo and "TeleTummy", so Home shows no second title and no
 * greeting. The h1 stays, for screen readers only, so Home still has one h1 that names the screen
 * and takes focus like every other.
 */
export function Home() {
  const planState = usePlan();
  // The picked baby's answers (else this phone's own), and their age range moved on by the weeks
  // since they were given (ADR 0026).
  const current = currentAnswers(planState);
  const hasPlan = allAnswers(planState).length > 0;
  const { status } = useSession();
  const server = useServerStatus();
  const online = useOnline();
  const age = current ? correctedAgeText(current.profile, weeksSince(current.week)).short : null;
  // The timer opens after the first lesson (ADR 0024). Until then Home offers that lesson in the
  // timer's place. "Baby crying?" and "When to call" never wait for a lesson.
  const timerOpen = useTimerOpen();
  const setUpLink = (
    <Link to="/getting-started" appearance="primary">
      {en.home.setUpButton}
      <Icon name="arrowRight" />
    </Link>
  );

  // Each studio section is built once here; HOME_ORDER (the studio's saved order) says where it
  // goes. The keys mean what they mean in the studio (studio-picks.json, "homeSections").
  const sections: Record<HomeSection, ReactNode> = {
    // The studio's "hero" is the next lesson card. Before there is a plan there is no next lesson
    // yet, so its place holds "Make it yours", which makes the plan.
    // NextLesson loads its own files; it suspends to the boundary around all the sections below,
    // so nothing under it is drawn first and then pushed down when it arrives.
    hero: (
      <>
        {/* "Whose are your answers?" or "Is Fox still 2 to 4 months?", when one applies. */}
        {status === "signedIn" ? (
          <Suspense fallback={null}>
            <AnswersCard />
          </Suspense>
        ) : null}
        {hasPlan ? (
          <NextLesson />
        ) : (
          <section
            className="soft-card soft-card--teal setup-card setup-card--compact"
            aria-labelledby="setup-title"
          >
            {/* Drawn 6.5rem square, so the phone fetches the small file. */}
            <Illustration scene="welcome" className="setup-card__art" sizes="6.5rem" />
            <div className="stack">
              <h2 id="setup-title">{en.home.setUpTitle}</h2>
              <p>{en.home.setUpBody}</p>
              {status === "signedIn" ? (
                // With two or more babies, it names the picked baby (ADR 0026).
                <Suspense fallback={setUpLink}>
                  <GettingStartedLink appearance="primary">
                    {en.home.setUpButton}
                    <Icon name="arrowRight" />
                  </GettingStartedLink>
                </Suspense>
              ) : (
                setUpLink
              )}
            </div>
          </section>
        )}
      </>
    ),
    today: (
      <section className="stack" aria-labelledby="today-title">
        {/* No round play button by the heading any more (Devin, Dec 30): it only opened the timer,
            which "Start tummy time" just above already does. */}
        <h2 id="today-title">{en.home.todayTitle}</h2>
        {status === "signedIn" ? (
          <Suspense fallback={<p className="today-line">{en.states.loading}</p>}>
            <TodayCard />
          </Suspense>
        ) : (
          // A real button, not a link inside the sentence (Devin, Dec 30: it "just looks like a
          // link"). Outlined, so Start tummy time stays the one filled action.
          <>
            <p>{en.home.todaySignedOut}</p>
            <Link to="/welcome" appearance="secondary" block>
              {en.home.todaySignInLink}
            </Link>
          </>
        )}
      </section>
    ),
    call: (
      // The soft red tint marks it (Devin, Dec 30: "I like the red tinted When to call"), with a
      // "!" in place of the red phone circle, which read as an end-call button.
      <RouterLink to="/when-to-call" className="calm-card call-card">
        <span className="calm-card__icon call-card__icon" aria-hidden="true">
          {en.whenToCall.mark}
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

  // The two quick actions, one row, each as wide as its words need (Devin: on two rows they took too
  // much of the screen). Start is the filled one; Baby crying is the tinted, quieter one. The
  // Baby crying hint is no longer drawn, but stays in the link's name for screen readers, so its
  // name is unchanged. With large text the row cannot fit two, so the tiles stack (styles.css).
  // Each icon sits inside its label, at the start of the first line, so a label that wraps
  // stays compact and every line is centred in the tile (Dec 30 drawing: slim tiles).
  const lead = (
    <div className="home-lead" data-home-lead="">
      {timerOpen ? (
        <Link to="/start-tummy-time" appearance="primary" className="home-tile">
          <span className="home-tile__label">
            <Icon name="clock" />
            {en.home.startTummyTime}
          </span>
        </Link>
      ) : (
        // Before the first lesson: the same filled tile, in the same place, but it goes to that
        // lesson, with a book rather than a lock, since this tile is the way in (the lock stays on
        // the Timer tab). The hint is for screen readers only, after the words on the tile, so
        // the link's name starts with what is seen (WCAG 2.5.3).
        <Link to={`/lessons/${TIMER_OPENS_AFTER}`} appearance="primary" className="home-tile">
          <span className="home-tile__label">
            <Icon name="book" />
            {en.timerLock.tile}
          </span>
          {/* The full stop ends the tile's words, so the two are heard as two sentences. */}
          <span className="visually-hidden">. {en.timerLock.tileHint}</span>
        </Link>
      )}
      <RouterLink to="/baby-crying" className="home-tile home-tile--crying">
        <span className="home-tile__label">
          <Icon name="heart" />
          {en.home.babyCrying}
        </span>
        {/* "Try this" left the tile to keep it one line (Devin, Dec 30); screen readers still
            hear it, after the words on the tile. */}
        <span className="visually-hidden">{` ${en.home.babyCryingTry} ${en.home.babyCryingHint}`}</span>
      </RouterLink>
    </div>
  );

  return (
    <Page title={en.home.title} titleHidden>
      {age ? (
        <p className="chip">
          <Icon name="sparkle" size={18} />
          {en.home.correctedChip}: {age}
        </p>
      ) : null}
      {/* One boundary for every section: with a plan, the lesson card's files load first, and
          the sections (the quick actions among them) are drawn together once it is ready. With a
          boundary of its own, the card arrived late and pushed "Start tummy time" down by its
          whole height, just as a parent might tap it. Today and Your lessons keep their own
          boundaries, so they fill in below without moving anything above them. */}
      <Suspense fallback={null}>
        {HOME_ORDER.map((key) => (
          <Fragment key={key}>
            <div data-studio={key}>{sections[key]}</div>
            {key === LEAD_AFTER ? lead : null}
          </Fragment>
        ))}
        {/* The spot for "Add TeleTummy to your home screen", once the first lesson is done
            (install/slot.ts): a card in the page under Your lessons, never over a button (Devin,
            Dec 31). Inside this boundary, so the spot only exists once the sections above it are
            drawn and the card never shows first at the top. Empty, it takes no room. */}
        <div
          className="home-install"
          ref={(node) => {
            if (!node) return;
            installSlot.set(node);
            return () => {
              installSlot.clear(node);
            };
          }}
        />
      </Suspense>

      {/* The Draft badge, at the foot of Home since the header row became the logo, "Worried?" and
          the round button (Dec 30). At the foot, not the top, so the next lesson card stays the
          first thing on Home and the first stop for the keyboard. The same badge and popover: the
          test-site and draft words, About this app and Add to home screen. It draws nothing on the
          real site with signed-off lessons. The demo has no server, so it has no server line. */}
      <div className="home-draft">
        <DraftBadgeSlot />
      </div>
      {__DEMO__ ? null : (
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
