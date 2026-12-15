import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * The visual gate's list of screens and projects (visual-screens.json), shared by the spec, its
 * unit test (tooling/visual-screens.test.ts) and, through the same JSON, the baselines workflow,
 * which checks that a new set of pictures is exactly this list before it commits it.
 */
export interface VisualScreens {
  /** The playwright.demo.config.ts projects that run visual.spec.ts. */
  projects: string[];
  /** Screen names, one list per walk, in the order the walk pictures them. */
  walks: string[][];
}

export const SCREENS_FILE = resolve(import.meta.dirname, "visual-screens.json");

export const SCREENS: VisualScreens = JSON.parse(
  readFileSync(SCREENS_FILE, "utf8"),
) as VisualScreens;

/** A picture's name without .png: walk, place in the walk (two digits) and screen name. */
export function screenKey(walk: number, n: number, name: string): string {
  return `${String(walk)}-${String(n).padStart(2, "0")}-${name}`;
}

/** Every picture a whole set holds, as "<project>/<key>.png", sorted. */
export function baselineFiles(screens: VisualScreens = SCREENS): string[] {
  return screens.projects
    .flatMap((project) =>
      screens.walks.flatMap((walk, w) =>
        walk.map((name, i) => `${project}/${screenKey(w + 1, i + 1, name)}.png`),
      ),
    )
    .sort();
}
