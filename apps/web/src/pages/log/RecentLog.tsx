import { Link } from "../../components/Link";
import { RowArrow } from "../../components/RowArrow";
import { loggedByName, useCaregivers } from "../../caregivers/caregivers";
import { dayTotalText, fill, lengthText, timeOfDayText } from "../../log/format";
import type { SyncState } from "../../log/engine";
import { en } from "../../strings/en";
import { byDay } from "./by-day";
import type { BabyRead } from "@tummy/shared";
import { timesFor } from "../../babies/rules";
import { SyncStatusLine } from "./SyncStatusLine";
import { DayTotalsByBaby } from "./DayTotalsByBaby";

const t = en.startTummyTime;

/** How many of the latest day's times the Timer screen shows; "See every day" has the rest. */
export const RECENT_MAX = 3;

/**
 * The log, inside the Timer (Devin's pick, Dec 30: "the log could be part of the timer"). Under
 * the timer: "Your log", the latest day with its sessions and minutes, its newest few times, and
 * "See every day", which opens the whole log (week chart, every day, delete and undo). With no
 * times yet it says so, and offers "Add a time" for a session that was not timed.
 */
export function RecentLog({ state, baby = null }: { state: SyncState; baby?: BabyRead | null }) {
  const caregivers = useCaregivers();
  if (!state.ready) return null;
  // With two or more babies, the picked baby's times only (the one the timer saves for), so the
  // day's total is that baby's and never a sum over babies (ADR 0026).
  const entries = baby ? timesFor(state.entries, state.babies, baby.id) : state.entries;
  const [latest] = byDay(entries, new Date());
  return (
    <section className="recent-log" aria-labelledby="recent-log-title">
      <div className="recent-log__head">
        <h2 id="recent-log-title">{t.yourLog}</h2>
        {/* Only "Saved on this phone" or "Can't reach the server": the timer's message already
            says when a time was saved. */}
        <SyncStatusLine state={state} showSaved={false} inline />
      </div>
      {latest ? (
        <>
          <div className="recent-log__day">
            <h3>{latest.heading}</h3>
            {baby === null && state.babies.length > 0 ? (
              // No baby showing but babies kept: a total per baby, never one sum.
              <DayTotalsByBaby entries={latest.entries} babies={state.babies} />
            ) : (
              <p className="log-day__total">
                {dayTotalText(
                  latest.entries.length,
                  latest.entries.reduce((sum, e) => sum + e.durationSeconds, 0),
                )}
              </p>
            )}
          </div>
          <ul className="log-list" role="list">
            {latest.entries.slice(0, RECENT_MAX).map((entry) => (
              <li key={entry.id} className="log-entry">
                <p className="log-entry__text">
                  <Link to={`/log/entries/${entry.id}`} className="row-link">
                    <span className="log-entry__time">
                      {timeOfDayText(new Date(entry.startedAt))}
                    </span>{" "}
                    <span>{lengthText(entry.durationSeconds)}</span>
                  </Link>
                </p>
                <p className="log-entry__by">
                  {fill(en.caregivers.loggedBy, {
                    name: loggedByName(caregivers, entry.caregiverId),
                  })}
                </p>
                <RowArrow />
                {entry.notSaved ? (
                  <p className="log-entry__warning">{en.log.notSavedShort}</p>
                ) : null}
              </li>
            ))}
          </ul>
          <Link to="/log">{t.seeEveryDay}</Link>
        </>
      ) : (
        <>
          <p>{t.logEmpty}</p>
          <Link to="/log/add">{en.log.add}</Link>
        </>
      )}
    </section>
  );
}
