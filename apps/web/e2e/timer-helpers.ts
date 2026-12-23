import type { Page } from "@playwright/test";

/** The lesson that opens the timer (ADR 0024): src/plan/timer-lock.ts, TIMER_OPENS_AFTER. */
const TIMER_OPENS_AFTER = "what-counts-as-tummy-time";

/**
 * Opens the timer the way a family does, by having the first lesson marked done on this phone,
 * for tests that are about the timer itself and not about the lessons. It writes the same
 * `tummy-plan` entry the app keeps (src/plan/store.ts), adding to what is there, then reloads the
 * page so the app reads it. Before the first lesson, the timer shows its locked state instead;
 * that is tested in src/pages/timer-lock.test.tsx.
 */
export async function openTheTimer(page: Page): Promise<void> {
  if (page.url() === "about:blank") await page.goto("/");
  await page.evaluate((id) => {
    const raw = localStorage.getItem("tummy-plan");
    const plan = (raw ? JSON.parse(raw) : { profile: null, done: [], activities: {} }) as {
      done: string[];
    };
    if (!plan.done.includes(id)) plan.done.push(id);
    localStorage.setItem("tummy-plan", JSON.stringify(plan));
  }, TIMER_OPENS_AFTER);
  await page.reload();
}
