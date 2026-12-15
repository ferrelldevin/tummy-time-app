import type { Scene } from "./Illustration";

/**
 * Sample photos for the client to look at (ADR 0020). Each one is an AI-generated picture made
 * for this app, stored in two widths under public/media/scenes/ as "<name>-480.webp" and
 * "<name>-960.webp". Where, how and under what licence each was made is in CREDITS.md.
 *
 * A scene listed here shows its photo; a scene left out shows its drawing. To go back to the
 * drawings everywhere (if the client prefers real photos), empty this list and delete the files.
 *
 * Left out on purpose:
 * - "mat-asleep" and "chest-asleep" show what NOT to do (a baby asleep on its tummy). A
 *   lifelike picture of an unsafe sleep position must never appear, so they stay drawings.
 * - "guide" is the app's turtle guide, a character, not a scene from home.
 *
 * Every baby in these photos was checked for a safe position before it was added: awake and
 * watched during tummy time, face and nose clear of the surface, arms forward, nothing loose
 * near the face, on a firm flat surface; asleep only on the back, in an empty crib.
 */
export const scenePhotos: Partial<Record<Scene, { base: string }>> = {
  welcome: { base: "/media/scenes/welcome" },
  mat: { base: "/media/scenes/mat" },
  chest: { base: "/media/scenes/chest" },
  lap: { base: "/media/scenes/lap" },
  calm: { base: "/media/scenes/calm" },
  crib: { base: "/media/scenes/crib" },
  path: { base: "/media/scenes/path" },
  idea: { base: "/media/scenes/idea" },
  tubes: { base: "/media/scenes/tubes" },
};
