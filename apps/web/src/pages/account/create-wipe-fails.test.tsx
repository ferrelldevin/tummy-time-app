import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../../App";
import { en } from "../../strings/en";
import { ownerMe, stubApi } from "../../test/api-stub";
import { axeViolations } from "../../test/axe";

/**
 * Making a family or an account deletes any copy of the log left on this phone first. When the
 * browser refuses that delete (some private modes, a storage fault), the server has already
 * signed the phone in, so the screen must still finish (web correctness audit, L1). Sign in and
 * owner sign-in have the same gap; other open work changes those screens, so they wait.
 */

const a = en.account;
const GOOD_PASSWORD = "green boats sing at noon";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

function field(name: string): HTMLInputElement {
  return screen.getByLabelText(name, { selector: "input" });
}

/** The browser refuses to delete IndexedDB databases from now on. */
function deletesFail(): void {
  vi.spyOn(indexedDB, "deleteDatabase").mockImplementation(() => {
    const request = {} as IDBOpenDBRequest;
    setTimeout(() => {
      request.onerror?.call(request, new Event("error"));
    }, 0);
    return request;
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the delete before a new family or account fails", () => {
  it("Create a family still finishes and offers the next step", async () => {
    stubApi({
      me: ownerMe,
      replies: {
        "POST /api/auth/owner/sign-up": [{ status: 201, body: { familyCode: "ABCD EFGH JKMN" } }],
      },
    });
    const { container } = renderAt("/create-family");
    await screen.findByRole("heading", { level: 1, name: a.createFamily.title });
    fireEvent.change(field(a.createFamily.emailLabel), { target: { value: "sam@example.test" } });
    fireEvent.change(field(a.createFamily.passwordLabel), { target: { value: GOOD_PASSWORD } });
    fireEvent.change(field(a.createFamily.confirmLabel), { target: { value: GOOD_PASSWORD } });
    deletesFail();
    fireEvent.click(screen.getByRole("button", { name: a.createFamily.submit }));
    expect(
      await screen.findByRole("heading", { level: 1, name: a.familyReady.title }),
    ).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("Make an account still asks the server again, so the phone shows signed in", async () => {
    const api = stubApi({
      replies: {
        "POST /api/auth/sign-up/finish": [{ status: 201, body: { familyCode: "ABCD EFGH JKMN" } }],
      },
    });
    renderAt("/create-account");
    await screen.findByRole("heading", { level: 1, name: a.create.title });
    fireEvent.change(field(a.create.pinLabel), { target: { value: "482916" } });
    fireEvent.change(field(a.create.confirmLabel), { target: { value: "482916" } });
    const asksBefore = api.calls.filter((c) => c.url === "/api/me").length;
    deletesFail();
    fireEvent.click(screen.getByRole("button", { name: a.create.submit }));
    await screen.findByRole("heading", { level: 1, name: a.familyCode.title });
    await waitFor(() => {
      expect(api.calls.filter((c) => c.url === "/api/me").length).toBe(asksBefore + 1);
    });
  });
});
