import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { en } from "../strings/en";
import { stubApi } from "../test/api-stub";

// The coach's draft notice and "draft ideas" label go only once a clinician signs off the coach
// (ADR 0019).
const signOff = vi.hoisted(() => ({ approved: false }));
vi.mock("../content/word-list-signoffs", () => ({
  wordListApproved: (group: string) => group === "baby-crying" && signOff.approved,
}));

beforeEach(() => {
  localStorage.clear();
  stubApi({ signedIn: false });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  signOff.approved = false;
});

async function reachIdeas() {
  vi.useFakeTimers();
  render(
    <MemoryRouter initialEntries={["/baby-crying"]}>
      <App />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: en.babyCrying.breatheStart }));
  for (let i = 0; i < 7; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
  }
  fireEvent.click(screen.getByRole("button", { name: en.babyCrying.breatheDone }));
  expect(screen.getByRole("button", { name: en.babyCrying.ideas[0] })).toBeDefined();
}

describe("Baby crying? coach sign-off", () => {
  it("says the coach and its ideas are drafts until the coach is signed off", async () => {
    await reachIdeas();
    expect(screen.getByText(en.babyCrying.ideasDraft)).toBeDefined();
    expect(screen.getByText(en.draftLabel)).toBeDefined();
  });

  it("drops both draft labels once the coach is signed off", async () => {
    signOff.approved = true;
    await reachIdeas();
    expect(screen.queryByText(en.babyCrying.ideasDraft)).toBeNull();
    expect(screen.queryByText(en.draftLabel)).toBeNull();
  });
});
