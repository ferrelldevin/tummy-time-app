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
  // Since Dec 30 the header row is the logo, "Worried?" and the round button; the badge sits at
  // the foot of Home (and About keeps its own draft section).
  it("on Home sits at the foot, not in the header, opens with both lines, and passes axe", async () => {
    const { container } = renderAt("/");
    await screen.findByRole("heading", { level: 1, name: en.home.title });
    // Every lesson file is still a placeholder, so the badge says Draft.
    const button = await screen.findByRole("button", { name: en.draftBadge.label });
    expect(screen.getByRole("banner").contains(button)).toBe(false);
    expect(button.closest(".home-draft")).not.toBeNull();
    // No notice in the page body, outside the badge's popover.
    expect(screen.queryByText(en.testSiteBanner)).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(button);
    const panel = screen.getByRole("dialog", { name: en.draftBadge.label });
    expect(panel.textContent).toContain(en.testSiteBanner);
    expect(panel.textContent).toContain(en.draftLabel);
    expect(screen.getAllByText(en.testSiteBanner)).toHaveLength(1);
    expect(await axeViolations(container)).toEqual([]);
  });

  it.each([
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
    "on %s is not in the header, puts no notice in the page, and passes axe",
    async (path, title) => {
      const { container } = renderAt(path);
      await screen.findByRole("heading", { level: 1, ...(title ? { name: title } : {}) });
      const banner = screen.getByRole("banner");
      expect(banner.querySelector(".draft-badge")).toBeNull();
      expect(screen.queryByText(en.testSiteBanner)).toBeNull();
      expect(await axeViolations(container)).toEqual([]);
    },
  );
});
