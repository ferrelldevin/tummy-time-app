import { logIdSchema } from "./logs.js";
import { z } from "./zod.js";

/**
 * Baby profiles (ADR 0026, docs/data-map.md). Each baby in a family gets an icon and a color, and
 * nothing else: no name, no birth date, no age. Each tummy time can say which baby it was for.
 *
 * THE ONE PLACE FOR THE ICON SET. The words below are what the server stores, what the phone
 * syncs, and what the screens look up to draw an icon. The set waits on Devin's pick on the
 * review board; these words are the recommended "Solid animals" set (With Icons, MIT), used until
 * he picks. To swap the set, change BABY_ICONS here and the pictures the screens map these words
 * to, then run `pnpm --filter @tummy/api db:generate`: the database checks the same list.
 *
 * Left out on purpose: butterfly, star, cloud, angel, heart, rainbow, footprints, empty clothes or
 * strollers, bottles and pacifiers. Some families read them as a sign of a lost twin or triplet,
 * or of tube feeding (the baby profiles plan, Dec 30).
 */
export const BABY_ICONS = [
  "bear",
  "bunny",
  "cat",
  "dog",
  "elephant",
  "fish",
  "fox",
  "frog",
  "penguin",
  "snail",
  "squirrel",
  "whale",
] as const;
export type BabyIcon = (typeof BABY_ICONS)[number];

/**
 * Six fixed color words, in the order a screen offers them. The first two are never pink or blue.
 * The exact shades live in the web app's tokens, checked for contrast day and night.
 */
export const BABY_COLORS = ["sage", "sun", "teal", "lilac", "clay", "sky"] as const;
export type BabyColor = (typeof BABY_COLORS)[number];

/**
 * The most babies a family can have showing at once. Stops a script from filling the table, like
 * CAREGIVERS_MAX; no real family should meet it. It matches the number of icons, because an icon
 * is used at most once among a family's showing babies, so color is never the only difference.
 */
export const BABIES_SHOWING_MAX = BABY_ICONS.length;

export const babyIconSchema = z.enum(BABY_ICONS);
export const babyColorSchema = z.enum(BABY_COLORS);

export function isBabyIcon(value: unknown): value is BabyIcon {
  return typeof value === "string" && (BABY_ICONS as readonly string[]).includes(value);
}

export function isBabyColor(value: unknown): value is BabyColor {
  return typeof value === "string" && (BABY_COLORS as readonly string[]).includes(value);
}

/**
 * The most baby rows a family can have, showing and hidden together. Stops a script from filling
 * the table by adding and hiding babies over and over. No real family should meet it.
 */
export const BABIES_MAX = 40;

/** A baby's ID: made on the phone, written one way only, like a tummy time's. */
export const babyIdSchema = logIdSchema;
export const babyParamsSchema = z.strictObject({ id: babyIdSchema });

/** PUT /api/babies/:id: add a baby, or change its icon or color. */
export const putBabyBodySchema = z.strictObject({
  icon: babyIconSchema,
  color: babyColorSchema,
});
export type PutBabyBody = z.infer<typeof putBabyBodySchema>;

/** One baby as the API sends it. `hidden`: the family chose "Stop showing this baby". */
export const babySchema = z.strictObject({
  id: babyIdSchema,
  icon: babyIconSchema,
  color: babyColorSchema,
  hidden: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
});
export type Baby = z.infer<typeof babySchema>;

/** GET /api/babies: the whole list, in the order the babies were added. Small, so never paged. */
export const babiesResponseSchema = z.strictObject({
  babies: z.array(babySchema).max(BABIES_MAX),
});
export type BabiesResponse = z.infer<typeof babiesResponseSchema>;

/** DELETE /api/babies/:id: the baby is gone, and so are its tummy times. */
export const babyDeletedResponseSchema = z.strictObject({ deleted: z.literal(true) });

/**
 * For the phone: the same answers, read so that a field a newer server adds is ignored rather
 * than refused (an open older app keeps working). Requests stay strict.
 */
/**
 * The phone reads a baby's icon and color as plain words, not as the lists above: when the icon
 * set changes on the server, an older app still reads the list (and draws a neutral picture for
 * a word it does not know) instead of refusing it and stopping its sync. No limit on the list's
 * length either, for the same reason: a newer server may allow more.
 */
export const babyReadSchema = z.object({
  ...babySchema.shape,
  icon: z.string().min(1).max(40),
  color: z.string().min(1).max(40),
});
export type BabyRead = z.infer<typeof babyReadSchema>;
export const babiesResponseReadSchema = z.object({
  babies: z.array(babyReadSchema),
});
export const babyDeletedResponseReadSchema = z.object(babyDeletedResponseSchema.shape);
