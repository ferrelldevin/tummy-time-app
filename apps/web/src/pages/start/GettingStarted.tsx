import { useEffect, useRef, useState, type RefObject } from "react";
import { useLocation, useNavigate } from "react-router";
import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Choice } from "../../components/Choice";
import { Page } from "../../components/Page";
import { ageChoices, bornChoices } from "../../plan/corrected-age";
import type { AgeChoice, BornChoice } from "../../plan/corrected-age";
import { goingChoices, planStore, topicChoices, usePlan, weekOf } from "../../plan/store";
import { readStartFor } from "../../plan/start-for";
import type { Going, Topic } from "../../plan/store";
import { en } from "../../strings/en";
import { tagsFor } from "../../plan/pathways";
import { recordEvent } from "../../study/recorder";
import { useFocusAfterSubmit } from "../account/forms";

const t = en.start;

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));
}

/**
 * "Getting started": four questions, one per screen. Two age RANGES (never a birth date), the
 * topics the care team has raised, and how tummy time is going. The answers pick the lessons
 * (src/plan/pathways.ts) and stay on this phone (src/plan/store.ts).
 *
 * With babies (ADR 0026) the answers are one baby's: the baby named in the router state (Add a
 * baby, Your plan), else the picked baby when it has answers or this phone has none of its own.
 * When another baby's answers are here, it first asks "Same age and just as early?": yes copies
 * those two answers, and their week, so the two ages move on together and only 2 questions are
 * left.
 */
