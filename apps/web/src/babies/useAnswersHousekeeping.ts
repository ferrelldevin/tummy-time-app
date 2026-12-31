import { useEffect } from "react";
import type { BabyRead } from "@tummy/shared";
import { planStore, type PlanState } from "../plan/store";
import { pickedFrom } from "./useBabies";

/**
 * Keeps this phone's "Getting started" answers in step with the family's babies (ADR 0026). Runs
 * wherever the header's baby button is, so on every signed-in screen, once the babies have been
 * read from the server:
 * - A deleted baby's answers go (here or on another phone). A hidden baby keeps them. "Read" means
 *   a server with babies answered; a server from before them leaves the babies not known.
 * - A family with one baby showing that has no answers yet: this phone's own answers become that
 *   baby's, with nothing to ask.
 *   With two or more, Home asks whose they are (pages/home/AnswersCard.tsx).
 * - The picked baby kept on this phone is the one the screens show (a hidden or deleted pick
 *   falls back to the first baby showing; with none showing, no baby is picked), so screens that
 *   read only the plan agree with them.
 */
/**
 * The baby that takes this phone's own answers with nothing to ask: the family's only baby
 * showing, when it has no answers yet. Hidden babies are not counted. Home's "Whose are your
 * answers?" asks in every other case.
 */
export function silentOwner(all: readonly BabyRead[], plan: PlanState): BabyRead | undefined {
  const showing = all.filter((b) => !b.hidden);
  const only = showing.length === 1 ? showing[0] : undefined;
  return only && plan.profile && !plan.babyAnswers[only.id] ? only : undefined;
}

export function useAnswersHousekeeping(known: boolean, all: readonly BabyRead[]): void {
  const key = all.map((b) => `${b.id}:${b.hidden ? "h" : "s"}`).join(",");
  useEffect(() => {
    if (!known) return;
    planStore.keepAnswersFor(all.map((b) => b.id));
    const only = silentOwner(all, planStore.get());
    if (only) planStore.giveAnswersTo(only.id);
    const picked = pickedFrom(all, planStore.get().pickedBabyId);
    if (!picked) planStore.forgetPick();
    else if (picked.id !== planStore.get().pickedBabyId) planStore.pickBaby(picked.id);
    // `key` stands for the list (`all` is a new array on every sync): the effect runs when a baby
    // is added, hidden, shown or deleted.
  }, [known, key]);
}
