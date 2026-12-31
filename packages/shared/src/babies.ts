import { z } from "./zod.js";

/**
 * Baby profiles (ADR 0026, docs/data-map.md). Each baby in a family gets an icon and a color, and
 * nothing else: no name, no birth date, no age. Each tummy time can say which baby it was for.
 *
 * THE ONE PLACE FOR THE ICON SET. The words below are what the server stores, what the phone
 * syncs, and what the screens look up to draw an icon. The set is "Solid animals" (With Icons,
 * MIT), the pick on the review board, which is still open. To swap the set, change BABY_ICONS
 * here and the pictures that the screens map these words to; the database checks only the shape
 * of a word (lowercase letters), so no migration is needed while the app holds no real families.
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

/** The shape the database checks for both words: 1 to 20 lowercase letters. */
export const BABY_WORD_PATTERN = /^[a-z]{1,20}$/;

export const babyIconSchema = z.enum(BABY_ICONS);
export const babyColorSchema = z.enum(BABY_COLORS);

export function isBabyIcon(value: unknown): value is BabyIcon {
  return typeof value === "string" && (BABY_ICONS as readonly string[]).includes(value);
}

export function isBabyColor(value: unknown): value is BabyColor {
  return typeof value === "string" && (BABY_COLORS as readonly string[]).includes(value);
}