export function GettingStarted() {
  const navigate = useNavigate();
  const location = useLocation();
  const plan = usePlan();
  const startFor = readStartFor(location.state);
  const target =
    startFor?.baby ??
    (plan.pickedBabyId !== null &&
    (plan.babyAnswers[plan.pickedBabyId] !== undefined || plan.profile === null)
      ? plan.pickedBabyId
      : null);
  const saved = target ? plan.babyAnswers[target]?.profile : plan.profile;
  const like = startFor?.like ? plan.babyAnswers[startFor.like.id] : undefined;
  const offerSame = Boolean(startFor?.like && like && !saved);
  // Step 0 is "Same age and just as early?"; after a yes, questions 3 and 4 are numbered 1 and 2.
  const [step, setStep] = useState(offerSame ? 0 : 1);
  const [copied, setCopied] = useState(false);
  const total = copied ? 2 : 4;
  const [age, setAge] = useState<AgeChoice | null>(saved?.age ?? null);
  const [born, setBorn] = useState<BornChoice | null>(saved?.born ?? null);
  const [topics, setTopics] = useState<Topic[] | null>(saved?.topics ?? null);
  const [going, setGoing] = useState<Going | null>(saved?.going ?? null);
  const [missing, setMissing] = useState(false);
  const legend = useRef<HTMLLegendElement>(null);
  const sameTitle = useRef<HTMLHeadingElement>(null);
  const firstChoice = useRef<HTMLInputElement>(null);
  const firstRender = useRef(true);
  const focusAfterSubmit = useFocusAfterSubmit();

  useEffect(() => {
    // Each new question gets focus, so a screen reader reads it. Not on the first one.
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    // Each question, forward or Back, starts at the top with "Question n of 4" in sight.
    const title = step === 0 ? sameTitle.current : legend.current;
    const scroller = title?.closest(".app-scroll");
    if (scroller) scroller.scrollTop = 0;
    title?.focus({ preventScroll: Boolean(scroller) });
  }, [step]);

  // While the error shows, every choice names it (see Choice).
  const errorLink = missing ? { describedBy: "choice-missing" } : {};
  // The first choice of each question holds the ref that focus moves to after Next with no
  // answer, and names the error like the rest.
  const choiceExtras = (i: number) => ({ ...(i === 0 ? { ref: firstChoice } : {}), ...errorLink });

  const answered = step === 0 || [age, born, topics, going][step - 1] !== null;

  function same(yes: boolean) {
    if (yes && like) {
      setAge(like.profile.age);
      setBorn(like.profile.born);
      setCopied(true);
      setStep(3);
    } else {
      setCopied(false);
      setStep(1);
    }
  }

  function next() {
    if (!answered) {
      setMissing(true);
      // Focus goes to the first choice, which a screen reader reads with the error, the same
      // way the account and log forms send focus to the first field with a problem.
      focusAfterSubmit(firstChoice);
      return;
    }
    setMissing(false);
    if (step < 4) {
      setStep(step + 1);
      return;
    }
    if (age && born && topics && going) {
      if (target) {
        planStore.saveBabyAnswers(
          target,
          { age, born, topics, going },
          copied && like ? (like.week ?? weekOf(new Date())) : undefined,
        );
      } else {
        planStore.saveProfile({ age, born, topics, going });
      }
      // Research event (Block 10): the pathway tags only. Nothing unless the study is on.
      recordEvent({
        type: "pathway_chosen",
        pathways: [...tagsFor({ age, born, topics, going })].sort(),
      });
      void navigate("/your-plan");
    }
  }

  function back() {
    setMissing(false);
    if (copied && step === 3) {
      setCopied(false);
      setStep(0);
    } else if (step > 1 || (step === 1 && offerSame)) setStep(step - 1);
    else void navigate(-1);
  }

  return (
    <Page title={startFor ? fill(t.titleFor, { baby: startFor.word }) : t.title}>
      {step === 0 && startFor?.like ? (
        <SameAge
          baby={startFor.word}
          other={startFor.like.word}
          onAnswer={same}
          titleRef={sameTitle}
        />
      ) : (
        questions()
      )}
      <p className="fine-print">{t.privacy}</p>
    </Page>
  );

  // A plain function, not a component: the form keeps its place and focus across answers.
  function questions() {
    const shown = copied ? step - 2 : step;
    return (
      <>
        <div className="stepper" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={i < shown ? "stepper__dot stepper__dot--on" : "stepper__dot"}
            />
          ))}
        </div>
        <p className="eyebrow">{fill(t.stepLabel, { n: shown, total })}</p>
        <form
          className="stack question"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
        >
          <fieldset
            className="choice-group"
            // The question's hint (steps 2 and 3) and, after a missed answer, the error.
            {...(describedBy(step, missing)
              ? { "aria-describedby": describedBy(step, missing) }
              : {})}
          >
            {step === 1 ? (
              <>
                <legend ref={legend} tabIndex={-1} className="question__title">
                  {t.age.question}
                </legend>
                {ageChoices.map((c, i) => (
                  <Choice
                    key={c}
                    {...choiceExtras(i)}
                    type="radio"
                    name="age"
                    label={t.age.choices[c]}
                    checked={age === c}
                    onChange={() => {
                      setAge(c);
                      setMissing(false);
                    }}
                  />
                ))}
              </>
            ) : null}
            {step === 2 ? (
              <>
                <legend ref={legend} tabIndex={-1} className="question__title">
                  {t.born.question}
                </legend>
                <p id="question-hint" className="question__hint">
                  {t.born.hint}
                </p>
                {bornChoices.map((c, i) => (
                  <Choice
                    key={c}
                    {...choiceExtras(i)}
                    type="radio"
                    name="born"
                    label={t.born.choices[c]}
                    checked={born === c}
                    onChange={() => {
                      setBorn(c);
                      setMissing(false);
                    }}
                  />
                ))}
              </>
            ) : null}
            {step === 3 ? (
              <>
                <legend ref={legend} tabIndex={-1} className="question__title">
                  {t.topics.question}
                </legend>
                <p id="question-hint" className="question__hint">
                  {t.topics.hint}
                </p>
                {topicChoices.map((c, i) => (
                  <Choice
                    key={c}
                    {...choiceExtras(i)}
                    type="checkbox"
                    name="topics"
                    label={t.topics.choices[c]}
                    checked={topics?.includes(c) ?? false}
                    onChange={(on) => {
                      const now = topics ?? [];
                      const next = on ? [...now, c] : now.filter((x) => x !== c);
                      // Unticking the last topic leaves the question unanswered; it must not
                      // look like "None of these" was picked.
                      setTopics(next.length > 0 ? next : null);
                      setMissing(false);
                    }}
                  />
                ))}
                <Choice
                  {...errorLink}
                  type="checkbox"
                  name="topics-none"
                  label={t.topics.none}
                  checked={topics !== null && topics.length === 0}
                  onChange={(on) => {
                    setTopics(on ? [] : null);
                    setMissing(false);
                  }}
                />
              </>
            ) : null}
            {step === 4 ? (
              <>
                <legend ref={legend} tabIndex={-1} className="question__title">
                  {t.going.question}
                </legend>
                {goingChoices.map((c, i) => (
                  <Choice
                    key={c}
                    {...choiceExtras(i)}
                    type="radio"
                    name="going"
                    label={t.going.choices[c]}
                    checked={going === c}
                    onChange={() => {
                      setGoing(c);
                      setMissing(false);
                    }}
                  />
                ))}
              </>
            ) : null}
          </fieldset>
          {missing ? (
            <p id="choice-missing" className="field__error" role="alert">
              {t.pickOne}
            </p>
          ) : null}
          <div className="button-row">
            <Button variant="secondary" onClick={back}>
              <Icon name="arrowLeft" />
              {t.back}
            </Button>
            <Button type="submit">
              {step === 4 ? t.finish : t.next}
              <Icon name="arrowRight" />
            </Button>
          </div>
        </form>
      </>
    );
  }
}

/** "Is Bear the same age as Fox, and born just as early?" Two buttons, the question as legend. */
function SameAge({
  baby,
  other,
  onAnswer,
  titleRef,
}: {
  baby: string;
  other: string;
  onAnswer: (yes: boolean) => void;
  titleRef: RefObject<HTMLHeadingElement | null>;
}) {
  return (
    <section className="stack question" aria-labelledby="same-age-title">
      <h2 id="same-age-title" className="question__title" ref={titleRef} tabIndex={-1}>
        {fill(t.sameAge.question, { baby, other })}
      </h2>
      <p className="question__hint">{t.sameAge.hint}</p>
      <div className="button-row">
        <Button
          variant="secondary"
          onClick={() => {
            onAnswer(false);
          }}
        >
          {t.sameAge.no}
        </Button>
        <Button
          onClick={() => {
            onAnswer(true);
          }}
        >
          {t.sameAge.yes}
        </Button>
      </div>
    </section>
  );
}

/** The ids that describe the current question: its hint, if it has one, then the error. */
function describedBy(step: number, missing: boolean): string {
  return [step === 2 || step === 3 ? "question-hint" : "", missing ? "choice-missing" : ""]
    .filter(Boolean)
    .join(" ");
}
