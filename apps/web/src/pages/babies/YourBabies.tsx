import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import type { BabyRead } from "@tummy/shared";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { ErrorState, LoadingState } from "../../components/StateViews";
import type { ApiFailure } from "../../api";
import { deleteBaby, reloadBabies, setBabyHidden } from "../../babies/api";
import { BabyAvatar, babyWord } from "../../babies/BabyAvatar";
import { showingBabies, suggestedLook } from "../../babies/rules";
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
 * "Your babies": each baby in the order they were added, with Change; and for the family's
 * manager (anyone but a helper, as the server holds), Stop showing and Delete. Hidden babies are
 * listed under "Not showing", with Show again. Deleting asks first and says it cannot be undone.
 * Never a rank, a count of times or a comparison between babies (ADR 0026).
 */
export function YourBabies() {
  const { sync, state, failed } = useLogSync();
  const { role } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<BabyRead | null>(null);
  const manager = role !== null && role !== "helper";
  // While the session loads, no role yet: say nothing about who may hide or delete.
  const helper = role === "helper";

  const arrived = (location.state as { message?: string } | null)?.message;
  useEffect(() => {
    if (!arrived) return;
    setMessage(arrived);
    void navigate(location.pathname, { replace: true, state: null });
  }, [arrived, navigate, location.pathname]);

  if (failed)
    return (
      <ErrorState
        onRetry={() => {
          window.location.reload();
        }}
      />
    );
  if (!state.ready || sync === null) return <LoadingState />;

  const showing = showingBabies(state.babies);
  const hidden = state.babies.filter((b) => b.hidden);

  async function run(
    baby: BabyRead,
    work: () => Promise<{ ok: boolean; error?: ApiFailure }>,
    done: string,
  ) {
    if (sync === null || busyId !== null) return;
    setProblem(null);
    setMessage("");
    setBusyId(baby.id);
    const result = await work();
    if (result.ok) {
      const list = await reloadBabies(sync);
      setMessage(list === null ? `${done} ${t.listLater}` : done);
    } else {
      setProblem(problemFor(result.error ?? "unexpected"));
    }
    setBusyId(null);
  }

  const row = (baby: BabyRead, isHidden: boolean) => {
    const word = babyWord(baby);
    return (
      <li key={baby.id} className="baby-row">
        <BabyAvatar baby={baby} size={44} />
        <span className="baby-row__word">{word}</span>
        <div className="baby-row__actions">
          {isHidden ? null : (
            <Link to={`/babies/${baby.id}/change`} appearance="secondary">
              {t.change}
              <span className="visually-hidden">{` ${word}`}</span>
            </Link>
          )}
          {manager ? (
            isHidden ? (
              <Button
                variant="secondary"
                busy={busyId === baby.id}
                onClick={() =>
                  void run(baby, () => setBabyHidden(baby.id, false), fill(t.shown, { baby: word }))
                }
              >
                {t.showAgain}
                <span className="visually-hidden">{` ${word}`}</span>
              </Button>
            ) : (
              <Button
                variant="secondary"
                busy={busyId === baby.id}
                onClick={() =>
                  void run(baby, () => setBabyHidden(baby.id, true), fill(t.hidden, { baby: word }))
                }
              >
                {t.hide}
                <span className="visually-hidden">{` ${word}`}</span>
              </Button>
            )
          ) : null}
          {manager ? (
            <Button
              variant="secondary"
              onClick={() => {
                setToDelete(baby);
              }}
            >
              {t.delete}
              <span className="visually-hidden">{` ${word}`}</span>
            </Button>
          ) : null}
        </div>
      </li>
    );
  };

  return (
    <Page title={t.manageTitle}>
      <p>{t.manageIntro}</p>
      <p role="status" className="baby-notice">
        {message}
      </p>
      {problem ? <Alert kind="error">{problem}</Alert> : null}
      <ul className="baby-rows" role="list">
        {showing.map((b) => row(b, false))}
      </ul>
      {manager && showing.length > 0 ? <p className="hint">{t.hideHint}</p> : null}
      {helper && showing.length > 0 ? <p className="hint">{t.managerOnly}</p> : null}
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
            {hidden.map((b) => row(b, true))}
          </ul>
        </section>
      ) : null}
      <Dialog
        open={toDelete !== null}
        onClose={() => {
          setToDelete(null);
        }}
        title={toDelete ? fill(t.deleteTitle, { baby: babyWord(toDelete) }) : ""}
        closeLabel={t.deleteKeep}
      >
        <p>{toDelete ? fill(t.deleteBody, { baby: babyWord(toDelete) }) : ""}</p>
        <Button
          busy={toDelete !== null && busyId === toDelete.id}
          onClick={() => {
            const baby = toDelete;
            if (!baby) return;
            void run(baby, () => deleteBaby(baby.id), t.deleted).then(() => {
              setToDelete(null);
            });
          }}
        >
          {t.deleteConfirm}
        </Button>
      </Dialog>
    </Page>
  );
}
