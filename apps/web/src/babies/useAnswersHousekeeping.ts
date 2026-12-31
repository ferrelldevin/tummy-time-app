import { useEffect } from "react";
import type { BabyRead } from "@tummy/shared";
import { planStore } from "../plan/store";
import { pickedFrom } from "./useBabies";

/**
 * Keeps this phone's "Getting started" answers in step with the family's babies (ADR 0026). Runs
 * wherever the header's baby button is, so on every signed-in screen, once the babies have been
 * read from the server:
 * - A deleted baby's answers go (here or on another phone). A hidden baby keeps them.
 * - A family with one baby: this phone's own answers become that baby's, with nothing to ask.
 *   With two or more, Home asks whose they are (pages/home/AnswersCard.tsx).
 * - The picked baby kept on this phone is the one the screens show (a hidden or deleted pick
 *   falls back to the first baby showing), so screens that read only the plan agree with them.
 */
export function useAnswersHousekeeping(known: boolean, all: readonly BabyRead[]): void {
  const key = all.map((b) => `${b.id}:${b.hidden ? "h" : "s"}`).join(",");
  useEffect(() => {
    if (!known) return;
    planStore.keepAnswersFor(all.map((b) => b.id));
    const plan = planStore.get();
    const only = all.length === 1 ? all[0] : undefined;
    if (only && !only.hidden && plan.profile && Object.keys(plan.babyAnswers).length === 0) {
      planStore.giveAnswersTo(only.id);
    }
    const picked = pickedFrom(all, planStore.get().pickedBabyId);
    if (picked && picked.id !== planStore.get().pickedBabyId) planStore.pickBaby(picked.id);
    // `key` stands for the list (`all` is a new array on every sync): the effect runs when a baby
    // is added, hidden, shown or deleted.
  }, [known, key]);
}
