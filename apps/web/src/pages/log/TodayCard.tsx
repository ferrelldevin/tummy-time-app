import { lengthText, sessionsText } from "../../log/format";
import { useLogSync } from "../../log/useLogSync";
import { lastSevenDays } from "../../log/week";
import { Link } from "../../components/Link";
import { fill } from "../../plan/format";
import { en } from "../../strings/en";
import { WeekChart } from "./WeekChart";

/** Home, signed in: today's sessions and minutes, and the week. Loaded with the log code. */
export function TodayCard() {
  const { state } = useLogSync();
  // While the log opens: a line, never a heading with nothing under it.
  if (!state.ready) return <p className="today-line">{en.states.loading}</p>;
  const days = lastSevenDays(state.entries, new Date());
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
      {state.entries.length > 0 ? (
        <>
          <WeekChart days={days} />
          <Link to="/log">{en.home.weekLink}</Link>
        </>
      ) : null}
    </div>
  );
}
