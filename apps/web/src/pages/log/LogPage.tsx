import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { takeDeleted } from "../../log/deleted-handoff";
import { Button } from "../../components/Button";
import { Link } from "../../components/Link";
import { RowArrow } from "../../components/RowArrow";
import { Page } from "../../components/Page";
import { EmptyState, ErrorState, LoadingState } from "../../components/StateViews";
import type { LocalEntry } from "../../log/store";
import {
  dayTotalText,
  entryText,
  fill,
  lengthText,
  timeOfDayText,
  weekRangeText,
} from "../../log/format";
import { useLogSync } from "../../log/useLogSync";
import { loggedByName, useCaregivers } from "../../caregivers/caregivers";
import { useSession } from "../../session";
import { en } from "../../strings/en";
import { loggedBefore, weekDays } from "../../log/week";
import { byDay } from "./by-day";
import { SyncStatusLine } from "./SyncStatusLine";
import { WeekChart, weekTotalText } from "./WeekChart";
import { DayTotalsByBaby } from "./DayTotalsByBaby";
import type { BabyRead } from "@tummy/shared";
import { BabyAvatar, babyWord } from "../../babies/BabyAvatar";
import { BabyPicker } from "../../babies/BabyPicker";
import { babyFor, timesFor } from "../../babies/rules";
import { useBabies } from "../../babies/useBabies";

const t = en.log;

/** The time's own link in the list: where focus goes back to after Undo. */
const entryLinkId = (id: string) => `entry-${id}`;

/**
 * The log: every tummy time on this phone, by day, newest first, each day with its number of
 * sessions and its total minutes (the session log the client asked for on 8 Dec 2026). Each time
 * opens its own screen, which holds Delete; after a delete the log says so and offers Undo, which
 * stays until the next delete or undo, or until the person leaves the screen (WCAG 2.2.1: no time
 * limit). Focus goes to Undo after a delete, and back to the time after Undo.
 *
 * The week chart steps back and forth a week at a time. The list below it stays the whole log:
 * it already holds every day, so cutting it to the chart's week would only hide times.
 */
