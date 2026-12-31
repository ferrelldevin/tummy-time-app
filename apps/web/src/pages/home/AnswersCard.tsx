import { useState } from "react";
import { useNavigate } from "react-router";
import { BabyPicker } from "../../babies/BabyPicker";
import { babyWord } from "../../babies/BabyAvatar";
import { useBabies } from "../../babies/useBabies";
import { Button } from "../../components/Button";
import { Link } from "../../components/Link";
import { fill } from "../../log/format";
import { startForState } from "../../plan/start-for";
import { planStore, usePlan } from "../../plan/store";
import { en } from "../../strings/en";

const t = en.babies;

/** "Not now" holds for this visit only: it is never stored. */
let notNow = false;

/** Tests only: forget "Not now". */
export function resetAnswersCard(): void {
  notNow = false;
}

/**
 * Home, signed in, once the family's babies are known (ADR 0026). At most one of two asks:
 *
 * 1. "Whose are your Getting started answers?" This phone has answers that belong to no baby, and
 *    the family has babies the phone cannot match them to by itself: a phone that answered before
 *    it joined the family, or answers from before baby profiles. Pick a baby, or say they are for
 *    a new baby, which opens Add a baby. Without this, two parents of twins could end up with
 *    four babies' worth of answers for two babies.
 * 2. "Is Fox still 2 to 4 months?" The picked baby's answers do not say which week they were
 *    given (they came from before the week was kept). Yes counts them from this week, so the age
 *    moves on from now; "Change the answers" asks the questions again.
 *
 * Neither names anything about the baby but its icon word. Nothing is asked about a hidden baby.
 */
export function AnswersCard() {
  const babies = useBabies();
  const plan = usePlan();
  const navigate = useNavigate();
  const [choice, setChoice] = useState<string | null>(null);
  const [done, setDone] = useState("");
  const [, rerender] = useState(0);
  // Said once the card has gone: the card going and the age line changing show it on screen.
  const status = (
    <p role="status" className="visually-hidden">
      {done}
    </p>
  );
  if (!babies.known) return status;

  // A family with one baby and no answers for it yet needs no ask: they become that baby's
  // (babies/useAnswersHousekeeping.ts).
  const theOneBaby = babies.all.length === 1 && Object.keys(plan.babyAnswers).length === 0;
  const whose = !notNow && plan.profile !== null && babies.showing.length > 0 && !theOneBaby;
  if (whose) {
    const picked = choice ?? babies.showing[0]?.id ?? null;
    return (
      <section className="soft-card soft-card--lilac stack" aria-labelledby="answers-whose">
        <h2 id="answers-whose">{t.answersWhoseTitle}</h2>
        <p>{t.answersWhoseBody}</p>
        <BabyPicker
          legend={t.answersWhoseLegend}
          babies={babies.showing}
          value={picked}
          onChange={setChoice}
        />
        <div className="button-row">
          <Button
            onClick={() => {
              const baby = babies.showing.find((b) => b.id === picked);
              if (!baby) return;
              planStore.giveAnswersTo(baby.id);
              planStore.pickBaby(baby.id);
              setDone(fill(t.answersGiven, { baby: babyWord(baby) }));
            }}
          >
            {t.answersGive}
          </Button>
          <Link to="/babies/new" state={{ answersForNew: true }} appearance="secondary">
            {t.answersNewBaby}
          </Link>
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            notNow = true;
            rerender((n) => n + 1);
          }}
        >
          {t.answersNotNow}
        </Button>
      </section>
    );
  }

  const baby = babies.picked;
  const answers = baby ? plan.babyAnswers[baby.id] : undefined;
  if (baby && answers?.week === null) {
    const word = babyWord(baby);
    const age = en.start.age.choices[answers.profile.age];
    const ageWords = age.charAt(0).toLowerCase() + age.slice(1);
    return (
      <section className="soft-card soft-card--sun stack" aria-labelledby="answers-still">
        {status}
        <h2 id="answers-still">{fill(t.stillRightTitle, { baby: word, age: ageWords })}</h2>
        <p>{t.stillRightBody}</p>
        <div className="button-row">
          <Button
            onClick={() => {
              planStore.confirmAnswers(baby.id);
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
  return status;
}
