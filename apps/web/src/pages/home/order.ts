/**
 * Home's sections, top to bottom, as saved in the design studio (docs/design/studio-picks.json,
 * "studio.order"). The keys mean what they mean in the studio's own code ("homeSections" in the
 * same file); home-order.test.tsx checks this list, and each drawn section's key and content,
 * against the studio file, so the build fails if they drift apart.
 *
 * - hero: the next lesson card (picture on top, minutes, title, progress dots, Start)
 * - today: today's tummy time, with a round play button that starts it
 * - call: the "When to call the care team" card
 * - journey: "Your lessons", a short list of lesson rows with "See all"
 *
 * By Devin's decision (the studio file's "departures"), the row with "Start tummy time" and
 * "Baby crying?" sits right under the next lesson card (LEAD_AFTER). That row is not one of the
 * studio's sections.
 */
export const HOME_ORDER = ["hero", "today", "call", "journey"] as const;

export type HomeSection = (typeof HOME_ORDER)[number];

/** The studio section that Home's two quick actions come right after. */
export const LEAD_AFTER: HomeSection = "hero";
