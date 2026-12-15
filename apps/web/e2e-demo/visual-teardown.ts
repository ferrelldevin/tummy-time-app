import { clearShots, SHEET_FILE, writeSheet } from "./visual-sheet";

/**
 * Runs once after every demo test run, pass or fail (playwright.demo.config.ts globalTeardown):
 * puts the review sheet together from the screens the visual gate wrote, then clears them, so
 * the next run starts from nothing.
 */
export default function writeReviewSheet(): void {
  if (writeSheet()) console.log(`Review sheet: ${SHEET_FILE}`);
  clearShots();
}
