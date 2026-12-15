import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { stubApi } from "./test/api-stub";
import { axeViolations } from "./test/axe";
import { en } from "./strings/en";

// Pretend the build was made with SITE_BANNER=test: the real component, forced on. The draft part
// still comes from the real lesson files, as on a real test site.
vi.mock("./components/SiteNotice", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./components/SiteNotice")>();
  return {
    ...actual,
    SiteNotice: (props: { draftLessons: boolean }) => <actual.SiteNotice {...props} testSite />,
  };
});

beforeEach(() => {
  stubApi({ signedIn: true });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe("the test-site notice on a test site", () => {
  it.each([
    // Home: every lesson file is still a placeholder, so the same notice says they are drafts.
    ["/", en.home.title, true],
    // About: its own card already says everything is a draft, so the notice does not say it too.
    ["/about", en.about.title, false],
  ])(
    "shows once on %s (draft-lessons line: %s), and the page has no axe violations",
    async (path, title, draftLine) => {
      const { container } = renderAt(path);
      await screen.findByRole("heading", { level: 1, name: title });
      expect(await screen.findByText(en.testSiteBanner)).toBeDefined();
      expect(screen.getAllByText(en.testSiteBanner)).toHaveLength(1);
      expect(screen.queryAllByText(en.draftLessonsNotice)).toHaveLength(draftLine ? 1 : 0);
      // It sits inside the page, not in a strip above the header.
      expect(screen.getByRole("main").textContent).toContain(en.testSiteBanner);
      expect(await axeViolations(container)).toEqual([]);
    },
  );

  it.each([
    "/when-to-call",
    "/baby-crying",
    "/lessons",
    "/lessons/why-tummy-time",
    "/lessons/on-your-chest",
    "/start-tummy-time",
    "/privacy",
    "/no-such-page",
  ])("is not on %s, and the page has no axe violations", async (path) => {
    // Load the lesson files first, so a notice on this screen would have had time to come in.
    await import("./pages/ContentRoutes");
    const { container } = renderAt(path);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByText(en.testSiteBanner)).toBeNull();
    expect(screen.queryByText(en.draftLessonsNotice)).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
    // Checked again after the axe run, which gave anything lazy time to arrive.
    expect(screen.queryByText(en.testSiteBanner)).toBeNull();
  });
});
