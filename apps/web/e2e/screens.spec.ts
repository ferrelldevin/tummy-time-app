import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { axeViolations } from "./axe";
import { doubleTextSize, sidewaysOverflow, tapBox } from "./layout";
import { draftBoxes, expectDraftTag } from "./draft-tag";
import { openTheTimer } from "./timer-helpers";

// draft: "label" for a safety screen that keeps its own draft label, "tag" for a lesson screen,
// which shows no draft box but marks each draft lesson with the small Draft tag and has the Draft
// badge at its foot, false for neither.
const screens: { path: string; title: string; draft: "label" | "tag" | false }[] = [
  // Signed out, Start tummy time is a timer that saves nothing (client demo round). The
  // signed-in screen, which saves, is checked in log.spec.ts.
  { path: "/start-tummy-time", title: "Start tummy time", draft: false },
  { path: "/baby-crying", title: "Baby crying? Try this", draft: "label" },
  { path: "/when-to-call", title: "When to call", draft: "label" },
  { path: "/lessons", title: "Lessons", draft: "tag" },
  { path: "/lessons/why-tummy-time", title: "Why Tummy Time Matters", draft: "tag" },
  // The Log needs sign-in (Block 4). Signed out, it shows the Welcome screen. The signed-in Log
  // is checked in account.spec.ts.
  { path: "/log", title: "Welcome", draft: false },
  { path: "/welcome", title: "Welcome", draft: false },
  { path: "/sign-in", title: "Sign in", draft: false },
  { path: "/sign-in/family-code", title: "Sign in with a family code", draft: false },
  { path: "/create-family", title: "Create a family", draft: false },
  { path: "/forgot-password", title: "Forgot your password?", draft: false },
  { path: "/reset-password", title: "This link does not work", draft: false },
  { path: "/create-account", title: "Start without an email", draft: false },
  { path: "/signed-out", title: "Signed out", draft: false },
  { path: "/no-such-page", title: "Page not found", draft: false },
];

for (const { path, title, draft } of screens) {
  test(`${path} (${title}) has its heading and no accessibility violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page).toHaveTitle(`${title} | TeleTummy`);
    // The Draft badge is never in the header. It sits at the foot of Home (home.spec.ts) and of
    // the screens that show Draft tags, where it opens the full sentence the tags show one word of.
    const badge = page.getByRole("button", { name: "About this draft" });
    await expect(
      page.getByRole("banner").getByRole("button", { name: "About this draft" }),
    ).toHaveCount(0);
    if (draft === "tag") {
      await expect(
        page.locator("main .page-draft").getByRole("button", { name: "About this draft" }),
      ).toHaveCount(1);
      await badge.click();
      await expect(page.getByRole("dialog", { name: "About this draft" })).toContainText(
        "Draft. Not yet reviewed by a clinician.",
      );
      await page.keyboard.press("Escape");
    } else {
      await expect(badge).toHaveCount(0);
    }
    if (draft === "label") {
      await expect(page.getByText("Draft. Not yet reviewed by a clinician.")).toBeVisible();
    }
    if (draft === "tag") {
      await expect(draftBoxes(page)).toHaveCount(0);
      // Opened straight from its address, a lesson still says it is a draft (CLAUDE.md): "Draft"
      // on screen, the whole label to screen readers.
      await expectDraftTag(page.locator("main .tag--draft").first());
    }
    if (path === "/lessons") {
      await expectDraftTag(page.locator(".lesson-rows .tag--draft").first());
    }
    expect(await axeViolations(page)).toEqual([]);
  });
}

test("Home action buttons lead to their screens", async ({ page }) => {
  await page.goto("/");
  // After the first lesson the timer is open (ADR 0024); before it, see timer-lock.test.tsx.
  await openTheTimer(page);
  // Signed out, Start tummy time opens the timer, not a sign-in wall. It saves nothing.
  // The lead pill: Today's play button has the same name, so the locator looks in the lead.
  await page.locator(".home-lead").getByRole("link", { name: "Start tummy time" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Start tummy time" })).toBeFocused();
  await expect(
    page.getByText("You are not signed in, so this time will not be saved."),
  ).toBeVisible();
  await page.goBack();
  await page.getByRole("link", { name: "Baby crying? Try this" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Baby crying? Try this" }),
  ).toBeFocused();
});

for (const path of [
  "/",
  "/start-tummy-time",
  "/baby-crying",
  "/when-to-call",
  "/lessons",
  "/lessons/why-tummy-time",
  "/log",
]) {
  test(`${path} holds at 320 px wide with no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(path);
    const h1 = page.getByRole("heading", { level: 1 });
    // Home's h1 is screen-reader only (the header shows the name); every other screen draws it.
    await (path === "/" ? expect(h1).toBeAttached() : expect(h1).toBeVisible());
    const overflow = await sidewaysOverflow(page);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(await axeViolations(page)).toEqual([]);
  });
}

test("every link and button is at least 44 by 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/", "/when-to-call", "/lessons", "/lessons/why-tummy-time"]) {
    await page.goto(path);
    const targets = page.locator("a:visible, button:visible");
    const count = await targets.count();
    expect(count).toBeGreaterThan(4);
    for (let i = 0; i < count; i++) {
      // The area a finger can press, a button's tap layer included (layout.ts, pressBox).
      const box = await tapBox(targets.nth(i));
      const name = await targets.nth(i).innerText();
      expect(box.width, `${path}: ${name} width`).toBeGreaterThanOrEqual(44);
      expect(box.height, `${path}: ${name} height`).toBeGreaterThanOrEqual(44);
    }
  }
});

