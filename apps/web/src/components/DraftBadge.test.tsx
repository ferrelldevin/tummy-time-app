import type { Lesson } from "@tummy/shared";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axeViolations } from "../test/axe";
import { en } from "../strings/en";
import { DraftBadge, hasDraftLessons, isTestSite } from "./DraftBadge";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderBadge(props: { testSite?: boolean; draft: boolean }) {
  return render(
    <MemoryRouter>
      <p>
        <a href="#elsewhere">Something else on the page</a>
      </p>
      <p>Plain words on the page</p>
      {/* Stands in for .app-scroll: Chrome focuses a scrolling area that is tapped. */}
      <div data-testid="scroller" tabIndex={-1}>
        Scrolling area
      </div>
      <label>
        Sample field <input type="text" />
      </label>
      <Routes>
        <Route path="/" element={<DraftBadge {...props} />} />
        <Route path="/about" element={<h1>About page</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

const badge = (name: string = en.draftBadge.label) => screen.getByRole("button", { name });
const popover = () => screen.queryByRole("dialog");

describe("DraftBadge", () => {
  it("is a real button with its name, closed at first, with nothing of the popover in the page", () => {
    renderBadge({ testSite: false, draft: true });
    const button = badge();
    expect(button.tagName).toBe("BUTTON");
    expect(button.getAttribute("type")).toBe("button");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.getAttribute("aria-haspopup")).toBe("dialog");
    expect(button.hasAttribute("aria-controls")).toBe(false);
    // The word on the badge is part of its name (WCAG 2.5.3, label in name).
    expect(button.textContent).toBe(en.draftBadge.word);
    expect(en.draftBadge.label.toLowerCase()).toContain(en.draftBadge.word.toLowerCase());
    expect(popover()).toBeNull();
    expect(screen.queryByText(en.draftLabel)).toBeNull();
  });

  it("opens on a tap: aria-expanded, aria-controls on the popover, focus moves in", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    const panel = screen.getByRole("dialog", { name: en.draftBadge.label });
    expect(badge().getAttribute("aria-expanded")).toBe("true");
    expect(badge().getAttribute("aria-controls")).toBe(panel.id);
    expect(document.activeElement).toBe(panel);
  });

  it("holds the draft line, no test-site line on the real site, and both links", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    const panel = screen.getByRole("dialog");
    expect(en.draftLabel).toBe("Draft. Not yet reviewed by a clinician.");
    expect(panel.textContent).toContain(en.draftLabel);
    expect(panel.textContent).not.toContain(en.testSiteBanner);
    expect(screen.getByRole("link", { name: en.about.link }).getAttribute("href")).toBe("/about");
    expect(screen.getByRole("link", { name: en.home.addToHomeScreen }).getAttribute("href")).toBe(
      "/add-to-home-screen",
    );
  });

  it("holds both lines on a test site with draft lessons", () => {
    expect(en.testSiteBanner).toBe("Test site. Sample data.");
    renderBadge({ testSite: true, draft: true });
    fireEvent.click(badge());
    const text = screen.getByRole("dialog").textContent;
    expect(text).toContain(en.testSiteBanner);
    expect(text).toContain(en.draftLabel);
  });

  it("on a test site with nothing in draft, says Test site and only the test-site line", () => {
    renderBadge({ testSite: true, draft: false });
    const button = badge(en.draftBadge.testLabel);
    expect(button.textContent).toBe(en.draftBadge.testWord);
    fireEvent.click(button);
    const text = screen.getByRole("dialog", { name: en.draftBadge.testLabel }).textContent;
    expect(text).toContain(en.testSiteBanner);
    expect(text).not.toContain(en.draftLabel);
  });

  it("closes on Escape and gives focus back to the badge", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(popover()).toBeNull();
    expect(badge().getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(badge());
  });

  it("closes from its own close button (no Escape key on a phone screen reader), focus back", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    fireEvent.click(screen.getByRole("button", { name: en.draftBadge.close }));
    expect(popover()).toBeNull();
    expect(document.activeElement).toBe(badge());
  });

  it("closes when the badge is pressed again, focus on the badge", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    fireEvent.click(badge());
    expect(popover()).toBeNull();
    expect(document.activeElement).toBe(badge());
  });

  it("closes on a tap outside and leaves focus alone; a tap inside keeps it open", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    fireEvent.pointerDown(screen.getByRole("dialog"));
    expect(popover()).not.toBeNull();
    fireEvent.pointerDown(screen.getByText("Something else on the page"));
    expect(popover()).toBeNull();
  });

  // A tap on plain page would leave focus on <body> (the popover that held it is gone), so a
  // keyboard or switch user would start again from the top of the page.
  it("after a tap outside on plain page, focus goes back to the badge", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    expect(popover()?.contains(document.activeElement)).toBe(true);
    const plain = screen.getByText("Plain words on the page");
    fireEvent.pointerDown(plain);
    expect(popover()).toBeNull();
    fireEvent.click(plain);
    expect(document.activeElement).toBe(badge());
  });

  // In Chrome a tap on plain page can focus the scrolling area it lands in (a scroller is
  // focusable there), not <body>. That is still not a control, so focus goes back to the badge.
  it("after a tap outside that focuses the page's scrolling area, focus goes back to the badge", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    const scroller = screen.getByTestId("scroller");
    fireEvent.pointerDown(scroller);
    act(() => {
      scroller.focus();
    });
    fireEvent.click(scroller);
    expect(document.activeElement).toBe(badge());
  });

  it("after a tap outside on something that takes focus, focus stays there", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    const field = screen.getByRole("textbox", { name: "Sample field" });
    fireEvent.pointerDown(field);
    act(() => {
      field.focus();
    });
    fireEvent.click(field);
    expect(popover()).toBeNull();
    expect(document.activeElement).toBe(field);
  });

  // The header does not stick: a plain focus() on the badge would scroll the page back to the top
  // when the person had scrolled down and then tapped.
  it("puts focus back on the badge without scrolling the page", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    const focus = vi.spyOn(badge(), "focus");
    const plain = screen.getByText("Plain words on the page");
    fireEvent.pointerDown(plain);
    fireEvent.click(plain);
    expect(focus).toHaveBeenCalledTimes(1);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  // A touch that becomes a scroll fires pointercancel and no click. The popover closed at the
  // touch and took focus with it, so focus would be left on <body>. It was not a tap on anything,
  // so nothing else wants focus: it goes back to the badge, without scrolling (preventScroll), so
  // the page is not pulled back up to the header. Nothing more happens later.
  it("a tap outside that turns into a scroll (pointercancel) puts focus back on the badge, no jump", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    const focus = vi.spyOn(badge(), "focus");
    const plain = screen.getByText("Plain words on the page");
    fireEvent.pointerDown(plain);
    fireEvent.pointerCancel(plain);
    expect(popover()).toBeNull();
    expect(document.activeElement).toBe(badge());
    expect(focus).toHaveBeenCalledTimes(1);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    fireEvent.click(plain);
    expect(focus).toHaveBeenCalledTimes(1);
  });

  // pointercancel only puts focus back when focus was in the popover at the touch (the popover
  // took it away). With the popover open but focus outside it (here on the badge, which keeps the
  // popover open), the touch closes the popover and a scroll must not move focus at all.
  it("a scroll (pointercancel) with focus outside the open popover moves no focus", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    act(() => {
      badge().focus();
    });
    expect(popover()).not.toBeNull();
    const focus = vi.spyOn(badge(), "focus");
    const plain = screen.getByText("Plain words on the page");
    fireEvent.pointerDown(plain);
    fireEvent.pointerCancel(plain);
    expect(popover()).toBeNull();
    fireEvent.click(plain);
    expect(focus).not.toHaveBeenCalled();
  });

  // Safari does not focus a link or button that is tapped, so focus is on <body> after the tap.
  // The tap still landed on a control, so the badge must not take focus from it.
  it("after a tap outside on a link that does not take focus (Safari), the badge leaves it", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    const link = screen.getByText("Something else on the page");
    fireEvent.pointerDown(link);
    fireEvent.click(link);
    expect(popover()).toBeNull();
    expect(document.activeElement).not.toBe(badge());
  });

  it("after a tap outside on a field's label, the badge leaves focus to the field", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    const label = screen.getByText("Sample field");
    fireEvent.pointerDown(label);
    fireEvent.click(label);
    expect(document.activeElement).not.toBe(badge());
  });

  it("a dragged-off tap with no click gives up at the next press, and moves no focus later", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    const plain = screen.getByText("Plain words on the page");
    fireEvent.pointerDown(plain);
    fireEvent.pointerDown(plain);
    fireEvent.click(plain);
    expect(document.activeElement).toBe(document.body);
  });

  it("closes when focus moves out of it (Tab past the last link)", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    act(() => {
      screen.getByText("Something else on the page").focus();
    });
    expect(popover()).toBeNull();
  });

  it("closes when a link in it opens another screen", () => {
    renderBadge({ testSite: false, draft: true });
    fireEvent.click(badge());
    fireEvent.click(screen.getByRole("link", { name: en.about.link }));
    expect(screen.getByRole("heading", { name: "About page" })).toBeDefined();
    expect(popover()).toBeNull();
  });

  it("draws nothing on the real site once nothing is a draft", () => {
    renderBadge({ testSite: false, draft: false });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("is not a test site in a normal build (SITE_BANNER not set when the tests run)", () => {
    renderBadge({ draft: false });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("only the value test turns the test-site words on", () => {
    expect(isTestSite("test")).toBe(true);
    for (const value of ["", "off", "true", "1", "Test"]) {
      expect(isTestSite(value)).toBe(false);
    }
  });

  it("counts a lesson as a draft only while its status is placeholder", () => {
    const draft = { status: "placeholder" } as Lesson;
    const approved = { status: "approved" } as Lesson;
    expect(hasDraftLessons([approved, draft])).toBe(true);
    expect(hasDraftLessons([approved, approved])).toBe(false);
    expect(hasDraftLessons([])).toBe(false);
  });

  it.each([
    [true, true],
    [true, false],
    [false, true],
  ])("has no axe violations closed and open (test site %s, draft %s)", async (testSite, draft) => {
    const { container } = renderBadge({ testSite, draft });
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button"));
    expect(await axeViolations(container)).toEqual([]);
  });
});