export function LogPage() {
  const { sync, state, failed } = useLogSync();
  const { caregiver } = useSession();
  const caregivers = useCaregivers();
  const location = useLocation();
  const navigate = useNavigate();
  const [notice, setNotice] = useState("");
  const [undo, setUndo] = useState<LocalEntry | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [weeksBack, setWeeksBack] = useState(0);
  const [weekNotice, setWeekNotice] = useState("");
  const undoRef = useRef<HTMLButtonElement>(null);
  // One Undo at a time: a double tap must not put the time back twice.
  const undoing = useRef(false);
  const failTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      clearTimeout(failTimer.current);
    },
    [],
  );
  // Which times to show (ADR 0026): one baby, or Everyone (null). Starts on the picked baby, and
  // only matters with two or more babies showing. Never one sum over all babies.
  const babies = useBabies();
  // In the address (?show=everyone or a baby's ID), so coming back from a time's own screen keeps
  // it, and focus can go back to that time after Undo.
  const [search, setSearch] = useSearchParams();
  const filter = search.get("show") ?? undefined;
  const setFilter = (next: string) => {
    setSearch({ show: next }, { replace: true, preventScrollReset: true });
  };
  // The filter shows with two or more babies, and also with a hidden baby, so a hidden baby's
  // times can still be seen and moved (under Everyone). With one baby showing, that baby's times
  // only by default, so a hidden baby's minutes never join its totals.
  const offerFilter = babies.many || babies.all.some((b) => b.hidden);
  const shownBaby: BabyRead | null =
    offerFilter && filter === "everyone"
      ? null
      : (babies.showing.find((b) => b.id === filter) ?? babies.picked);
  // Everyone: per-baby totals, whenever the family has babies (also when none is showing).
  const everyone = shownBaby === null && state.babies.length > 0;
  const entries = shownBaby ? timesFor(state.entries, state.babies, shownBaby.id) : state.entries;

  // Arrived from "Add a time" after saving: say so in the live region (written after the
  // screen appears, so a screen reader announces it), and forget it so a reload does not repeat it.
  const arrivedSaved = (location.state as { saved?: boolean } | null)?.saved === true;
  useEffect(() => {
    if (!arrivedSaved) return;
    setNotice(t.savedFlash);
    void navigate(
      { pathname: location.pathname, search: location.search },
      { replace: true, state: null },
    );
  }, [arrivedSaved, navigate, location.pathname, location.search]);

  // Arrived from a time's own screen after Delete: say so and offer Undo, which takes focus.
  // Taken once from memory (log/deleted-handoff.ts), so a reload does not offer it again.
  useEffect(() => {
    const deleted = takeDeleted();
    if (!deleted) return;
    setUndo(deleted);
    setNotice(
      fill(t.deleted, { entry: entryText(new Date(deleted.startedAt), deleted.durationSeconds) }),
    );
  }, []);

  useEffect(() => {
    if (undo) undoRef.current?.focus();
  }, [undo]);

  useEffect(() => {
    if (focusId === null) return;
    if (entries.some((e) => e.id === focusId)) {
      document.getElementById(entryLinkId(focusId))?.focus();
      setFocusId(null);
    } else if (state.entries.some((e) => e.id === focusId)) {
      // Back, but not in the times shown (another baby's): focus the heading, never the page.
      document.querySelector<HTMLElement>(".page-heading")?.focus();
      setFocusId(null);
    }
  }, [focusId, entries, state.entries]);

  async function putBack() {
    if (sync === null || undo === null || undoing.current) return;
    undoing.current = true;
    clearTimeout(failTimer.current);
    const entry = undo;
    try {
      await sync.restore(entry);
    } catch {
      // This phone could not write it back (storage full or blocked): say so, keep Undo. Cleared
      // first, so the same words are announced again on a second failure.
      setNotice("");
      failTimer.current = setTimeout(() => {
        setNotice(t.undoFailed);
      }, 50);
      return;
    } finally {
      undoing.current = false;
    }
    setUndo(null);
    setFocusId(entry.id);
    setNotice(
      fill(t.putBack, { entry: entryText(new Date(entry.startedAt), entry.durationSeconds) }),
    );
  }

  /** Shows another week, and says which (its days and total) for screen readers. */
  function showWeek(next: number) {
    const now = new Date();
    const days = weekDays(entries, now, next);
    const first = days[0];
    const last = days.at(-1);
    setWeeksBack(next);
    if (first && last) {
      setWeekNotice(
        fill(en.week.shown, {
          range: weekRangeText(first.date, last.date, now),
          total: weekTotalText(days, next === 0),
        }),
      );
    }
  }

  let body;
  if (failed) {
    body = (
      <ErrorState
        onRetry={() => {
          window.location.reload();
        }}
      />
    );
  } else if (!state.ready) {
    body = <LoadingState />;
  } else if (entries.length === 0) {
    body = <EmptyState title={t.emptyTitle} body={t.emptyBody} />;
  } else {
    body = byDay(entries, new Date()).map((group) => (
      <section key={group.key} aria-labelledby={`day-${group.key}`} className="log-day">
        <h2 id={`day-${group.key}`}>{group.heading}</h2>
        {everyone ? (
          <DayTotalsByBaby entries={group.entries} babies={state.babies} />
        ) : (
          <p className="log-day__total">
            {dayTotalText(
              group.entries.length,
              group.entries.reduce((sum, e) => sum + e.durationSeconds, 0),
            )}
          </p>
        )}
        <ul className="log-list" role="list">
          {group.entries.map((entry) => {
            const start = new Date(entry.startedAt);
            return (
              <li key={entry.id} className="log-entry">
                {/* The time opens its own screen, which holds Change and Delete. */}
                <p className="log-entry__text">
                  <Link
                    to={`/log/entries/${entry.id}`}
                    className="row-link"
                    id={entryLinkId(entry.id)}
                    state={{ from: `/log${location.search}`, direct: true }}
                  >
                    <span className="log-entry__time">{timeOfDayText(start)}</span>{" "}
                    <span>{lengthText(entry.durationSeconds)}</span>
                  </Link>
                </p>
                {/* Whose time and who logged it, on one line, centered with the time. */}
                <p className="log-entry__meta">
                  {everyone ? <EntryBaby entry={entry} babies={state.babies} /> : null}
                  <span className="log-entry__by">
                    {fill(en.caregivers.loggedBy, {
                      name: loggedByName(caregivers, entry.caregiverId),
                    })}
                  </span>
                </p>
                <RowArrow />
                {entry.notSaved ? <p className="log-entry__warning">{t.notSaved}</p> : null}
              </li>
            );
          })}
        </ul>
      </section>
    ));
  }

  return (
    <Page title={t.title}>
      {/* Start tummy time first, the one filled button; the other ways in sit under it, quieter
          (Dec 31 review: three full-width buttons, with "Finish the basics" above the main one). */}
      <Link to="/start-tummy-time" appearance="primary" block large>
        {t.start}
      </Link>
      <div className="log-more">
        <Link to="/log/add" appearance="secondary">
          {t.add}
        </Link>
        {caregiver && !caregiver.basicsDone ? (
          <Link to="/new-caregiver/basics" state={{ from: "/log" }}>
            {en.caregivers.finishBasics}
          </Link>
        ) : null}
        {/* Beside Add a time, like the Timer's line beside "Your log": no empty line above Start
            tummy time, and nothing above the buttons moves when the words come and go. */}
        <SyncStatusLine state={state} inline />
      </div>
      <div className="log-notice">
        <p role="status" id="log-notice">
          {notice}
        </p>
        {undo ? (
          <Button
            variant="secondary"
            ref={undoRef}
            // Read with the button, in case the status line's words were not read out as focus
            // moved here.
            aria-describedby="log-notice"
            onClick={() => void putBack()}
          >
            {t.undo}
          </Button>
        ) : null}
      </div>
      {offerFilter && babies.showing.length > 0 ? (
        <BabyPicker
          legend={en.babies.showLegend}
          babies={babies.showing}
          value={shownBaby?.id ?? null}
          allowNone
          noneLabel={en.babies.everyone}
          onChange={(id) => {
            setFilter(id ?? "everyone");
            setWeeksBack(0);
          }}
        />
      ) : null}
      {state.ready && entries.length > 0 && !everyone ? (
        <LogWeekChart
          baby={babies.many ? shownBaby : null}
          entries={entries}
          weeksBack={weeksBack}
          announcement={weekNotice}
          onShow={showWeek}
        />
      ) : null}
      {body}
    </Page>
  );
}

