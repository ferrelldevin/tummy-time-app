import type { SafetyCard } from "@tummy/shared";
import { EMERGENCY_LINE } from "@tummy/shared";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { en } from "../strings/en";
import { axeViolations } from "../test/axe";
import { WhenToCall } from "./WhenToCall";

afterEach(cleanup);

const placeholderCard: SafetyCard = {
  emergencyLine: EMERGENCY_LINE,
  callToday: ["Sample item one.", "Sample item two."],
  status: "placeholder",
};
const approvedCard: SafetyCard = {
  ...placeholderCard,
  status: "approved",
  approvedBy: "Sample Clinician",
  approvedOn: "2000-01-01",
};

const show = (card: SafetyCard | null) =>
  render(
    <MemoryRouter>
      <WhenToCall card={card} />
    </MemoryRouter>,
  );

// The safety card keeps its own tests (CLAUDE.md, "Always").
describe("When to call: emergency line", () => {
  it("is exactly the fixed sentence", () => {
    expect(en.whenToCall.emergencyLine).toBe("Trouble breathing or turning blue: call 911.");
  });

  it("shows on a placeholder card", () => {
    show(placeholderCard);
    expect(screen.getByText("Trouble breathing or turning blue: call 911.")).toBeDefined();
  });

  it("shows on an approved card", () => {
    show(approvedCard);
    expect(screen.getByText("Trouble breathing or turning blue: call 911.")).toBeDefined();
  });

  it("still shows when the content file could not be read", () => {
    show(null);
    expect(screen.getByText("Trouble breathing or turning blue: call 911.")).toBeDefined();
    expect(screen.getByText(en.whenToCall.problem, { exact: false })).toBeDefined();
  });

  it("shows the fixed text even if a card carries different words", () => {
    show({ ...placeholderCard, emergencyLine: "Call later." } as unknown as SafetyCard);
    expect(screen.getByText("Trouble breathing or turning blue: call 911.")).toBeDefined();
    expect(screen.queryByText("Call later.")).toBeNull();
  });

  it("appears before the call today items", () => {
    show(placeholderCard);
    const line = screen.getByText(EMERGENCY_LINE);
    const item = screen.getByText("Sample item one.");
    expect(line.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

// One tap to dial 911 from the card. A real tel: link, so every phone knows what to do with it.
describe("When to call: tap to call 911", () => {
  it.each([
    ["placeholder", placeholderCard],
    ["approved", approvedCard],
    ["unreadable", null],
  ] as const)("is a link to tel:911 named Call 911 (%s)", (_name, card) => {
    show(card);
    const link = screen.getByRole("link", { name: /call 911/i });
    expect(link.tagName).toBe("A");
    expect(link.getAttribute("href")).toBe("tel:911");
    expect(link.textContent).toBe("Call 911");
  });

  it("can be reached with the keyboard", () => {
    show(placeholderCard);
    const link = screen.getByRole("link", { name: /call 911/i });
    expect(link.getAttribute("tabindex")).toBeNull();
    expect(link.hasAttribute("aria-hidden")).toBe(false);
    link.focus();
    expect(document.activeElement).toBe(link);
  });

  it("uses the catalog words, which repeat the end of the fixed line", () => {
    expect(en.whenToCall.call911).toBe("Call 911");
    expect(EMERGENCY_LINE.toLowerCase().endsWith(`${en.whenToCall.call911.toLowerCase()}.`)).toBe(
      true,
    );
  });

  it("does not change the fixed line, and sits right under it", () => {
    show(placeholderCard);
    const line = screen.getByTestId("emergency-line");
    expect(line.textContent).toBe(EMERGENCY_LINE);
    const link = screen.getByRole("link", { name: /call 911/i });
    expect(line.nextElementSibling).toBe(link);
    const item = screen.getByText("Sample item one.");
    expect(link.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("is the only link to a phone number on the screen", () => {
    const { container } = show(placeholderCard);
    expect(container.querySelectorAll('a[href^="tel:"]')).toHaveLength(1);
  });
});

describe("When to call: card", () => {
  it("shows the draft banner for a placeholder card", () => {
    show(placeholderCard);
    expect(screen.getByText(en.draftLabel, { exact: false })).toBeDefined();
  });

  it("hides the draft banner once approved", () => {
    show(approvedCard);
    expect(screen.queryByText(en.draftLabel, { exact: false })).toBeNull();
  });

  it("lists the call today items, the care team line and the not-advice note", () => {
    show(placeholderCard);
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(
      placeholderCard.callToday,
    );
    expect(screen.getByText("Talk to your baby's care team.")).toBeDefined();
    expect(
      screen.getByText("This app does not replace advice from your baby's care team."),
    ).toBeDefined();
  });

  it.each([
    ["placeholder", placeholderCard],
    ["approved", approvedCard],
    ["unreadable", null],
  ] as const)("has no axe violations (%s)", async (_name, card) => {
    const { container } = show(card);
    expect(await axeViolations(container)).toEqual([]);
  });
});
