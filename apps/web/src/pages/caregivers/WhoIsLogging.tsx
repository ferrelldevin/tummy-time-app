import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import type { CaregiverListItem } from "@tummy/shared";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { handOverDeleted, takeSaved } from "../../log/deleted-handoff";
import { returnToLog } from "../../log/return-to-log";
import { Link } from "../../components/Link";
import { RowArrow } from "../../components/RowArrow";
import { Page } from "../../components/Page";
import { ErrorState, LoadingState } from "../../components/StateViews";
import {
  loggedByName,
  nameWithRelationship,
  useCaregivers,
  type CaregiverList,
} from "../../caregivers/caregivers";
import { dayHeading, fill, lengthText, sessionsText, timeOfDayText } from "../../log/format";
import type { LocalEntry } from "../../log/store";
import { useLogSync } from "../../log/useLogSync";
import { useSession } from "../../session";
import { en } from "../../strings/en";
import type { BabyRead } from "@tummy/shared";
import { BabyAvatar, babyWord } from "../../babies/BabyAvatar";
import { babyFor } from "../../babies/rules";

const t = en.caregivers;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** "Today, 9:15 AM". */
export function whenText(startedAt: string, now: Date): string {
  const start = new Date(startedAt);
  return `${dayHeading(start, now)}, ${timeOfDayText(start)}`;
}

/** Newest first, as the log keeps them. */
function entriesBy(entries: LocalEntry[], caregiverId: string): LocalEntry[] {
  return entries.filter((e) => e.caregiverId === caregiverId);
}

/** Owner, or a family with no owner (whoever uses the code runs it). Never a helper. */
function canSeeEveryone(role: ReturnType<typeof useSession>["role"]): boolean {
  return role === "owner" || role === "family";
}

/** The states every screen here shares: who may look, and the list still loading or failed. */
function Gatekeeper({
  title,
  list,
  children,
}: {
  title: string;
  list: CaregiverList;
  children: (list: Extract<CaregiverList, { state: "ready" }>) => ReactNode;
}) {
  const { role, confirmed } = useSession();
  if (!confirmed || role === null) {
    return (
      <Page title={title}>
        <Alert kind="info">{t.whoLogging.needsConnection}</Alert>
      </Page>
    );
  }
  if (!canSeeEveryone(role)) {
    return (
      <Page title={title}>
        <Alert kind="info">{t.whoLogging.onlyManager}</Alert>
        <Link to="/account" appearance="primary" block large>
          {en.account.share.backToAccount}
        </Link>
      </Page>
    );
  }
  if (list.state === "loading") return <LoadingState />;
  if (list.state === "failed") {
    return list.offline ? (
      <Page title={title}>
        <Alert kind="info">{t.whoLogging.needsConnection}</Alert>
      </Page>
    ) : (
      <ErrorState
        onRetry={() => {
          window.location.reload();
        }}
      />
    );
  }
  return <>{children(list)}</>;
}

/**
 * "Who is logging" (ADR 0015): for the person who manages the family. Each caregiver with who
 * they are to the baby, whether they had the basics, how many times they logged in the last 7
 * days and when they last did. Facts about each person only: nothing here ranks people, compares
 * them, or says whose tummy time works better. Research use of who-logged-what waits on the IRB.
 *
 * The counts come from this phone's copy of the log, which holds the whole family's log.
 */
export function WhoIsLogging() {
  const list = useCaregivers();
  const { state } = useLogSync();
  const now = new Date();
  return (
    <Gatekeeper title={t.whoLogging.title} list={list}>
      {(ready) => (
        <Page title={t.whoLogging.title}>
          <p>{t.whoLogging.intro}</p>
          {ready.caregivers.length === 0 ? (
            <p>{t.whoLogging.empty}</p>
          ) : (
            <ul className="caregiver-list" role="list">
              {ready.caregivers.map((c) => (
                <li key={c.id}>
                  <CaregiverCard
                    caregiver={c}
                    entries={state.ready ? entriesBy(state.entries, c.id) : null}
                    now={now}
                  />
                </li>
              ))}
            </ul>
          )}
        </Page>
      )}
    </Gatekeeper>
  );
}