function LogWeekChart({
  baby,
  entries,
  weeksBack,
  announcement,
  onShow,
}: {
  baby: BabyRead | null;
  entries: LocalEntry[];
  weeksBack: number;
  announcement: string;
  onShow: (weeksBack: number) => void;
}) {
  const days = weekDays(entries, new Date(), weeksBack);
  const first = days[0];
  return (
    <WeekChart
      days={days}
      baby={baby}
      nav={{
        weeksBack,
        canGoBack: first ? loggedBefore(entries, first.date) : false,
        onPrevious: () => {
          onShow(weeksBack + 1);
        },
        onNext: () => {
          onShow(Math.max(0, weeksBack - 1));
        },
        announcement,
      }}
    />
  );
}

/** Whose time it is, in the Everyone view; a time with no baby links to Change a time. */
function EntryBaby({ entry, babies }: { entry: LocalEntry; babies: BabyRead[] }) {
  const baby = babyFor(entry, babies);
  if (!baby) {
    return (
      <span className="log-entry__baby">
        <Link to={`/log/entries/${entry.id}/edit`}>{en.babies.noBabyTap}</Link>
      </span>
    );
  }
  return (
    <span className="log-entry__baby">
      <BabyAvatar baby={baby} size={24} />
      <span>{babyWord(baby)}</span>
    </span>
  );
}
