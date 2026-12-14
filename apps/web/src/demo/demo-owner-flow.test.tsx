import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { wipeLocalData } from "../log/local-data";
import { en } from "../strings/en";
import { axeViolations } from "../test/axe";
import { handle, resetDemoServer } from "./demo-server";

/**
 * The owner screens run against the demo's pretend server (docs/demo.md), the way the client
 * demo build runs them: create a family with an email, share it, then sign in as a helper.
 */

const a = en.account;
const PASSWORD = "green boats sing at noon";

function useDemoServer() {
  vi.stubGlobal(
    "fetch",
    vi.fn((input: string, init?: RequestInit) =>
      Promise.resolve(
        handle((init?.method ?? "GET").toUpperCase(), new URL(input, "https://demo.invalid"), init),
      ),
    ),
  );
}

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

function main() {
  return within(screen.getByRole("main"));
}

beforeEach(() => {
  localStorage.clear();
  resetDemoServer();
  useDemoServer();
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  await wipeLocalData();
});

describe("demo: an owner makes a family and shares it with a helper", () => {
  it("create, set a PIN, read the code, sign out, sign in with the code as a helper", async () => {
    const { container } = renderAt("/create-family");
    await screen.findByRole("heading", { level: 1, name: a.createFamily.title });
    fireEvent.change(field(a.createFamily.emailLabel), { target: { value: "sam@example.test" } });
    fireEvent.change(field(a.createFamily.passwordLabel), { target: { value: PASSWORD } });
    fireEvent.change(field(a.createFamily.confirmLabel), { target: { value: PASSWORD } });
    fireEvent.click(screen.getByRole("button", { name: a.createFamily.submit }));
    await screen.findByRole("heading", { level: 1, name: a.familyReady.title });

    fireEvent.click(main().getByRole("link", { name: a.familyReady.share }));
    await screen.findByRole("heading", { level: 1, name: a.share.title });
    const code = (await screen.findByTestId("family-code")).textContent;
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{4} [2-9A-HJKMNP-Z]{4} [2-9A-HJKMNP-Z]{4}$/);
    expect(screen.getByText(a.share.pinNeeded)).toBeDefined();
    fireEvent.change(field(a.share.pinLabel), { target: { value: "482916" } });
    fireEvent.change(field(a.share.confirmLabel), { target: { value: "482916" } });
    fireEvent.click(screen.getByRole("button", { name: a.share.setPin }));
    expect(await screen.findByText(a.share.pinSaved)).toBeDefined();
    expect(await screen.findByText(a.share.pinIsSet)).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);

    // Sign out from Account, then sign in with the code and PIN: a helper now.
    fireEvent.click(main().getByRole("link", { name: a.share.backToAccount }));
    await screen.findByRole("heading", { level: 1, name: a.manage.title });
    fireEvent.click(screen.getByRole("button", { name: a.manage.signOut }));
    await screen.findByRole("heading", { level: 1, name: a.signedOut.title });

    cleanup();
    renderAt("/sign-in/family-code");
    await screen.findByRole("heading", { level: 1, name: a.signIn.title });
    fireEvent.change(field(a.signIn.codeLabel), { target: { value: code } });
    fireEvent.change(field(a.signIn.pinLabel), { target: { value: "482916" } });
    fireEvent.click(screen.getByRole("button", { name: a.signIn.submit }));

    // First time with the code (ADR 0015): say who you are, then the short start, then the log.
    const c = en.caregivers;
    const who = await screen.findByRole("heading", { level: 1, name: c.whoTitle });
    expect(screen.getByText(c.sharedNotice)).toBeDefined();
    expect(await axeViolations(who.closest("main") ?? document.body)).toEqual([]);
    fireEvent.change(field(c.nameLabel), { target: { value: "Kai" } });
    fireEvent.click(screen.getByRole("radio", { name: c.relationships["other-caregiver"] }));
    fireEvent.click(screen.getByRole("button", { name: c.submit }));
    const basics = await screen.findByRole("heading", { level: 1, name: c.basics.title });
    expect(screen.getByText(en.draftLabel)).toBeDefined();
    expect(await axeViolations(basics.closest("main") ?? document.body)).toEqual([]);
    fireEvent.click(main().getByRole("link", { name: c.basics.next }));
    const howTo = await screen.findByRole("heading", { level: 1, name: c.howToLog.title });
    expect(await axeViolations(howTo.closest("main") ?? document.body)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: c.howToLog.done }));
    await screen.findByRole("heading", { level: 1, name: en.log.title });

    cleanup();
    renderAt("/account");
    await screen.findByRole("heading", { level: 1, name: a.manage.title });
    expect(await screen.findByText(a.manage.helperBody)).toBeDefined();
    expect(screen.queryByRole("button", { name: a.manage.deleteSubmit })).toBeNull();
    // A helper sees who is on this phone and can change it, but not the family's list.
    expect(await screen.findByText(/Kai \(Sitter or other caregiver\)/)).toBeDefined();
    expect(main().queryByRole("link", { name: en.caregivers.whoLogging.accountLink })).toBeNull();
    expect(main().getByRole("link", { name: en.caregivers.changePerson })).toBeDefined();
  });

  it("Forgot your password? says reset mail is not ready in the demo", async () => {
    renderAt("/forgot-password");
    expect(await screen.findByText(a.forgot.off)).toBeDefined();
  });
});