function CaregiverCard({
  caregiver,
  entries,
  now,
}: {
  caregiver: CaregiverListItem;
  entries: LocalEntry[] | null;
  now: Date;
}) {
  const week = entries?.filter((e) => now.getTime() - Date.parse(e.startedAt) < WEEK_MS) ?? [];
  const last = entries?.[0];
  return (
    <div className="card caregiver-card">
      <h2 className="caregiver-card__name">
        <Link to={`/account/who-is-logging/${caregiver.id}`} className="row-link">
          {nameWithRelationship(caregiver)}
        </Link>
        <RowArrow />
      </h2>
      <ul className="caregiver-card__facts" role="list">
        {caregiver.isOwner ? <li>{t.whoLogging.manager}</li> : null}
        {/* Null when the server keeps it from this phone (only the owner's view has it). */}
        {caregiver.basicsDone === null ? null : (
          <li>{caregiver.basicsDone ? t.whoLogging.basicsDone : t.whoLogging.basicsNotDone}</li>
        )}
        {entries === null ? null : (
          <>
            <li>{fill(t.whoLogging.thisWeek, { sessions: sessionsText(week.length) })}</li>
            <li>
              {last
                ? fill(t.whoLogging.last, { time: whenText(last.startedAt, now) })
                : t.whoLogging.never}
            </li>
          </>
        )}
      </ul>
    </div>
  );
}

/** One caregiver's tummy times, newest first, each opening the entry. */
export function TimesByPerson() {
  const { id } = useParams();
  const list = useCaregivers();
  const { state } = useLogSync();
  const now = new Date();
  return (
    <Gatekeeper title={t.whoLogging.title} list={list}>
      {(ready) => {
        const caregiver = id === undefined ? undefined : ready.byId.get(id);
        if (!caregiver) {
          return (
            <Page title={t.whoLogging.title}>
              <Alert kind="info">{t.byPerson.notFound}</Alert>
              <Link to="/account/who-is-logging" appearance="primary" block>
                {t.byPerson.back}
              </Link>
            </Page>
          );
        }
        const mine = state.ready ? entriesBy(state.entries, caregiver.id) : null;
        return (
          <Page title={fill(t.byPerson.title, { name: caregiver.name })}>
            <p>{nameWithRelationship(caregiver)}</p>
            {mine === null ? <LoadingState /> : null}
            {mine?.length === 0 ? <p>{fill(t.byPerson.empty, { name: caregiver.name })}</p> : null}
            {mine && mine.length > 0 ? (
              <ul className="log-list" role="list">
                {mine.map((e) => (
                  <li key={e.id} className="log-entry">
                    <p className="log-entry__text">
                      <Link to={`/log/entries/${e.id}`} className="row-link">
                        {whenText(e.startedAt, now)}, {lengthText(e.durationSeconds)}
                      </Link>
                    </p>
                    <RowArrow />
                  </li>
                ))}
              </ul>
            ) : null}
            <Link to="/account/who-is-logging" appearance="secondary" block>
              {t.byPerson.back}
            </Link>
          </Page>
        );
      }}
    </Gatekeeper>
  );
}

/**
 * One tummy time: when it started, how long, and who logged it. Anyone in the family can open
 * it from the log; the owner also from "Who is logging". "Change this time" opens the same
 * fields as Add a time; after a save this screen comes back and says so in its status line.
 */
function EntryBabyName({
  entry,
  babies,
}: {
  entry: { babyId?: string | null };
  babies: BabyRead[];
}) {
  const baby = babyFor(entry, babies);
  if (!baby) return <>{en.babies.noBaby}</>;
  return (
    <span className="entry-detail__baby">
      <BabyAvatar baby={baby} size={24} />
      {babyWord(baby)}
    </span>
  );
}

