import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SyncState } from "../../log/engine";
import { en } from "../../strings/en";
import { axeViolations } from "../../test/axe";
import { EntryDetail } from "./WhoIsLogging";

/**
 * The entry screen's status line, with the sync state held by the test, so "still loading" can be
 * checked for certain. A screen reader announces a live region when its words change, not when it
 * appears with words already in it: the region must be there, empty, before "Saved your change."
 * goes in. Made-up data only.
 */

const ENTRY_ID = "0d3e5a10-0000-4000-8000-e00000000001";
const NOT_READY: SyncState = {
  ready: false,
  entries: [],
  pending: 0,
  status: "saved",
  savedAfterWaiting: false,
  babies: [],
  babiesKnown: false,
};
const READY: SyncState = {
  ready: true,
  entries: [
    {
      id: ENTRY_ID,
      startedAt: new Date(Date.now() - 60 * 60_000).toISOString(),
      durationSeconds: 480,
      deletedAt: null,
      rev: 1,
      notSaved: false,
      caregiverId: null,
    },
  ],
  pending: 0,
  status: "saved",
  savedAfterWaiting: false,
  babies: [],
  babiesKnown: false,
};

const held = vi.hoisted(() => ({ state: null as SyncState | null, failed: false }));

vi.mock("../../log/useLogSync", () => ({
  useLogSync: () => ({ sync: null, state: held.state, failed: held.failed }),
}));
vi.mock("../../caregivers/caregivers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../caregivers/caregivers")>()),
  useCaregivers: () => ({ state: "ready", caregivers: [], byId: new Map() }),
}));

function ui() {
  return (
    <MemoryRouter
      initialEntries={[{ pathname: `/log/entries/${ENTRY_ID}`, state: { saved: true } }]}
    >
      <Routes>
        <Route path="/log/entries/:id" element={<EntryDetail />} />
      </Routes>
    </MemoryRouter>
  );
}

/** The screen's own status line: a <p>, not the spinner's status. */
function statusLine(): HTMLElement {
  const line = screen.getAllByRole("status").find((el) => el.tagName === "P");
  if (!line) throw new Error("no status line");
  return line;
}

afterEach(() => {
  cleanup();
  held.state = null;
  held.failed = false;
});

describe("the entry screen after Change a time", () => {
  it("has its status line, empty, while loading, and writes 'saved' into that same line once the entry shows", async () => {
    held.state = NOT_READY;
    const { container, rerender } = render(ui());
    const line = statusLine();
    expect(line.textContent).toBe("");
    expect(screen.getByText(en.states.loading)).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);

    held.state = READY;
    rerender(ui());
    expect(await screen.findByText(en.caregivers.entry.saved)).toBe(line);
    expect(screen.getByText("8 minutes")).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("has the status line, empty, when loading failed too", () => {
    held.state = NOT_READY;
    held.failed = true;
    render(ui());
    expect(statusLine().textContent).toBe("");
    expect(screen.getByRole("button", { name: en.states.tryAgain })).toBeDefined();
  });

  it("does not say 'saved' when the entry is gone by the time the log loads", async () => {
    held.state = NOT_READY;
    const { rerender } = render(ui());
    const line = statusLine();
    held.state = { ...READY, entries: [] };
    rerender(ui());
    expect(await screen.findByText(en.caregivers.entry.notFound)).toBeDefined();
    expect(statusLine()).toBe(line);
    expect(line.textContent).toBe("");
  });

  it("stops saying 'saved' if the entry goes after the notice showed (the server refused the change)", async () => {
    held.state = NOT_READY;
    const { rerender } = render(ui());
    const line = statusLine();
    held.state = READY;
    rerender(ui());
    expect(await screen.findByText(en.caregivers.entry.saved)).toBe(line);

    held.state = { ...READY, entries: [] };
    rerender(ui());
    expect(await screen.findByText(en.caregivers.entry.notFound)).toBeDefined();
    expect(statusLine()).toBe(line);
    expect(line.textContent).toBe("");
  });
});
