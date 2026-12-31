import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { BabyPicker } from "../../babies/BabyPicker";
import { babyWord } from "../../babies/BabyAvatar";
import { silentOwner } from "../../babies/useAnswersHousekeeping";
import { useBabies } from "../../babies/useBabies";
import { Button } from "../../components/Button";
import { Link } from "../../components/Link";
import { fill } from "../../log/format";
import { startForState } from "../../plan/start-for";
import {
  answersAskIsPutOff,
  planStore,
  putOffAnswersAsk,
  usePlan,
  type BabyAnswers,
} from "../../plan/store";
import { en } from "../../strings/en";

const t = en.babies;

/**
 * Home, signed in, once the family's babies are known (ADR 0026). At most one of two asks:
 *
 * 1. "Whose are your Getting started answers?" This phone has answers that belong to no baby, and
 *    the family has babies the phone cannot match them to by itself: a phone that answered before
 *    it joined the family, or answers from before baby profiles. Pick a baby that has no answers
 *    yet (never one that has: its own answers stay), or say they are for a new baby, which opens
 *    Add a baby. When every baby showing already has answers, the older ones can be removed, with
 *    Undo while Home is open.
 *    "Not now" holds for this visit (plan/store.ts).
 * 2. "Is Fox still 2 to 4 months?" The picked baby's answers do not say which week they were
 *    given (they came from before the week was kept). Yes counts them from this week, so the age
 *    moves on from now; "Change the answers" asks the questions again.
 *
 * Neither names anything about the baby but its icon word. Nothing is asked about a hidden baby.
 * After an answer the card goes: focus moves to the screen's heading, and the status line, always
 * drawn, says what happened.
 */
export function AnswersCard() {
  const babies = useBabies();
  const plan = usePlan();
  const navigate = useNavigate();
  const [choice, setChoice] = useState<string | null>(null);
  const [done, setDone] = useState("");
  // Removed old answers, kept in memory for Undo while this card is on screen.
  const [removed, setRemoved] = useState<BabyAnswers | null>(null);
  const [, rerender] = useState(0);

  const undoRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (done === "") return;
    // After Remove, focus is on Undo, as after deleting a time; else on the screen's heading.
    const onUndo = done.startsWith(t.answersForgotten) ? undoRef.current : null;
    (onUndo ?? document.querySelector<HTMLElement>(".page-heading"))?.focus();
  }, [done]);

  function answered(message: string) {
    // A new message each time, so the effect runs even when the words repeat.
    setDone((before) => (before === message ? `${message}\u00a0` : message));
  }

  const status = (
    <p role="status" className="visually-hidden">
      {done}
    </p>
  );
  let card = null;
  const undo = removed ? (
    <div className="log-notice">
      <p aria-hidden="true">{t.answersForgotten}</p>
      <Button
        variant="secondary"
        ref={undoRef}
        aria-label={t.answersUndoName}
        onClick={() => {
          // Only if nothing has taken their place since (another tab, or Getting started).
          const free = planStore.get().profile === null;
          if (free) planStore.saveProfile(removed.profile, new Date(), removed.week);
          setRemoved(null);
          answered(free ? t.answersRestored : t.answersNotRestored);
        }}
      >
        {t.answersUndo}
      </Button>
    </div>
  ) : null;

  if (babies.known) {
    const whose =
      !answersAskIsPutOff() &&
      plan.profile !== null &&
      babies.showing.length > 0 &&
      !silentOwner(babies.all, plan);
    const baby = babies.picked;
    const answers = baby ? plan.babyAnswers[baby.id] : undefined;
    if (whose) {
      // Only babies with no answers yet: giving these answers never replaces a baby's own.
      const open = babies.showing.filter((b) => plan.babyAnswers[b.id] === undefined);
      const picked = open.find((b) => b.id === choice)?.id ?? open[0]?.id ?? null;
      card = (
        <section className="soft-card soft-card--lilac stack" aria-labelledby="answers-whose">
          <h2 id="answers-whose">{t.answersWhoseTitle}</h2>
          {open.length > 0 ? (
            <>
              <p>{t.answersWhoseBody}</p>
              <BabyPicker
                legend={t.answersWhoseLegend}
                babies={open}
                value={picked}
                onChange={setChoice}
              />
            </>
          ) : (
            <p>{t.answersAllHave}</p>
          )}
          <div className="button-row">
            {open.length > 0 ? (
              <Button
                onClick={() => {
                  const chosen = open.find((b) => b.id === picked);
                  if (!chosen) return;
                  planStore.giveAnswersTo(chosen.id);
                  planStore.pickBaby(chosen.id);
                  answered(fill(t.answersGiven, { baby: babyWord(chosen) }));
                }}
              >
                {t.answersGive}
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  const { profile, profileWeek } = planStore.get();
                  if (profile) setRemoved({ profile, week: profileWeek });
                  planStore.forgetOwnAnswers();
                  answered(t.answersForgotten);
                }}
              >
                {t.answersForget}
              </Button>
            )}
            <Link to="/babies/new" state={{ answersForNew: true }} appearance="secondary">
              {t.answersNewBaby}
            </Link>
          </div>
          <Button
            variant="secondary"
            onClick={() => {
              putOffAnswersAsk();
              rerender((n) => n + 1);
              answered(t.answersNotNowDone);
            }}
          >
            {t.answersNotNow}
          </Button>
        </section>
      );
    } else if (baby && answers?.week === null) {
      const word = babyWord(baby);
      const age = en.start.age.choices[answers.profile.age];
      const ageWords = age.charAt(0).toLowerCase() + age.slice(1);
      card = (
        <section className="soft-card soft-card--sun stack" aria-labelledby="answers-still">
          <h2 id="answers-still">{fill(t.stillRightTitle, { baby: word, age: ageWords })}</h2>
          <p>{t.stillRightBody}</p>
          <div className="button-row">
            <Button
              onClick={() => {
                planStore.confirmAnswers(baby.id);
                answered(fill(t.stillRightKept, { baby: word }));
              }}
            >
              {t.stillRightYes}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                void navigate("/getting-started", {
                  state: startForState({ id: baby.id, word }),
                });
              }}
            >
              {t.stillRightChange}
            </Button>
          </div>
        </section>
      );
    }
  }
  return (
    <>
      {status}
      {undo}
      {card}
    </>
  );
}
