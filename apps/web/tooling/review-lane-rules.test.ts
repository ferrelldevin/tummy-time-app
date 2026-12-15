import { describe, expect, it } from "vitest";
// The rules behind scripts/review-lane.mjs (run in CI's visual review job). Tested here because
// this is the nearest vitest project that picks up tooling tests.
import { laneForChange, laneForFile, parseFileList } from "../../../scripts/review-lane-rules.mjs";

describe("the review lane for one file", () => {
  it("sends server, infra and docs changes to the automatic checks", () => {
    expect(laneForFile("modified", "apps/api/src/server.ts").lane).toBe("functional");
    expect(laneForFile("modified", "infra/deploy.sh").lane).toBe("functional");
    expect(laneForFile("added", "docs/walkthrough/33-visual-review.md").lane).toBe("functional");
  });

  it("treats a changed test as functional and a deleted test as Devin's", () => {
    expect(laneForFile("modified", "apps/web/src/App.test.tsx").lane).toBe("functional");
    expect(laneForFile("modified", "apps/web/e2e/home.spec.ts").lane).toBe("functional");
    expect(laneForFile("removed", "apps/web/src/App.test.tsx").lane).toBe("devin");
    expect(laneForFile("removed", "packages/shared/test/lesson-words.test.ts").lane).toBe("devin");
  });

  it("sends edits to the checks themselves to Devin", () => {
    for (const path of [
      ".github/workflows/ci.yml",
      "scripts/review-lane-rules.mjs",
      "scripts/review-lane.mjs",
      "scripts/check-licenses.mjs",
      "scripts/license-rules.mjs",
      "apps/web/e2e-demo/tour.spec.ts",
      "apps/web/playwright.demo.config.ts",
      "apps/web/playwright.config.ts",
      "apps/web/e2e/axe.ts",
      "apps/web/e2e/layout.ts",
      "apps/web/tooling/page-headers.ts",
      "package.json",
      "apps/web/package.json",
      ".github/CODEOWNERS",
    ]) {
      expect(laneForFile("modified", path).lane, path).toBe("devin");
    }
  });

  it("marks words, pictures, colors and the logo as taste", () => {
    for (const path of [
      "content/lessons/when-to-begin.md",
      "apps/web/src/strings/en.ts",
      "apps/web/src/styles.css",
      "apps/web/src/design/tokens.css",
      "apps/web/public/media/scenes/calm-960.webp",
      "apps/web/public/icons/icon.svg",
      "apps/web/src/components/BrandMark.tsx",
      "apps/web/src/components/scenePhotos.ts",
      "packages/shared/src/safety-basics.ts",
    ]) {
      expect(laneForFile("modified", path).lane, path).toBe("taste");
    }
  });

  it("marks a new screen as taste but an edited screen as visual", () => {
    expect(laneForFile("added", "apps/web/src/pages/NewScreen.tsx").lane).toBe("taste");
    expect(laneForFile("modified", "apps/web/src/pages/Home.tsx").lane).toBe("visual");
    expect(laneForFile("added", "apps/web/src/pages/NewScreen.test.tsx").lane).toBe("functional");
  });

  it("marks other screen code as visual", () => {
    expect(laneForFile("modified", "apps/web/src/components/Button.tsx").lane).toBe("visual");
    expect(laneForFile("modified", "packages/shared/src/logs.ts").lane).toBe("visual");
    expect(laneForFile("modified", "scripts/build-demo.mjs").lane).toBe("visual");
    expect(laneForFile("modified", "pnpm-lock.yaml").lane).toBe("visual");
  });
});

describe("the review lane for a whole change", () => {
  it("takes the highest lane of its files and says why", () => {
    const result = laneForChange([
      { status: "modified", path: "apps/api/src/server.ts" },
      { status: "modified", path: "apps/web/src/components/Button.tsx" },
      { status: "modified", path: "content/lessons/when-to-begin.md" },
    ]);
    expect(result.lane).toBe("taste");
    expect(result.upload).toBe(true);
    expect(result.reasons).toEqual(["taste (content/lessons/when-to-begin.md)"]);
  });

  it("uploads nothing for a functional change or an empty list", () => {
    expect(laneForChange([{ status: "modified", path: "docs/runbook.md" }])).toMatchObject({
      lane: "functional",
      upload: false,
    });
    expect(laneForChange([])).toMatchObject({ lane: "functional", upload: false });
  });

  it("lets a check edit outrank everything else", () => {
    const result = laneForChange([
      { status: "modified", path: "content/lessons/when-to-begin.md" },
      { status: "modified", path: ".github/workflows/ci.yml" },
    ]);
    expect(result.lane).toBe("devin");
  });
});

describe("reading GitHub's file list", () => {
  it("reads status and path, skipping blank lines", () => {
    expect(parseFileList("modified\tapps/web/src/App.tsx\n\nremoved\tdocs/old.md\n")).toEqual([
      { status: "modified", path: "apps/web/src/App.tsx" },
      { status: "removed", path: "docs/old.md" },
    ]);
  });
});
