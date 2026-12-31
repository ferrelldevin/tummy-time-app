import { useId, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { BABY_COLORS, BABY_ICONS, isBabyColor, isBabyIcon, type BabyRead } from "@tummy/shared";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { ErrorState, LoadingState } from "../../components/StateViews";
import type { ApiFailure } from "../../api";
import { addBaby, changeBaby, giveTimesTo, reloadBabies, type Look } from "../../babies/api";
import { BabyAvatar, babyWord } from "../../babies/BabyAvatar";
import { freeIcons, showingBabies, suggestedLook, timesWithNoBaby } from "../../babies/rules";
import { fill } from "../../log/format";
import type { LogSync } from "../../log/engine";
import { useLogSync } from "../../log/useLogSync";
import { planStore } from "../../plan/store";
import { startForState } from "../../plan/start-for";
import { en } from "../../strings/en";
import { ManageBaby } from "./YourBabies";
import { useSubmitOnce } from "../../useSubmitOnce";

const t = en.babies;

/** The words for a failed add or change. */
function problemFor(error: ApiFailure): string {
  if (error === "network") return t.needsConnection;
  if (error === "icon_taken") return t.takenNow;
  if (error === "too_many_babies") return t.tooMany;
  if (error === "precondition_failed" || error === "not_found") return t.gone;
  return en.account.errors.unexpected;
}

/**
 * The icon and color fields: twelve icons, each with its word, and six colors, each with its
 * word. An icon another showing baby has is not offered (it says why), so no two babies look the
 * same and color is never the only clue (the baby profiles plan, part 1).
 */
function LookFields({
  look,
  onChange,
  taken,
}: {
  look: Look;
  onChange: (look: Look) => void;
  taken: ReadonlySet<string>;
}) {
  const iconName = useId();
  const colorName = useId();
  return (
    <>
      <fieldset className="look-field">
        <legend>{t.iconLegend}</legend>
        <div className="look-icons">
          {BABY_ICONS.map((icon) => {
            const isTaken = taken.has(icon);
            const on = look.icon === icon;
            return (
              <label
                key={icon}
                className={`look-icon${on ? " look-icon--on" : ""}${isTaken ? " look-icon--taken" : ""}`}
              >
                <input
                  className="look-icon__input"
                  type="radio"
                  name={iconName}
                  checked={on}
                  disabled={isTaken}
                  onChange={() => {
                    onChange({ ...look, icon });
                  }}
                />
                <BabyAvatar baby={{ icon, color: look.color }} size={44} />
                <span className="look-icon__word">{t.iconWords[icon]}</span>
                {isTaken ? <span className="visually-hidden">{`. ${t.iconTaken}`}</span> : null}
              </label>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="look-field">
        <legend>{t.colorLegend}</legend>
        <div className="look-colors">
          {BABY_COLORS.map((color) => {
            const on = look.color === color;
            return (
              <label key={color} className={`look-color${on ? " look-color--on" : ""}`}>
                <input
                  className="look-color__input"
                  type="radio"
                  name={colorName}
                  checked={on}
                  onChange={() => {
                    onChange({ ...look, color });
                  }}
                />
                <span className={`look-color__swatch baby-avatar--${color}`} aria-hidden="true" />
                <span className="look-color__word">{t.colorWords[color]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}

/**
 * "Whose are the earlier times?", asked once, right after a second baby is added (the baby
 * profiles plan, part 6). Nothing is stored about the answer: "Not sure" leaves the times with no
 * baby, and each one says "No baby picked. Tap to choose." in the log.
 */
function EarlierTimes({
  sync,
  first,
  count,
  onDone,
}: {
  sync: LogSync;
  first: BabyRead;
  count: number;
  onDone: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const word = babyWord(first);
  return (
    <section className="earlier-times stack" aria-labelledby="earlier-title">
      <h2 id="earlier-title">{t.earlierTitle}</h2>
      <p>{count === 1 ? t.earlierBodyOne : fill(t.earlierBody, { n: String(count) })}</p>
      <Button
        block
        busy={busy}
        onClick={() => {
          if (busy) return;
          setBusy(true);
          const ids = timesWithNoBaby(sync.getState().entries, sync.getState().babies).map(
            (e) => e.id,
          );
          void giveTimesTo(sync, ids, first.id).then(
            (n) => {
              onDone(
                fill(n === 1 ? t.earlierDoneOne : t.earlierDone, { n: String(n), baby: word }),
              );
            },
            () => {
              // The phone's copy could not be written: nothing was lost, the times keep no baby.
              onDone(t.earlierLeft);
            },
          );
        }}
      >
        <BabyAvatar baby={first} size={28} />
        {fill(t.earlierGive, { baby: word })}
      </Button>
      <Button
        variant="secondary"
        block
        onClick={() => {
          onDone(t.earlierLeft);
        }}
      >
        {t.earlierLeave}
      </Button>
      <p className="hint">{t.earlierLeaveHint}</p>
    </section>
  );
}

/** "Add a baby": an icon and a color, never a name (ADR 0026). Needs a connection. */
export function AddBaby() {
  const navigate = useNavigate();
  // From Home's "Whose are your Getting started answers?": the new baby takes this phone's answers.
  const answersForNew =
    (useLocation().state as { answersForNew?: unknown } | null)?.answersForNew === true;
  const { sync, state, failed } = useLogSync();
  const [look, setLook] = useState<Look | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [earlier, setEarlier] = useState<{
    first: BabyRead;
    count: number;
    added: BabyRead;
  } | null>(null);
  const problemRef = useRef<HTMLDivElement>(null);
  const submitOnce = useSubmitOnce();

  if (failed)
    return (
      <ErrorState
        onRetry={() => {
          window.location.reload();
        }}
      />
    );
  if (!state.ready || sync === null) return <LoadingState />;

  // Not read from the server yet (a new phone, offline): adding now could repeat a baby the
  // family already has, so wait for a connection.
  if (!state.babiesKnown) {
    return (
      <Page title={t.addTitle}>
        <Alert kind="info">{t.needsConnection}</Alert>
        <Link to="/" appearance="secondary" block>
          {t.cancel}
        </Link>
      </Page>
    );
  }
  const suggested = suggestedLook(state.babies);
  if (suggested === null) {
    return (
      <Page title={t.addTitle}>
        <Alert kind="info">{t.tooMany}</Alert>
        <Link to="/babies" appearance="secondary" block>
          {t.manage}
        </Link>
      </Page>
    );
  }
  const current = look ?? suggested;
  const taken = new Set(BABY_ICONS.filter((i) => !freeIcons(state.babies).includes(i)));

  if (earlier) {
    return (
      <Page title={t.addTitle}>
        <EarlierTimes
          sync={sync}
          first={earlier.first}
          count={earlier.count}
          onDone={(message) => {
            finish(earlier.added, message);
          }}
        />
      </Page>
    );
  }

  async function save() {
    if (sync === null) return;
    setProblem(null);
    setSaving(true);
    const before = showingBabies(state.babies);
    const result = await addBaby(current);
    if (!result.ok) {
      setSaving(false);
      setProblem(problemFor(result.error));
      problemRef.current?.focus();
      return;
    }
    const list = (await reloadBabies(sync)) ?? [...state.babies, result.data];
    planStore.pickBaby(result.data.id);
    // The second baby: ask once whose the earlier times are, if any have no baby.
    const first = before[0];
    if (before.length === 1 && first) {
      const count = timesWithNoBaby(sync.getState().entries, list).length;
      if (count > 0) {
        setSaving(false);
        setEarlier({ first, count, added: result.data });
        return;
      }
    }
    finish(result.data, fill(t.added, { baby: babyWord(result.data) }));
  }

  /**
   * After the baby is added (and the earlier times are settled): this phone's own answers become
   * the new baby's when the person said so; else, when another baby has answers here, "Getting
   * started" for the new baby, which asks "Same age and just as early?" first (ADR 0026).
   */
  function finish(added: BabyRead, message: string) {
    const plan = planStore.get();
    if (answersForNew && plan.profile) {
      planStore.giveAnswersTo(added.id);
    } else {
      const others = showingBabies(state.babies).filter((b) => b.id !== added.id);
      // A one-baby family's answers may still be this phone's own: they are that baby's.
      const only = others[0];
      if (others.length === 1 && only && plan.profile && !plan.babyAnswers[only.id]) {
        planStore.giveAnswersTo(only.id);
      }
      const answers = planStore.get().babyAnswers;
      const like = others.find((b) => answers[b.id] !== undefined);
      if (like) {
        // Replace: Back from the questions must not open a fresh Add a baby form.
        void navigate("/getting-started", {
          replace: true,
          state: startForState(
            { id: added.id, word: babyWord(added) },
            { id: like.id, word: babyWord(like) },
          ),
        });
        return;
      }
    }
    void navigate("/start-tummy-time", { replace: true, state: { babyMessage: message } });
  }

  return (
    <Page title={t.addTitle}>
      <p>{t.addIntro}</p>
      <div className="look-preview" aria-hidden="true">
        <BabyAvatar baby={current} size={72} />
      </div>
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          submitOnce(e, save);
        }}
      >
        <div ref={problemRef} tabIndex={-1}>
          {problem ? <Alert kind="error">{problem}</Alert> : null}
        </div>
        <LookFields look={current} onChange={setLook} taken={taken} />
        <Button type="submit" block large busy={saving}>
          {t.save}
        </Button>
      </form>
      <Link to="/" appearance="secondary" block>
        {t.cancel}
      </Link>
    </Page>
  );
}

/** "Change this baby": the same fields, sent so a baby deleted elsewhere is never brought back. */
export function ChangeBaby() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { sync, state, failed } = useLogSync();
  const [look, setLook] = useState<Look | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const problemRef = useRef<HTMLDivElement>(null);
  const submitOnce = useSubmitOnce();

  if (failed)
    return (
      <ErrorState
        onRetry={() => {
          window.location.reload();
        }}
      />
    );
  if (!state.ready || sync === null) return <LoadingState />;
  const baby = state.babies.find((b) => b.id === id);
  if (!baby) {
    return (
      <Page title={t.changeTitle}>
        <Alert kind="info">{t.gone}</Alert>
        <Link to="/babies" appearance="primary" block>
          {t.manage}
        </Link>
      </Page>
    );
  }
  const start: Look = {
    icon: isBabyIcon(baby.icon) ? baby.icon : BABY_ICONS[0],
    color: isBabyColor(baby.color) ? baby.color : BABY_COLORS[0],
  };
  const current = look ?? start;
  const taken = new Set(BABY_ICONS.filter((i) => !freeIcons(state.babies, baby.id).includes(i)));

  async function save() {
    if (sync === null || !baby) return;
    setProblem(null);
    setSaving(true);
    const result = await changeBaby(baby.id, current);
    if (!result.ok) {
      setSaving(false);
      setProblem(problemFor(result.error));
      problemRef.current?.focus();
      return;
    }
    await reloadBabies(sync);
    void navigate("/babies", { state: { message: t.changed } });
  }

  return (
    <Page title={t.changeTitle}>
      <div className="look-preview" aria-hidden="true">
        <BabyAvatar baby={current} size={72} />
      </div>
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          submitOnce(e, save);
        }}
      >
        <div ref={problemRef} tabIndex={-1}>
          {problem ? <Alert kind="error">{problem}</Alert> : null}
        </div>
        <LookFields look={current} onChange={setLook} taken={taken} />
        <Button type="submit" block large busy={saving}>
          {t.save}
        </Button>
      </form>
      <Link to="/babies" appearance="secondary" block>
        {t.cancel}
      </Link>
      <ManageBaby baby={baby} sync={sync} />
    </Page>
  );
}
