import { lengthText, sessionsText } from "../../log/format";
import { useLogSync } from "../../log/useLogSync";
import { lastSevenDays } from "../../log/week";
import { Link } from "../../components/Link";
import { fill } from "../../plan/format";
import { en } from "../../strings/en";
import { WeekChart } from "./WeekChart";

/** Home, signed in: today's sessions and minutes, and the week. Loaded with the log code. */
export function TodayCard() {
  const { state, failed } = useLogSync();
  // The log could not open on this phone: say so, never "Loading" for ever.
  if (failed) return <p className="today-line">{en.home.todayFailed}</p>;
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
      <WeekChart days={days} />
      <Link to="/log">{en.home.weekLink}</Link>
    </div>
  );
}
