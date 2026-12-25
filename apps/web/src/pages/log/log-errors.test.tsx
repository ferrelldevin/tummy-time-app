import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../../App";
import { LOCAL_DB_NAME, startLogSync, wipeLocalData } from "../../log/local-data";
import { en } from "../../strings/en";
import { stubApi } from "../../test/api-stub";
import { axeViolations } from "../../test/axe";

/**
 * The log screens when this phone's copy of the log fails (web correctness audit, M5 and L2):
 * the copy cannot open at all, or a Delete or Undo cannot be saved. Each one must say so, never
 * spin for ever or do nothing. Kept apart from log.test.tsx, which other open work changes.
 */

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await wipeLocalData();
  vi.unstubAllGlobals();
});

/** The browser refuses to open the log's database (storage blocked, a full disk). */
function logDatabaseWillNotOpen(): void {
  const open = indexedDB.open.bind(indexedDB);
  vi.spyOn(indexedDB, "open").mockImplementation((name: string, version?: number) => {
    if (name === LOCAL_DB_NAME) throw new DOMException("Storage is blocked.", "InvalidStateError");
    return open(name, version);
  });
}

async function addEntry(minutesAgo: number, durationSeconds: number) {
  const sync = await startLogSync();
  return sync.add({
    startedAt: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    durationSeconds,
  });
}

describe("the copy of the log cannot open (M5)", () => {
  it("the Log screen shows the error with Try again, not Loading for ever", async () => {
    stubApi({ signedIn: true });
    logDatabaseWillNotOpen();
    const { container } = renderAt("/log");
    expect(await screen.findByText(en.states.errorTitle)).toBeDefined();
    expect(screen.getByRole("button", { name: en.states.tryAgain })).toBeDefined();
    expect(screen.queryByText(en.states.loading)).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("Home's Today line says it could not open, not Loading for ever", async () => {
    stubApi({ signedIn: true });
    logDatabaseWillNotOpen();
    const { container } = renderAt("/");
    expect(await screen.findByText(en.home.todayFailed)).toBeDefined();
    expect(screen.queryByText(en.states.loading)).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Delete and Undo that cannot be saved (L2)", () => {
  it("a Delete that fails says so", async () => {
    stubApi({ signedIn: true });
    await addEntry(30, 300);
    const { container } = renderAt("/log");
    const del = await screen.findByRole("button", { name: /^Delete/ });
    // Sync has stopped under the screen (another tab, or the browser closed the database).
    (await startLogSync()).stop();
    fireEvent.click(del);
    // Said in the log's live region, so a screen reader hears it.
    const said = await screen.findByText(en.log.deleteFailed);
    expect(said.getAttribute("role")).toBe("status");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("an Undo that fails says so, and keeps Undo to try again", async () => {
    stubApi({ signedIn: true });
    await addEntry(30, 300);
    renderAt("/log");
    fireEvent.click(await screen.findByRole("button", { name: /^Delete/ }));
    const undo = await screen.findByRole("button", { name: en.log.undo });
    (await startLogSync()).stop();
    fireEvent.click(undo);
    expect(await screen.findByText(en.log.putBackFailed)).toBeDefined();
    expect(screen.getByRole("button", { name: en.log.undo })).toBeDefined();
  });
});
