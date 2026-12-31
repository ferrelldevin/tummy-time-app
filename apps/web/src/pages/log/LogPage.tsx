import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Button } from "../../components/Button";
import { Link } from "../../components/Link";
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
import type { BabyRead } from "@tummy/shared";
import { BabyAvatar, babyWord } from "../../babies/BabyAvatar";
import { BabyPicker } from "../../babies/BabyPicker";
import { babyFor, timesFor } from "../../babies/rules";
import { useBabies } from "../../babies/useBabies";

const t = en.log;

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
  // Which times to show (ADR 0026): one baby, or Everyone (null). Starts on the picked baby, and
  // only matters with two or more babies showing. Never one sum over all babies.
  const babies = useBabies();
  const [filter, setFilter] = useState<string | undefined>(undefined);
  // With one baby showing, that baby's times (a hidden baby's times never join its totals).
  const shownBaby: BabyRead | null =
    babies.many && filter === "everyone"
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
    void navigate(location.pathname, { replace: true, state: null });
  }, [arrivedSaved, navigate, location.pathname]);

  useEffect(() => {
    if (undo) undoRef.current?.focus();
  }, [undo]);

  useEffect(() => {
    if (focusId === null || !entries.some((e) => e.id === focusId)) return;
    document.getElementById(deleteButtonId(focusId))?.focus();
    setFocusId(null);
  }, [focusId, entries]);

  async function remove(entry: LocalEntry) {
    if (sync === null) return;
    const removed = await sync.remove(entry.id);
    if (removed === undefined) return;
    setUndo(removed);
    setNotice(
      fill(t.deleted, { entry: entryText(new Date(removed.startedAt), removed.durationSeconds) }),
    );
  }

  async function putBack() {
    if (sync === null || undo === null) return;
    const entry = undo;
    await sync.restore(entry);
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
          <DayTotalsByBaby entries={group.entries} babies={state.babies} showing={babies.showing} />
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
                <p className="log-entry__text">
                  <Link to={`/log/entries/${entry.id}`}>
                    <span className="log-entry__time">{timeOfDayText(start)}</span>{" "}
                    <span>{lengthText(entry.durationSeconds)}</span>
                  </Link>
                </p>
                {everyone ? <EntryBaby entry={entry} babies={state.babies} /> : null}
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
      </div>
      <div className="log-notice">
        <p role="status">{notice}</p>
        {undo ? (
          <Button variant="secondary" ref={undoRef} onClick={() => void putBack()}>
            {t.undo}
          </Button>
        ) : null}
      </div>
      {babies.many && babies.picked ? (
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

/**
 * Under each day in the Everyone view: one total per baby, in the order the babies were added,
 * and one for times with no baby. Never one sum over all babies.
 */
function DayTotalsByBaby({
  entries,
  babies,
  showing,
}: {
  entries: LocalEntry[];
  babies: BabyRead[];
  showing: BabyRead[];
}) {
  const groups: { key: string; label: string; list: LocalEntry[] }[] = [];
  const order = [...showing, ...babies.filter((b) => b.hidden)];
  for (const baby of order) {
    const list = entries.filter((e) => babyFor(e, babies)?.id === baby.id);
    if (list.length > 0) groups.push({ key: baby.id, label: babyWord(baby), list });
  }
  const none = entries.filter((e) => babyFor(e, babies) === null);
  if (none.length > 0) groups.push({ key: "none", label: en.babies.noBaby, list: none });
  return (
    <ul className="log-day__totals" role="list">
      {groups.map((g) => (
        <li key={g.key} className="log-day__total">
          {`${g.label}: ${dayTotalText(
            g.list.length,
            g.list.reduce((sum, e) => sum + e.durationSeconds, 0),
          )}`}
        </li>
      ))}
    </ul>
  );
}

/** Whose time it is, in the Everyone view; a time with no baby links to Change a time. */
function EntryBaby({ entry, babies }: { entry: LocalEntry; babies: BabyRead[] }) {
  const baby = babyFor(entry, babies);
  if (!baby) {
    return (
      <p className="log-entry__baby">
        <Link to={`/log/entries/${entry.id}/edit`}>{en.babies.noBabyTap}</Link>
      </p>
    );
  }
  return (
    <p className="log-entry__baby">
      <BabyAvatar baby={baby} size={24} />
      <span>{babyWord(baby)}</span>
    </p>
  );
}
