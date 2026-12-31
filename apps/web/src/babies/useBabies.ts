import type { BabyRead } from "@tummy/shared";
import { usePlan, planStore } from "../plan/store";
import { useLogSync } from "../log/useLogSync";
import { showingBabies } from "./rules";

export interface BabiesView {
  /** False until this phone's copy of the log has opened. */
  ready: boolean;
  /**
   * True once the family's babies have been read from the server at least once. Until then the
   * screens act as before babies: nothing asks, and nothing offers to add a first baby.
   */
  known: boolean;
  /** Every baby the family has, hidden ones too, in the order they were added. */
  all: BabyRead[];
  /** The babies the family shows, in the order they were added. */
  showing: BabyRead[];
  /**
   * The baby the screens show and save for: the one picked last on this phone while it still
   * shows, else the first baby showing. Null while the family shows no baby.
   */
  picked: BabyRead | null;
  /** Two or more babies showing: the screens ask which baby. */
  many: boolean;
  pick: (babyId: string) => void;
}

/** Picks the baby to show from a list, as {@link useBabies} does. Pure, for tests. */
export function pickedFrom(babies: readonly BabyRead[], pickedId: string | null): BabyRead | null {
  const showing = showingBabies(babies);
  return showing.find((b) => b.id === pickedId) ?? showing[0] ?? null;
}

/** The family's babies and the one picked on this phone, for the screens (ADR 0026). */
export function useBabies(): BabiesView {
  const { state } = useLogSync();
  const { pickedBabyId } = usePlan();
  const showing = showingBabies(state.babies);
  return {
    ready: state.ready,
    known: state.babiesKnown,
    all: state.babies,
    showing,
    picked: pickedFrom(state.babies, pickedBabyId),
    many: showing.length > 1,
    pick: (babyId) => {
      planStore.pickBaby(babyId);
    },
  };
}
