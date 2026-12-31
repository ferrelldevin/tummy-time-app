import { useLocation, useNavigate, useParams } from "react-router";
import { Alert } from "../../components/Alert";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { ErrorState, LoadingState } from "../../components/StateViews";
import { inputFor } from "../../log/add-time-rules";
import { fill, lengthText } from "../../log/format";
import { returnToLog } from "../../log/return-to-log";
import { handOverSaved } from "../../log/deleted-handoff";
import { useLogSync } from "../../log/useLogSync";
import { en } from "../../strings/en";
import { TimeForm } from "./TimeForm";
import { showingBabies } from "../../babies/rules";

const t = en.editTime;

/**
 * "Change a time": fixes the day, start time or length of a logged tummy time, with the same
 * fields and checks as "Add a time". It saves as a change to the same entry, through the outbox
 * like every change, so it works with no connection. Who logged it stays the same.
 *
 * Who may change an entry is who may delete one: anyone in the family who has said who they
 * are (the route sits behind the same gate as the log's Delete buttons).
 */
export function EditTime() {
  const { id } = useParams();
  const navigate = useNavigate();
  const routerState: unknown = useLocation().state;
  const back = returnToLog(routerState);
  // Opened with Change on the time's own screen: Save and Cancel go back one step to that same
  // screen, so the history never holds a second copy of it (a copy that, after a Delete, Back
  // would open as "not found").
  // Only when there is a step to go back to (React Router numbers history entries from 0).
  const fromEntry =
    typeof routerState === "object" &&
    routerState !== null &&
    (routerState as { fromEntry?: unknown }).fromEntry === true &&
    ((window.history.state as { idx?: unknown } | null)?.idx ?? 0) !== 0;
  const { sync, state, failed } = useLogSync();
  if (failed) {
    return (
      <ErrorState
        onRetry={() => {
          window.location.reload();
        }}
      />
    );
  }
  if (!state.ready || sync === null) return <LoadingState />;
  const entry = state.entries.find((e) => e.id === id);
  if (!entry) {
    return (
      <Page title={t.title}>
        <Alert kind="info">{en.caregivers.entry.notFound}</Alert>
        <Link to="/log" appearance="primary" block>
          {en.caregivers.entry.back}
        </Link>
      </Page>
    );
  }
  const unchanged = inputFor(entry);
  // The baby can be changed (saving to the wrong baby is the likeliest slip): offered with two
  // or more babies showing, or when the time's own baby is hidden (so it can be moved off it).
  const showing = showingBabies(state.babies);
  const own = entry.babyId ? state.babies.find((b) => b.id === entry.babyId) : undefined;
  const choices = own?.hidden ? [...showing, own] : showing;
  const askBaby = showing.length > 1 || (own?.hidden ?? false);
  // A timed entry may not be whole minutes (or may be over the form's 120): say how to keep it.
  const exact = entry.durationSeconds !== Number(unchanged.input.minutes) * 60;
  return (
    <Page title={t.title}>
      <TimeForm
        key={entry.id}
        intro={<p>{t.intro}</p>}
        unchanged={unchanged}
        {...(askBaby
          ? { baby: { babies: choices, initial: entry.babyId ?? null, allowNone: !entry.babyId } }
          : {})}
        {...(exact
          ? {
              minutesHint: `${en.addTime.minutesHint} ${fill(t.keepLength, {
                length: lengthText(entry.durationSeconds),
              })}`,
            }
          : {})}
        onSave={async (body) => {
          // The form adds babyId only when the person changed it: a missing one leaves it.
          const saved = await sync.update(entry.id, body);
          if (saved === undefined) return en.caregivers.entry.notFound;
          // Saved: back to the time's own screen, which says so.
          if (fromEntry) {
            handOverSaved(entry.id);
            void navigate(-1);
          } else {
            void navigate(`/log/entries/${entry.id}`, {
              replace: true,
              state: { saved: true, ...(back ? { from: back.from } : {}) },
            });
          }
          return undefined;
        }}
      />
      <Link
        to={`/log/entries/${entry.id}`}
        state={back ? { from: back.from } : undefined}
        appearance="secondary"
        block
        onClick={(event) => {
          // A plain click only: Ctrl, Cmd or Shift still opens the time in a new tab or window.
          if (!fromEntry || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return;
          }
          event.preventDefault();
          void navigate(-1);
        }}
      >
        {t.cancel}
      </Link>
    </Page>
  );
}
