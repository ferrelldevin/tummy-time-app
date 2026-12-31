import { en } from "../strings/en";

/**
 * Which baby "Getting started" is for, when a screen that knows the family's babies opens it (Add
 * a baby, Your plan): the baby's random ID and icon word, and, for "Same age and just as early?",
 * another baby whose answers are on this phone. Carried in the router's state, never stored.
 * Only a well-formed ID and one of the app's own icon words are taken, so state from anywhere
 * else cannot put words on the screen.
 */
export interface StartFor {
  baby: string;
  word: string;
  like?: { id: string; word: string };
}

const ID = /^[0-9a-f-]{36}$/i;
const WORDS: ReadonlySet<string> = new Set(Object.values(en.babies.iconWords));

function readBaby(raw: unknown): { id: string; word: string } | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { id, word } = raw as { id?: unknown; word?: unknown };
  if (typeof id !== "string" || !ID.test(id)) return null;
  if (typeof word !== "string" || !WORDS.has(word)) return null;
  return { id: id.toLowerCase(), word };
}

export function readStartFor(state: unknown): StartFor | null {
  if (typeof state !== "object" || state === null) return null;
  const raw = state as { startFor?: { baby?: unknown; like?: unknown } };
  const baby = readBaby(raw.startFor?.baby);
  if (!baby) return null;
  const like = readBaby(raw.startFor?.like);
  return { baby: baby.id, word: baby.word, ...(like && like.id !== baby.id ? { like } : {}) };
}

/** The router state that opens "Getting started" for `baby`, offering `like`'s age if given. */
export function startForState(
  baby: { id: string; word: string },
  like?: { id: string; word: string },
): { startFor: { baby: { id: string; word: string }; like?: { id: string; word: string } } } {
  return { startFor: { baby, ...(like ? { like } : {}) } };
}
