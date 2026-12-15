import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { stubApi } from "./test/api-stub";
import { axeViolations } from "./test/axe";
import { en } from "./strings/en";

// Pretend the build was made with SITE_BANNER=test: the real component, forced on. The draft part
// still comes from the real lesson files, as on a real test site.
vi.mock("./components/DraftBadge", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./components/DraftBadge")>();
  return {
    ...actual,
    DraftBadge: (props: { draft: boolean }) => <actual.DraftBadge {...props} testSite />,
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

describe("the Draft badge on a test site", () => {
  it.each([
    ["/", en.home.title],
    ["/about", en.about.title],
    ["/when-to-call", "When to call"],
    ["/baby-crying", en.babyCrying.title],
    ["/lessons", en.lessons.title],
    ["/lessons/why-tummy-time", "Why Tummy Time Matters"],
    ["/lessons/on-your-chest", undefined],
    ["/start-tummy-time", undefined],
    ["/privacy", undefined],
    ["/no-such-page", undefined],
  ])(
    "on %s sits in the header, not in the page, opens with both lines, and passes axe",
    async (path, title) => {
      const { container } = renderAt(path);
      await screen.findByRole("heading", { level: 1, ...(title ? { name: title } : {}) });
      // Every lesson file is still a placeholder, so the badge says Draft.
      const button = await screen.findByRole("button", { name: en.draftBadge.label });
      expect(screen.getByRole("banner").contains(button)).toBe(true);
      // No notice in the page body any more, on any screen.
      expect(screen.getByRole("main").textContent).not.toContain(en.testSiteBanner);
      expect(screen.queryByText(en.testSiteBanner)).toBeNull();
      expect(await axeViolations(container)).toEqual([]);
      fireEvent.click(button);
      const panel = screen.getByRole("dialog", { name: en.draftBadge.label });
      expect(panel.textContent).toContain(en.testSiteBanner);
      expect(panel.textContent).toContain(en.draftLabel);
      expect(screen.getAllByText(en.testSiteBanner)).toHaveLength(1);
      expect(await axeViolations(container)).toEqual([]);
    },
  );
});
