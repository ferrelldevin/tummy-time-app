/**
 * Home's sections, top to bottom, as saved in the design studio (docs/design/studio-picks.json,
 * "homeOrder"). Home draws its sections in this order, and home-order.test.tsx checks both this
 * list and the drawn page against the studio file, so the build fails if they drift apart.
 *
 * - hero: the two big actions, "Start tummy time" and "Baby crying?"
 * - today: today's tummy time
 * - call: the "When to call" card
 * - journey: the next lesson and lesson progress (or "Make it yours" before there is a plan)
 */
export const HOME_ORDER = ["hero", "today", "call", "journey"] as const;

export type HomeSection = (typeof HOME_ORDER)[number];
