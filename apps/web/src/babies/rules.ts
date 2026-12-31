import {
  BABIES_MAX,
  BABIES_SHOWING_MAX,
  BABY_COLORS,
  BABY_ICONS,
  type BabyRead,
  type BabyColor,
  type BabyIcon,
} from "@tummy/shared";

/**
 * The rules the screens follow for babies (ADR 0026, the baby profiles plan). Pure functions, so
 * the rules can be tested without a screen.
 *
 * - Babies stay in the order they were added. Never ranked or compared.
 * - While a family shows one baby, a time with no baby counts as that baby's: nothing to ask.
 * - With two or more, a time with no baby is "No baby picked" until someone says whose it is.
 */

/** The babies a family shows, in the order they were added. */
export function showingBabies(babies: readonly BabyRead[]): BabyRead[] {
  return babies.filter((b) => !b.hidden);
}

/**
 * Which baby a time counts for on screen: its own baby; or, with no baby and exactly one baby
 * showing, that one. Null means "No baby picked". A time whose baby is hidden keeps that baby.
 */
export function babyFor(
  entry: { babyId?: string | null },
  babies: readonly BabyRead[],
): BabyRead | null {
  if (entry.babyId) return babies.find((b) => b.id === entry.babyId) ?? null;
  const showing = showingBabies(babies);
  return showing.length === 1 ? (showing[0] ?? null) : null;
}

/**
 * Times with no baby, while the family shows two or more babies: the ones "Whose are the
 * earlier times?" is about. With one baby there are none (they count as that baby's).
 */
export function timesWithNoBaby<T extends { babyId?: string | null }>(
  entries: readonly T[],
  babies: readonly BabyRead[],
): T[] {
  if (showingBabies(babies).length < 2) return [];
  return entries.filter((e) => !e.babyId);
}

/** Icons a new or changed baby may take: not used by another showing baby. */
export function freeIcons(babies: readonly BabyRead[], forBabyId?: string): BabyIcon[] {
  const taken = new Set(
    showingBabies(babies)
      .filter((b) => b.id !== forBabyId)
      .map((b) => b.icon),
  );
  return BABY_ICONS.filter((icon) => !taken.has(icon));
}

/**
 * The icon and color a new baby gets before anyone picks: the first free icon, and the first
 * color in the list order not already used by a showing baby (the list never starts with pink or
 * blue). Null when the family already shows as many babies as it can.
 */
export function suggestedLook(
  babies: readonly BabyRead[],
): { icon: BabyIcon; color: BabyColor } | null {
  const showing = showingBabies(babies);
  // Both server limits: babies showing, and rows in all (hidden ones counted).
  if (showing.length >= BABIES_SHOWING_MAX || babies.length >= BABIES_MAX) return null;
  const icon = freeIcons(babies)[0];
  if (icon === undefined) return null;
  const used = new Set(showing.map((b) => b.color));
  const color =
    BABY_COLORS.find((c) => !used.has(c)) ??
    BABY_COLORS[showing.length % BABY_COLORS.length] ??
    "sage";
  return { icon, color };
}

/** True when the family can show one more baby. */
export function canAddBaby(babies: readonly BabyRead[]): boolean {
  return suggestedLook(babies) !== null;
}

/**
 * The times that count for one baby on screen (with {@link babyFor}'s one-baby rule), or every
 * time for "Everyone" (null). Sums are only ever taken over one baby's times: 10 minutes each
 * must never read as 20 (the baby profiles plan, part 4).
 */
export function timesFor<T extends { babyId?: string | null }>(
  entries: readonly T[],
  babies: readonly BabyRead[],
  babyId: string | null,
): T[] {
  if (babyId === null) return [...entries];
  return entries.filter((e) => babyFor(e, babies)?.id === babyId);
}