test("the page holds at 200% text size with no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await doubleTextSize(page);
  const overflow = await sidewaysOverflow(page);
  expect(overflow).toBeLessThanOrEqual(0);
  await expect(page.getByRole("banner").getByRole("link", { name: /^Worried\?/ })).toBeVisible();
});

test("the style guide is not part of the production build", async ({ page }) => {
  await page.goto("/styleguide");
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await expect(page.getByText("Style guide (development only)")).toHaveCount(0);
});

// Proof that "a new lesson appears by adding one file, with no code change": the screen is
// compared with whatever files are in content/lessons when the test runs. The app finds the
// files with a glob at build time, so a file added to the folder changes this list by itself.
test("the lessons list shows exactly the files in content/lessons", async ({ page }) => {
  const dir = resolve(import.meta.dirname, "../../../content/lessons");
  const titles = readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => /^title:\s*(.+)$/m.exec(readFileSync(resolve(dir, f), "utf8"))?.[1]?.trim());
  expect(titles.length).toBeGreaterThan(0);
  await page.goto("/lessons");
  // Open lessons are links; locked ones (ADR 0013) are listed too, as plain rows.
  const links = page.locator(".lesson-rows .lesson-row__title");
  await expect(links).toHaveCount(titles.length);
  expect((await links.allInnerTexts()).sort()).toEqual([...titles].sort());
});

test("the emergency line shows on When to call and the screen opens in one tap from a lesson", async ({
  page,
}) => {
  await page.goto("/lessons/why-tummy-time");
  await page
    .getByRole("banner")
    .getByRole("link", { name: /^Worried\?/ })
    .click();
  await expect(page.getByTestId("emergency-line")).toHaveText(
    "Trouble breathing or turning blue: call 911.",
  );
});

test("an unknown lesson shows page not found", async ({ page }) => {
  await page.goto("/lessons/no-such-lesson");
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);
});

// Research events (Block 10): with the study off, which is the default and the only setting
// before the IRB approves, the screens that record events send nothing to /api/study and make
// no study outbox on the phone. (Saving a tummy time is checked in log.spec.ts.)
async function expectNoStudyData(page: Page, studyRequests: string[]): Promise<void> {
  await page.waitForTimeout(500);
  expect(studyRequests).toEqual([]);
  const databases = await page.evaluate(async () =>
    (await indexedDB.databases()).map((d) => d.name),
  );
  expect(databases).not.toContain("tummy-study");
}

function watchStudyRequests(page: Page): string[] {
  const studyRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/study")) studyRequests.push(request.url());
  });
  return studyRequests;
}

test("a whole guided lesson sends no research data while the study is off", async ({ page }) => {
  const studyRequests = watchStudyRequests(page);
  await page.goto("/lessons/what-counts-as-tummy-time");
  await page.getByRole("button", { name: "Let's go" }).click();
  await page.getByRole("button", { name: "Let's practice" }).click();
  for (;;) {
    await page.getByRole("radio").first().check();
    const more = page.getByRole("button", { name: "Next picture" });
    if ((await more.count()) === 0) break;
    await more.click();
  }
  await page.getByRole("button", { name: "Keep going" }).click();
  await page.getByRole("button", { name: "Got it" }).click();
  await page.getByRole("button", { name: "I'll do that later" }).click();
  await page.getByRole("button", { name: "Finish" }).click();
  await expectNoStudyData(page, studyRequests);
});

test("a guided lesson's steps and quick check screens send no research data while off", async ({
  page,
}) => {
  // Why Tummy Time Matters moved from one scrolling page to one screen at a time (ADR 0017):
  // its quick check is now a screen of its own, recorded by place (check-1) when the study is on.
  const studyRequests = watchStudyRequests(page);
  await page.goto("/lessons/why-tummy-time");
  await page.getByRole("button", { name: "Let's go" }).click();
  while ((await page.getByRole("heading", { level: 2, name: "Quick check" }).count()) === 0) {
    await page.getByRole("button", { name: "Next", exact: true }).click();
  }
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("Done. Nice work.")).toBeVisible();
  await expectNoStudyData(page, studyRequests);
});

test("a scrolling lesson's quick check and Mark as done send no research data while off", async ({
  page,
}) => {
  // A lesson that still scrolls (not on the demo path, so not moved to screens by ADR 0017).
  const studyRequests = watchStudyRequests(page);
  await page.goto("/lessons/first-tries");
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Mark as done" }).click();
  await expectNoStudyData(page, studyRequests);
});

test("Getting started sends no research data while the study is off", async ({ page }) => {
  const studyRequests = watchStudyRequests(page);
  await page.goto("/getting-started");
  for (;;) {
    await page.locator("input[type=radio], input[type=checkbox]").first().check();
    const finish = page.getByRole("button", { name: "See my plan" });
    if ((await finish.count()) > 0) {
      await finish.click();
      break;
    }
    await page.getByRole("button", { name: "Next" }).click();
  }
  await expect(page).toHaveURL(/your-plan/);
  await expectNoStudyData(page, studyRequests);
});