export function EntryDetail() {
  const { id } = useParams();
  const list = useCaregivers();
  const { sync, state, failed } = useLogSync();
  const location = useLocation();
  const navigate = useNavigate();
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  // The time being deleted, kept on screen until the log appears: between the delete and the
  // move, the entry has already left the log, and "not found" flashed with focus dropped.
  const [leaving, setLeaving] = useState<LocalEntry | null>(null);
  const entry = state.ready
    ? (state.entries.find((e) => e.id === id) ?? (leaving?.id === id ? leaving : undefined))
    : undefined;

  // Delete lives here, not under every row of the log (Dec 31 sheet review: a button under each
  // time made the list long). The log then says it was deleted and offers Undo, with focus on it.
  // The log comes back as it was left (its "Show times for" choice, log/return-to-log.ts). When
  // the log is one Back away, this screen goes back, so Back afterwards does not open a time that
  // is gone; otherwise (after Change, or opened another way) the log replaces this screen. The
  // deleted time goes to the log in memory only (log/deleted-handoff.ts), never in the history.
  const back = returnToLog(location.state);
  const backFrom = back?.from;
  async function remove(target: LocalEntry) {
    if (sync === null || deleting) return;
    setDeleting(true);
    setDeleteFailed(false);
    try {
      const removed = await sync.remove(target.id);
      // Already gone (deleted on another phone): the screen shows "not found" by itself.
      if (removed === undefined) {
        setDeleting(false);
        return;
      }
      handOverDeleted(removed);
      // Stays "deleting" (no second tap, no Change) until the log replaces this screen.
      setLeaving(target);
      if (back?.direct) void navigate(-1);
      else void navigate(back?.from ?? "/log", { replace: true });
    } catch {
      // This phone could not write the change (storage full or blocked). Nothing was deleted.
      setDeleteFailed(true);
      setDeleting(false);
    }
  }
  const found = entry !== undefined;

  // Back from "Change a time" after saving: say so in the live region, and forget it so a reload
  // does not repeat it. The same pattern as the log after Add a time: the live region is on the
  // screen in every state (loading too), and the words go in only once the entry is showing, so
  // a screen reader hears them change rather than finding them already there. If the entry is
  // gone by then (deleted on another phone), there is no "saved" to say.
  // Back from Change by one step (log/deleted-handoff.ts) or, opened another way, by its state.
  const [savedHere, setSavedHere] = useState(false);
  useEffect(() => {
    if (id !== undefined && takeSaved(id)) setSavedHere(true);
  }, [id]);
  useEffect(() => {
    if (savedHere && (state.ready || failed)) {
      if (state.entries.some((e) => e.id === id)) setNotice(t.entry.saved);
      setSavedHere(false);
    }
  }, [savedHere, state.ready, state.entries, failed, id]);
  const arrivedSaved = (location.state as { saved?: boolean } | null)?.saved === true;
  const settled = state.ready || failed;
  useEffect(() => {
    if (!arrivedSaved || !settled) return;
    if (found) setNotice(t.entry.saved);
    // Keep where to go back to; this entry is no longer one Back from the log.
    void navigate(location.pathname, {
      replace: true,
      state: backFrom ? { from: backFrom } : null,
    });
  }, [arrivedSaved, settled, found, navigate, location.pathname, backFrom]);

  // "Saved" is true only while the entry is still here. If the server then refuses the change
  // because another phone deleted the entry (ADR 0016), the entry leaves this phone and the line
  // must not keep saying it was saved next to "not found".
  const status = <p role="status">{found ? notice : ""}</p>;
  if (failed) {
    return (
      <Page title={t.entry.title}>
        {status}
        <ErrorState
          onRetry={() => {
            window.location.reload();
          }}
        />
      </Page>
    );
  }
  if (!state.ready) {
    return (
      <Page title={t.entry.title}>
        {status}
        <LoadingState />
      </Page>
    );
  }
  if (!entry) {
    return (
      <Page title={t.entry.title}>
        {status}
        <Alert kind="info">{t.entry.notFound}</Alert>
        <Link to="/log" appearance="primary" block>
          {t.entry.back}
        </Link>
      </Page>
    );
  }
  return (
    <Page title={t.entry.title}>
      {status}
      <dl className="entry-detail">
        <dt>{t.entry.started}</dt>
        <dd>{whenText(entry.startedAt, new Date())}</dd>
        <dt>{t.entry.length}</dt>
        <dd>{lengthText(entry.durationSeconds)}</dd>
        <dt>{t.entry.by}</dt>
        <dd>
          {list.state === "loading" ? en.states.loading : loggedByName(list, entry.caregiverId)}
        </dd>
        {/* Whose time it was (ADR 0026), once the family has a baby. */}
        {state.babies.length > 0 ? (
          <>
            <dt>{en.babies.forLegend}</dt>
            <dd>
              <EntryBabyName entry={entry} babies={state.babies} />
            </dd>
          </>
        ) : null}
      </dl>
      {entry.notSaved ? <p className="log-entry__warning">{en.log.notSaved}</p> : null}
      {/* While the time is being deleted, it can no longer be changed. */}
      {deleting || leaving ? null : (
        <Link
          to={`/log/entries/${entry.id}/edit`}
          state={{ ...(back ? { from: back.from } : {}), fromEntry: true }}
          appearance="primary"
          block
        >
          {t.entry.change}
        </Link>
      )}
      <Link to={back?.from ?? "/log"} appearance="secondary" block>
        {t.entry.back}
      </Link>
      {deleteFailed ? <Alert kind="error">{t.entry.deleteFailed}</Alert> : null}
      <Button variant="danger" block busy={deleting} onClick={() => void remove(entry)}>
        {t.entry.delete}
      </Button>
    </Page>
  );
}
