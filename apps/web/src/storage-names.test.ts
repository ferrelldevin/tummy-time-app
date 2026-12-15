import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { demoBuild, PREVIEW_BASE } from "../../../scripts/demo-preview.mjs";
import { LOCAL_DB_NAME } from "./log/local-data";
import { STORAGE, storageNames } from "./storage-names";
import { STUDY_DB_NAME } from "./study/outbox";

// The demo preview and the live demo share one origin, so the preview stores under its own names
// (src/storage-names.ts; docs/runbook.md, "Preview before promote").
describe("the names the app stores under in the browser", () => {
  it("are the ones real phones already hold, in every build but the preview", () => {
    expect(storageNames(demoBuild("./").storagePrefix)).toEqual({
      plan: "tummy-plan",
      demoServer: "tummy-demo-server",
      log: "tummy-time",
      study: "tummy-study",
    });
    // The unit tests run as the app build, with no prefix.
    expect(STORAGE).toEqual(storageNames(""));
  });

  it("are all different in the preview build, so it cannot read or reset the live demo's", () => {
    const { storagePrefix } = demoBuild(PREVIEW_BASE);
    expect(storagePrefix).toBe("preview-");
    const live = Object.values(storageNames(""));
    const preview = Object.values(storageNames(storagePrefix));
    for (const name of preview) {
      expect(name.startsWith(storagePrefix)).toBe(true);
      expect(live).not.toContain(name);
    }
  });

  it("are used by every store, so none can skip the prefix", () => {
    expect(LOCAL_DB_NAME).toBe(STORAGE.log);
    expect(STUDY_DB_NAME).toBe(STORAGE.study);
    // No app file spells a stored name out itself: each comes from storage-names.ts.
    // privacy/privacy-coverage.ts is left out: it quotes the data map's row labels as text
    // ("localStorage `tummy-plan`"), to match them with the data map, and stores nothing.
    const src = import.meta.dirname;
    const skip = ["storage-names.ts", join("privacy", "privacy-coverage.ts")];
    const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter(
      (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !skip.includes(f),
    );
    const spelled = files.filter((f) =>
      /["'`]tummy-(plan|demo-server|time|study)["'`]/.test(readFileSync(join(src, f), "utf8")),
    );
    expect(spelled.map((f) => relative(src, join(src, f)))).toEqual([]);
  });
});
