import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Button } from "../../components/Button";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { EmptyState, ErrorState, LoadingState } from "../../components/StateViews";
import type { LocalEntry } from "../../log/store";
import {
  dayHeading,
  dayTotalText,
  entryText,
  fill,
  lengthText,
  localDayKey,
  timeOfDayText,
  weekRangeText,
} from "../../log/format";
import { useLogSync } from "../../log/useLogSync";
import { loggedByName, useCaregivers } from "../../caregivers/caregivers";
import { useSession } from "../../session";
import { en } from "../../strings/en";
import { loggedBefore, weekDays } from "../../log/week";
import { SyncStatusLine } from "./SyncStatusLine";
import { WeekChart, weekTotalText } from "./WeekChart";

const t = en.log;

interface DayGroup {
  key: string;
  heading: string;
  entries: LocalEntry[];
}

/** Entries are already newest first; this cuts them into days on this phone's own calendar. */
function byDay(entries: LocalEntry[], now: Date): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const entry of entries) {
    const start = new Date(entry.startedAt);
    const key = localDayKey(start);
    const last = groups.at(-1);
    if (last?.key === key) {
      last.entries.push(entry);
    } else {
      groups.push({ key, heading: dayHeading(start, now), entries: [entry] });
    }
  }
  return groups;
}

const deleteButtonId = (id: string) => `delete-${id}`;

/**
 * The log: every tummy time on this phone, by day, newest first, each day with its number of
 * sessions and its total minutes (the session log the client asked for on 8 Dec 2026). Delete has an Undo that stays
 * until the next delete or undo, or until the person leaves the screen (WCAG 2.2.1: no time
 * limit). Focus goes to Undo after a delete, and back to the entry after Undo.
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

  // Arrived from "Add a time" after saving: say so in the live region (written after the
  // screen appears, so a screen reader announces it), and forget it so a reload does not repeat it.
  const arrivedSaved = (location.state as { saved?: boolean } | null)?.saved === true;
  useEffect(() => {
    if (!arrivedSaved) return;
    setNotice(t.savedFlash);
    void navigate(location.pathname, { replace: true, state: null });
  }, [arrivedSaved, navigate, location.pathname]);

  useEffect(() => {
    if (undo) undoRef.current?.focus();
  }, [undo]);

  useEffect(() => {
    if (focusId === null || !state.entries.some((e) => e.id === focusId)) return;
    document.getElementById(deleteButtonId(focusId))?.focus();
    setFocusId(null);
  }, [focusId, state.entries]);

  async function remove(entry: LocalEntry) {
    if (sync === null) return;
    let removed: LocalEntry | undefined;
    try {
      removed = await sync.remove(entry.id);
    } catch {
      // This phone's copy could not save it (sync stopped, or storage failed): say so.
      setNotice(t.deleteFailed);
      return;
    }
    if (removed === undefined) return;
    setUndo(removed);
    setNotice(
      fill(t.deleted, { entry: entryText(new Date(removed.startedAt), removed.durationSeconds) }),
    );
  }

  async function putBack() {
    if (sync === null || undo === null) return;
    const entry = undo;
    try {
      await sync.restore(entry);
    } catch {
      // Not put back. Undo stays, so the person can try again.
      setNotice(t.putBackFailed);
      return;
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
    const days = weekDays(state.entries, now, next);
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
  } else if (state.entries.length === 0) {
    body = <EmptyState title={t.emptyTitle} body={t.emptyBody} />;
  } else {
    body = byDay(state.entries, new Date()).map((group) => (
      <section key={group.key} aria-labelledby={`day-${group.key}`} className="log-day">
        <h2 id={`day-${group.key}`}>{group.heading}</h2>
        <p className="log-day__total">
          {dayTotalText(
            group.entries.length,
            group.entries.reduce((sum, e) => sum + e.durationSeconds, 0),
          )}
        </p>
        <ul className="log-list" role="list">
          {group.entries.map((entry) => {
            const start = new Date(entry.startedAt);
            return (
              <li key={entry.id} className="log-entry">
                <p className="log-entry__text">
                  <Link to={`/log/entries/${entry.id}`}>
                    <span className="log-entry__time">{timeOfDayText(start)}</span>{" "}
                    <span>{lengthText(entry.durationSeconds)}</span>
                  </Link>
                </p>
                <p className="log-entry__by">
                  {fill(en.caregivers.loggedBy, {
                    name: loggedByName(caregivers, entry.caregiverId),
                  })}
                </p>
                {entry.notSaved ? <p className="log-entry__warning">{t.notSaved}</p> : null}
                <Button
                  variant="secondary"
                  id={deleteButtonId(entry.id)}
                  onClick={() => void remove(entry)}
                >
                  {t.delete}{" "}
                  <span className="visually-hidden">{entryText(start, entry.durationSeconds)}</span>
                </Button>
              </li>
            );
          })}
        </ul>
      </section>
    ));
  }

  return (
    <Page title={t.title}>
      <SyncStatusLine state={state} />
      {caregiver && !caregiver.basicsDone ? (
        <Link to="/new-caregiver/basics" state={{ from: "/log" }} appearance="secondary" block>
          {en.caregivers.finishBasics}
        </Link>
      ) : null}
      <Link to="/start-tummy-time" appearance="primary" block large>
        {t.start}
      </Link>
      <Link to="/log/add" appearance="secondary" block>
        {t.add}
      </Link>
      <div className="log-notice">
        <p role="status">{notice}</p>
        {undo ? (
          <Button variant="secondary" ref={undoRef} onClick={() => void putBack()}>
            {t.undo}
          </Button>
        ) : null}
      </div>
      {state.ready && state.entries.length > 0 ? (
        <LogWeekChart
          entries={state.entries}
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
  entries,
  weeksBack,
  announcement,
  onShow,
}: {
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
