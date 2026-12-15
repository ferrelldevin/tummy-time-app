import { clearShots, SHEET_FILE, summary, writeSheet } from "./visual-sheet";

/**
 * Runs once after every demo test run, pass or fail (playwright.demo.config.ts globalTeardown):
 * puts the review sheet together from the screens the visual gate wrote, prints which screens it
 * flagged and why (so the CI log says it too), then clears them, so the next run starts fresh.
 */
export default function writeReviewSheet(): void {
  if (writeSheet()) {
    console.log(`Review sheet: ${SHEET_FILE}`);
    console.log(summary());
  }
  clearShots();
}
