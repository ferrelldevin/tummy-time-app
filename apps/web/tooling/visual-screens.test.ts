// @vitest-environment node
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../playwright.demo.config";
import { baselineFiles, SCREENS, screenKey } from "../e2e-demo/visual-screens";

// The visual gate's list of screens and projects (e2e-demo/visual-screens.json) is what the
// baselines workflow counts a new set of pictures against, so it must match the config and the
// committed pictures exactly (walkthrough chapter 38).
describe("the visual gate's screen list", () => {
  it("names exactly the projects that run the visual gate", () => {
    const visual = (config.projects ?? [])
      .filter((p) => {
        const match = p.testMatch === undefined || String(p.testMatch).includes("visual");
        const ignored = p.testIgnore !== undefined && String(p.testIgnore).includes("visual");
        return match && !ignored;
      })
      .map((p) => p.name);
    expect(visual).toEqual(SCREENS.projects);
  });

  it("matches the committed approved pictures, one for every screen on every project", () => {
    const dir = join(import.meta.dirname, "..", "e2e-demo", "visual-baselines");
    const committed = readdirSync(dir, { recursive: true, encoding: "utf8" })
      .map((f) => f.replaceAll("\\", "/"))
      .filter((f) => f.endsWith(".png"))
      .sort();
    expect(committed).toEqual(baselineFiles());
    expect(committed).toHaveLength(
      SCREENS.projects.length * SCREENS.walks.reduce((sum, walk) => sum + walk.length, 0),
    );
  });

  it("names each screen once, so a key cannot stand for two screens", () => {
    const keys = SCREENS.walks.flatMap((walk, w) =>
      walk.map((name, i) => screenKey(w + 1, i + 1, name)),
    );
    expect(new Set(keys).size).toBe(keys.length);
    for (const name of SCREENS.walks.flat()) expect(name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
});
