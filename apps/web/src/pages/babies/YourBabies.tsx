import { useEffect, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router";
import type { BabyRead } from "@tummy/shared";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { ErrorState, LoadingState } from "../../components/StateViews";
import type { ApiFailure } from "../../api";
import { deleteBaby, reloadBabies, setBabyHidden } from "../../babies/api";
import { planStore } from "../../plan/store";
import { BabyAvatar, babyWord } from "../../babies/BabyAvatar";
import { showingBabies, suggestedLook } from "../../babies/rules";
import type { LogSync } from "../../log/engine";
import { fill } from "../../log/format";
import { useLogSync } from "../../log/useLogSync";
import { useSession } from "../../session";
import { en } from "../../strings/en";

const t = en.babies;

function problemFor(error: ApiFailure): string {
  if (error === "network") return t.needsConnection;
  if (error === "forbidden") return t.managerOnly;
  if (error === "not_found") return t.gone;
  if (error === "icon_taken") return t.takenNow;
  if (error === "too_many_babies") return t.tooMany;
  return en.account.errors.unexpected;
}

/**
 * Stop showing, Show again and Delete for one baby: the family's manager only (anyone but a
 * helper, as the server holds). Delete asks first and says it cannot be undone. Answers the words
 * to say when it worked, through `onDone`, with the list read again.
 */
function useBabyActions(sync: LogSync | null, onDone: (message: string) => void) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function run(work: () => Promise<{ ok: boolean; error?: ApiFailure }>, done: string) {
    if (sync === null || busy) return;
    setProblem(null);
    setBusy(true);
    const result = await work();
    setBusy(false);
    if (!result.ok) {
      setProblem(problemFor(result.error ?? "unexpected"));
      return;
    }
    const list = await reloadBabies(sync);
    onDone(list === null ? `${done} ${t.listLater}` : done);
  }
  return { busy, problem, run };
}

/** "Delete {baby} and all their times?": asks first, says it cannot be undone. */
/** Deletes the baby, and once the server has, its answers on this phone too. */
async function forgetAfter<T extends { ok: boolean }>(
  babyId: string,
  done: Promise<T>,
): Promise<T> {
  const result = await done;
  if (result.ok) planStore.forgetAnswers(babyId);
  return result;
}

function DeleteDialog({
  baby,
  busy,
  onClose,
  onConfirm,
}: {
  baby: BabyRead | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: (baby: BabyRead) => void;
}) {
  return (
    <Dialog
      open={baby !== null}
      onClose={onClose}
      title={baby ? fill(t.deleteTitle, { baby: babyWord(baby) }) : ""}
      closeLabel={t.deleteKeep}
      // From the bottom, like the "Who is this for?" sheet, so it never sits over the header.
      variant="sheet"
      confirm={{
        label: t.deleteConfirm,
        busy,
        onConfirm: () => {
          if (baby) onConfirm(baby);
        },
      }}
    >
      <p>{baby ? fill(t.deleteBody, { baby: babyWord(baby) }) : ""}</p>
    </Dialog>
  );
}

/**
 * At the foot of Change this baby, for the manager: Stop showing (keeps the times) and Delete.
 * Kept off the list itself, so the list stays one quiet row per baby.
 */
export function ManageBaby({ baby, sync }: { baby: BabyRead; sync: LogSync | null }) {
  const { role } = useSession();
  const navigate = useNavigate();
  const [toDelete, setToDelete] = useState<BabyRead | null>(null);
  const leave = (message: string) => {
    void navigate("/babies", { state: { message } });
  };
  const { busy, problem, run } = useBabyActions(sync, leave);
  if (role === null || role === "helper") {
    return role === "helper" ? <p className="hint">{t.managerOnly}</p> : null;
  }
  const word = babyWord(baby);
  return (
    <section className="stack baby-manage" aria-labelledby="baby-manage-title">
      <h2 id="baby-manage-title">{t.manageMore}</h2>
      {problem ? <Alert kind="error">{problem}</Alert> : null}
      <Button
        variant="secondary"
        block
        busy={busy && toDelete === null}
        onClick={() => void run(() => setBabyHidden(baby.id, true), fill(t.hidden, { baby: word }))}
      >
        {t.hide}
      </Button>
      <p className="hint">{t.hideHint}</p>
      <Button
        variant="secondary"
        block
        onClick={() => {
          setToDelete(baby);
        }}
      >
        {t.delete}
      </Button>
      <DeleteDialog
        baby={toDelete}
        busy={busy}
        onClose={() => {
          setToDelete(null);
        }}
        onConfirm={(b) => void run(() => forgetAfter(b.id, deleteBaby(b.id)), t.deleted)}
      />
    </section>
  );
}

