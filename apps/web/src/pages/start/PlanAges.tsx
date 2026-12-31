import type { ReactNode } from "react";
import { BabyAvatar, babyWord } from "../../babies/BabyAvatar";
import { useBabies } from "../../babies/useBabies";
import { Link } from "../../components/Link";
import { fill } from "../../log/format";
import { correctedAgeText } from "../../plan/format";
import { startForState } from "../../plan/start-for";
import { usePlan, weeksSince } from "../../plan/store";
import { en } from "../../strings/en";

/**
 * Your plan's corrected ages (ADR 0026): with two or more babies showing, one line per baby in
 * the order they were added, never ranked or compared. A baby with no answers on this phone gets
 * "Answer 4 questions for Bear", which asks "Same age and just as early?" first when another baby
 * has answers. With one baby (or none), the single card as before.
 */
export function PlanAges({ single }: { single: ReactNode }) {
  const babies = useBabies();
  const { babyAnswers } = usePlan();
  if (!babies.many) return <>{single}</>;
  const like = babies.showing.find((b) => babyAnswers[b.id] !== undefined);
  return (
    <section className="soft-card soft-card--sun stack" aria-labelledby="corrected-title">
      <h2 id="corrected-title">{en.plan.correctedTitleMany}</h2>
      <ul className="today-lines" role="list">
        {babies.showing.map((baby) => {
          const word = babyWord(baby);
          const answers = babyAnswers[baby.id];
          return (
            <li key={baby.id} className="today-line today-line--baby">
              <BabyAvatar baby={baby} size={28} />
              {answers ? (
                <span>
                  <strong>{word}:</strong>{" "}
                  {correctedAgeText(answers.profile, weeksSince(answers.week)).long}
                </span>
              ) : (
                <Link
                  to="/getting-started"
                  state={startForState(
                    { id: baby.id, word },
                    like ? { id: like.id, word: babyWord(like) } : undefined,
                  )}
                >
                  {fill(en.plan.answerFor, { baby: word })}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <p>{en.plan.correctedRough}</p>
      <p className="fine-print">{en.plan.correctedWhat}</p>
    </section>
  );
}
