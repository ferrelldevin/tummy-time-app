import { Button } from "../../components/Button";
import { lengthText, sessionsText, weekRangeText } from "../../log/format";
import type { DayTotal } from "../../log/week";
import { fill } from "../../plan/format";
import { en, locale } from "../../strings/en";
import type { BabyRead } from "@tummy/shared";
import { babyWord } from "../../babies/BabyAvatar";

const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
const weekdayLong = new Intl.DateTimeFormat(locale, { weekday: "long" });

/** Going back and forth between weeks, on the Log screen. Home shows this week only. */
export interface WeekNav {
  /** 0 is the week ending today, 1 the week before it, and so on. */
  weeksBack: number;
  /** False when nothing is logged before the week shown. */
  canGoBack: boolean;
  onPrevious: () => void;
  onNext: () => void;
  /** Said once after a press, in a live region: the new week's days and total. */
  announcement: string;
}

/** The line under the heading: total time and sessions for the days shown. */
export function weekTotalText(days: DayTotal[], current: boolean): string {
  const time = lengthText(days.reduce((sum, d) => sum + d.seconds, 0));
  const sessions = sessionsText(days.reduce((sum, d) => sum + d.sessions, 0));
  return fill(current ? en.week.total : en.week.totalEarlier, { time, sessions });
}

/**
 * Minutes of tummy time for each of 7 days, as bars, with how many sessions under each bar, in
 * the total line and in the screen reader text. There is no goal line on purpose: how much is
 * right comes from the care team, and the style guide says to praise effort. Screen readers
 * get the same numbers as a list.
 *
 * With `nav` (the Log screen), Previous week and Next week step 7 days at a time. Neither is
 * ever native `disabled`, which would drop keyboard focus to the top of the page: at the end
 * of the log they are aria-disabled and a press does nothing.
 */
export function WeekChart({
  days,
  nav,
  baby,
}: {
  days: DayTotal[];
  nav?: WeekNav;
  /** With two or more babies: whose week this is, named in the heading (ADR 0026). */
  baby?: BabyRead | null;
}) {
  const current = (nav?.weeksBack ?? 0) === 0;
  const most = Math.max(60, ...days.map((d) => d.seconds));
  const first = days[0];
  const last = days.at(-1);
  return (
    <section className="week-chart soft-card" aria-labelledby="week-title">
      <div className="section-head">
        <h2 id="week-title">
          {baby
            ? fill(current ? en.week.titleFor : en.week.titleEarlierFor, { baby: babyWord(baby) })
            : current
              ? en.week.title
              : en.week.titleEarlier}
        </h2>
        <p className="section-head__meta">{weekTotalText(days, current)}</p>
      </div>
      {nav && first && last ? (
        <p className="week-chart__range">{weekRangeText(first.date, last.date, new Date())}</p>
      ) : null}
      <ol className="week-chart__bars" role="list">
        {days.map((d, i) => {
          const pct = Math.round((d.seconds / most) * 100);
          const today = current && i === days.length - 1;
          return (
            <li
              key={d.key}
              className={today ? "week-chart__day week-chart__day--today" : "week-chart__day"}
            >
              <span className="visually-hidden">
                {d.sessions > 0
                  ? fill(en.week.bar, {
                      day: weekdayLong.format(d.date),
                      time: lengthText(d.seconds),
                      sessions: sessionsText(d.sessions),
                    })
                  : fill(en.week.barNone, { day: weekdayLong.format(d.date) })}
              </span>
              <span className="week-chart__value" aria-hidden="true">
                {d.seconds <= 0
                  ? ""
                  : d.seconds < 60
                    ? en.week.underOne
                    : String(Math.round(d.seconds / 60))}
              </span>
              <span className="week-chart__track" aria-hidden="true">
                <span
                  className="week-chart__bar"
                  style={{ blockSize: `${String(Math.max(pct, d.seconds > 0 ? 6 : 0))}%` }}
                />
              </span>
              <span className="week-chart__label" aria-hidden="true">
                {weekday.format(d.date)}
              </span>
              <span className="week-chart__count" aria-hidden="true">
                {d.sessions > 0 ? fill(en.week.count, { n: String(d.sessions) }) : ""}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="week-chart__key" aria-hidden="true">
        {en.week.key}
      </p>
      {nav ? (
        <>
          <div className="week-chart__nav">
            <Button
              variant="secondary"
              aria-disabled={!nav.canGoBack}
              onClick={() => {
                if (nav.canGoBack) nav.onPrevious();
              }}
            >
              {en.week.previous}
            </Button>
            <Button
              variant="secondary"
              aria-disabled={current}
              onClick={() => {
                if (!current) nav.onNext();
              }}
            >
              {en.week.next}
            </Button>
          </div>
          <p role="status" className="visually-hidden">
            {nav.announcement}
          </p>
        </>
      ) : null}
    </section>
  );
}
