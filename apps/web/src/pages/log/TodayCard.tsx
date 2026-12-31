import { lengthText, sessionsText } from "../../log/format";
import { useLogSync } from "../../log/useLogSync";
import { lastSevenDays } from "../../log/week";
import { Link } from "../../components/Link";
import { fill } from "../../plan/format";
import { en } from "../../strings/en";
import { WeekChart } from "./WeekChart";
import { BabyAvatar, babyWord } from "../../babies/BabyAvatar";
import { timesFor } from "../../babies/rules";
import { useBabies } from "../../babies/useBabies";

/** Home, signed in: today's sessions and minutes, and the week. Loaded with the log code. */
export function TodayCard() {
  const { state } = useLogSync();
  const babies = useBabies();
  // While the log opens: a line, never a heading with nothing under it.
  if (!state.ready) return <p className="today-line">{en.states.loading}</p>;
  // Two or more babies: one line per baby, in the order they were added, and the week chart for
  // the picked baby. Never one sum over babies (ADR 0026).
  // With no baby showing but babies kept (all hidden), one line per kept baby and no chart.
  const allHidden = babies.picked === null && state.babies.length > 0;
  if ((babies.many && babies.picked) || allHidden) {
    const now = new Date();
    const pickedTimes = babies.picked
      ? timesFor(state.entries, state.babies, babies.picked.id)
      : [];
    // The same rule as one baby: no chart until the picked baby has a time of its own. An empty
    // week for the picked baby only repeated the "none yet" line (Dec 31 sheet review).
    const pickedDays =
      babies.picked && pickedTimes.length > 0 ? lastSevenDays(pickedTimes, now) : null;
    const lineBabies = babies.picked ? babies.showing : state.babies;
    return (
      <div className="stack">
        <ul className="today-lines" role="list">
          {lineBabies.map((baby) => {
            const today = lastSevenDays(timesFor(state.entries, state.babies, baby.id), now).at(-1);
            const word = babyWord(baby);
            return (
              <li key={baby.id} className="today-line today-line--baby">
                <BabyAvatar baby={baby} size={28} />
                <span>
                  {today && today.sessions > 0
                    ? fill(en.babies.todayFor, {
                        baby: word,
                        sessions: sessionsText(today.sessions),
                        time: lengthText(today.seconds),
                      })
                    : fill(en.babies.todayNoneFor, { baby: word })}
                </span>
              </li>
            );
          })}
        </ul>
        {pickedDays ? (
          <>
            <WeekChart days={pickedDays} baby={babies.picked} />
            <Link to="/log">{en.home.weekLink}</Link>
          </>
        ) : null}
      </div>
    );
  }
  // One baby showing: that baby's times only, so a hidden baby's minutes never join the total.
  const times = babies.picked
    ? timesFor(state.entries, state.babies, babies.picked.id)
    : state.entries;
  const days = lastSevenDays(times, new Date());
  const today = days.at(-1);
  return (
    <div className="stack">
      <p className="today-line" role="status">
        {today && today.sessions > 0
          ? fill(en.home.todayMinutes, {
              sessions: sessionsText(today.sessions),
              time: lengthText(today.seconds),
            })
          : en.home.todayNone}
      </p>
      {/* No chart until the first time: seven empty bars filled half the screen and pushed
          When to call and the lessons down (Dec 31 review). */}
      {times.length > 0 ? (
        <>
          <WeekChart days={days} />
          <Link to="/log">{en.home.weekLink}</Link>
        </>
      ) : null}
    </div>
  );
}