/**
 * "Your babies": one row per baby in the order they were added, each opening Change this baby
 * (which holds Stop showing and Delete for the manager). Hidden babies are listed under "Not
 * showing", with Show again and Delete for the manager. Never a rank, a count of times or a
 * comparison between babies (ADR 0026).
 */
export function YourBabies() {
  const { sync, state, failed } = useLogSync();
  const { role } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [toDelete, setToDelete] = useState<BabyRead | null>(null);
  const manager = role !== null && role !== "helper";
  const { busy, problem, run } = useBabyActions(sync, (done) => {
    setToDelete(null);
    setMessage(done);
  });

  const arrived = (location.state as { message?: string } | null)?.message;
  useEffect(() => {
    if (!arrived) return;
    setMessage(arrived);
    void navigate(location.pathname, { replace: true, state: null });
  }, [arrived, navigate, location.pathname]);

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

  const showing = showingBabies(state.babies);
  const hidden = state.babies.filter((b) => b.hidden);

  return (
    <Page title={t.manageTitle}>
      <p>{t.manageIntro}</p>
      <p role="status" className="baby-notice">
        {message}
      </p>
      {problem ? <Alert kind="error">{problem}</Alert> : null}
      <ul className="baby-rows" role="list">
        {showing.map((baby) => (
          <li key={baby.id}>
            <RouterLink to={`/babies/${baby.id}/change`} className="sheet-row baby-row-link">
              <BabyAvatar baby={baby} size={44} />
              <span className="sheet-row__words">
                <span className="sheet-row__title">{babyWord(baby)}</span>
              </span>
              <span className="sheet-row__mark">{t.change}</span>
            </RouterLink>
          </li>
        ))}
      </ul>
      {!state.babiesKnown ? <Alert kind="info">{t.needsConnection}</Alert> : null}
      {state.babiesKnown && suggestedLook(state.babies) ? (
        <Link to="/babies/new" appearance="primary" block>
          {t.addBaby}
        </Link>
      ) : null}
      {hidden.length > 0 ? (
        <section aria-labelledby="hidden-babies">
          <h2 id="hidden-babies">{t.hiddenTitle}</h2>
          <ul className="baby-rows" role="list">
            {hidden.map((baby) => {
              const word = babyWord(baby);
              return (
                <li key={baby.id} className="baby-row">
                  <BabyAvatar baby={baby} size={44} />
                  <span className="baby-row__word">{word}</span>
                  {manager ? (
                    <div className="baby-row__actions">
                      <Button
                        variant="secondary"
                        busy={busy && toDelete === null}
                        onClick={() =>
                          void run(
                            () => setBabyHidden(baby.id, false),
                            fill(t.shown, { baby: word }),
                          )
                        }
                      >
                        {t.showAgain}
                        <span className="visually-hidden">{` ${word}`}</span>
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setToDelete(baby);
                        }}
                      >
                        {t.delete}
                        <span className="visually-hidden">{` ${word}`}</span>
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      <DeleteDialog
        baby={toDelete}
        busy={busy}
        onClose={() => {
          setToDelete(null);
        }}
        onConfirm={(b) => void run(() => forgetAfter(b.id, deleteBaby(b.id)), t.deleted)}
      />
    </Page>
  );
}
