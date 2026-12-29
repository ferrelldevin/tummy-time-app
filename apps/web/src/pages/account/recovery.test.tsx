import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../../App";
import { en } from "../../strings/en";
import { apiError, helperMe, ownerMe, stubApi } from "../../test/api-stub";
import { axeViolations } from "../../test/axe";

/** The one-time recovery code (ADR 0025): shown once at sign-up, used once to get back in. */

const a = en.account;
const RECOVERY = "ABCD-EFGH-JKMN-PQRS-TUVW-XYZ2";
const NEXT = "2345-6789-ABCD-EFGH-JKMN-PQRS";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

function field(name: RegExp | string): HTMLInputElement {
  return screen.getByLabelText(name, { selector: "input" });
}

/** Only the clipboard: the rest of navigator (onLine above all) stays as it is. */
function stubClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("sign-up without an email", () => {
  it("shows the family code, then the recovery code once, with a Copy button; nothing is stored", async () => {
    localStorage.clear();
    sessionStorage.clear();
    const writeText = vi.fn(() => Promise.resolve());
    stubClipboard(writeText);
    stubApi({
      replies: {
        "POST /api/auth/sign-up/finish": [
          { status: 201, body: { familyCode: "ABCD EFGH JKMN", recoveryCode: RECOVERY } },
        ],
      },
    });
    const { container } = renderAt("/create-account");
    await screen.findByRole("heading", { level: 1, name: a.create.title });
    fireEvent.change(field(a.create.pinLabel), { target: { value: "482916" } });
    fireEvent.change(field(a.create.confirmLabel), { target: { value: "482916" } });
    fireEvent.click(screen.getByRole("button", { name: a.create.submit }));

    await screen.findByRole("heading", { level: 1, name: a.familyCode.title });
    expect(screen.getByText(a.familyCode.next)).toBeDefined();
    // The recovery code is not on the family code screen, which people may share.
    expect(screen.queryByTestId("recovery-code")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: a.familyCode.done }));

    const heading = await screen.findByRole("heading", { level: 1, name: a.recoveryCode.title });
    await waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });
    expect(screen.getByTestId("recovery-code").textContent).toBe(RECOVERY.replaceAll("-", ""));
    expect(screen.getByText(/A B C D, E F G H, J K M N, P Q R S, T U V W, X Y Z 2/)).toBeDefined();
    expect(screen.getByText(a.recoveryCode.private)).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: a.recoveryCode.copy }));
    expect(writeText).toHaveBeenCalledWith(RECOVERY);
    expect(await screen.findByText(a.recoveryCode.copied)).toBeDefined();

    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(JSON.stringify(window.history.state ?? null)).not.toContain("ABCD");

    fireEvent.click(screen.getByRole("button", { name: a.recoveryCode.done }));
    expect(await screen.findByRole("heading", { level: 1, name: en.log.title })).toBeDefined();
    expect(screen.queryByTestId("recovery-code")).toBeNull();
  });

  it.each([
    [
      "refuses",
      () => {
        stubClipboard(() => Promise.reject(new Error("no")));
      },
    ],
    [
      "has no clipboard",
      () => {
        Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
      },
    ],
  ])("says so when the phone %s", async (_how, setUp) => {
    setUp();
    stubApi({
      replies: {
        "POST /api/auth/sign-up/finish": [
          { status: 201, body: { familyCode: "ABCD EFGH JKMN", recoveryCode: RECOVERY } },
        ],
      },
    });
    renderAt("/create-account");
    await screen.findByRole("heading", { level: 1, name: a.create.title });
    fireEvent.change(field(a.create.pinLabel), { target: { value: "482916" } });
    fireEvent.change(field(a.create.confirmLabel), { target: { value: "482916" } });
    fireEvent.click(screen.getByRole("button", { name: a.create.submit }));
    fireEvent.click(await screen.findByRole("button", { name: a.familyCode.done }));
    fireEvent.click(await screen.findByRole("button", { name: a.recoveryCode.copy }));
    expect(await screen.findByText(a.recoveryCode.copyFailed)).toBeDefined();
  });
});

describe("Lost your family code or PIN?", () => {
  it("is linked from the family code sign-in", async () => {
    stubApi({ signedIn: false });
    renderAt("/sign-in/family-code");
    await screen.findByRole("heading", { level: 1, name: a.signIn.title });
    expect(screen.getByRole("link", { name: a.signIn.recover }).getAttribute("href")).toBe(
      "/sign-in/recover",
    );
  });

  it("checks the code's shape and the two PINs before asking the server", async () => {
    const api = stubApi({ signedIn: false });
    const { container } = renderAt("/sign-in/recover");
    await screen.findByRole("heading", { level: 1, name: a.recover.title });
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.change(field(a.recover.codeLabel), { target: { value: "ABCD EFGH" } });
    fireEvent.change(field(a.recover.pinLabel), { target: { value: "482916" } });
    fireEvent.change(field(a.recover.confirmLabel), { target: { value: "482917" } });
    fireEvent.click(screen.getByRole("button", { name: a.recover.submit }));
    expect((await screen.findByRole("alert")).textContent).toContain(a.errors.recoveryShape);
    fireEvent.change(field(a.recover.codeLabel), { target: { value: RECOVERY.toLowerCase() } });
    fireEvent.click(screen.getByRole("button", { name: a.recover.submit }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(a.errors.pinMismatch);
    });
    expect(api.calls.some((c) => c.url === "/api/auth/recover")).toBe(false);
  });

  it("on success shows the family code and the new recovery code, then the log", async () => {
    const api = stubApi({
      signedIn: false,
      replies: {
        "POST /api/auth/recover": [
          { status: 200, body: { familyCode: "ABCD EFGH JKMN", recoveryCode: NEXT } },
        ],
      },
    });
    const { container } = renderAt("/sign-in/recover");
    await screen.findByRole("heading", { level: 1, name: a.recover.title });
    fireEvent.change(field(a.recover.codeLabel), { target: { value: RECOVERY } });
    fireEvent.change(field(a.recover.pinLabel), { target: { value: "482916" } });
    fireEvent.change(field(a.recover.confirmLabel), { target: { value: "482916" } });
    fireEvent.click(screen.getByRole("button", { name: a.recover.submit }));

    await screen.findByRole("heading", { level: 1, name: a.recovered.title });
    expect(api.calls.find((c) => c.url === "/api/auth/recover")?.body).toEqual({
      recoveryCode: RECOVERY,
      pin: "482916",
    });
    expect(screen.getByTestId("family-code").textContent).toBe("ABCD EFGH JKMN");
    expect(screen.getByTestId("recovery-code").textContent).toBe(NEXT.replaceAll("-", ""));
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: a.recovered.done }));
    expect(await screen.findByRole("heading", { level: 1, name: en.log.title })).toBeDefined();
  });

  it("a code that did not work: says so, keeps what was typed", async () => {
    stubApi({
      signedIn: false,
      replies: { "POST /api/auth/recover": [apiError("sign_in_failed", 401)] },
    });
    renderAt("/sign-in/recover");
    await screen.findByRole("heading", { level: 1, name: a.recover.title });
    fireEvent.change(field(a.recover.codeLabel), { target: { value: RECOVERY } });
    fireEvent.change(field(a.recover.pinLabel), { target: { value: "482916" } });
    fireEvent.change(field(a.recover.confirmLabel), { target: { value: "482916" } });
    fireEvent.click(screen.getByRole("button", { name: a.recover.submit }));
    expect((await screen.findByRole("alert")).textContent).toContain(a.recover.failed);
    expect(field(a.recover.codeLabel).value).toBe(RECOVERY);
  });

  it("an easy PIN: the PIN field gets the error", async () => {
    stubApi({
      signedIn: false,
      replies: { "POST /api/auth/recover": [apiError("weak_pin", 400)] },
    });
    renderAt("/sign-in/recover");
    await screen.findByRole("heading", { level: 1, name: a.recover.title });
    fireEvent.change(field(a.recover.codeLabel), { target: { value: RECOVERY } });
    fireEvent.change(field(a.recover.pinLabel), { target: { value: "135135" } });
    fireEvent.change(field(a.recover.confirmLabel), { target: { value: "135135" } });
    fireEvent.click(screen.getByRole("button", { name: a.recover.submit }));
    expect((await screen.findByRole("alert")).textContent).toContain(a.errors.weakPin);
    await waitFor(() => {
      expect(document.activeElement).toBe(field(a.recover.pinLabel));
    });
  });
});

describe("Account > Make a new recovery code", () => {
  it("is offered to a family with no owner, and not to an owner or a helper", async () => {
    stubApi({ signedIn: true });
    renderAt("/account");
    await screen.findByRole("heading", { level: 1, name: a.manage.title });
    expect(
      (await screen.findByRole("link", { name: a.manage.recoveryLink })).getAttribute("href"),
    ).toBe("/account/recovery-code");
    cleanup();

    for (const me of [ownerMe, helperMe]) {
      stubApi({ signedIn: true, me });
      renderAt("/account");
      await screen.findByRole("heading", { level: 1, name: a.manage.title });
      await waitFor(() => {
        expect(screen.queryByRole("link", { name: a.manage.recoveryLink })).toBeNull();
      });
      cleanup();
    }
  });

  it("asks a family with no code yet to make one", async () => {
    stubApi({ signedIn: true, me: { recoveryCode: false } });
    renderAt("/account");
    await screen.findByRole("heading", { level: 1, name: a.manage.title });
    expect(await screen.findByText(a.manage.recoveryNone)).toBeDefined();
    expect(screen.getByRole("link", { name: a.manage.recoveryFirst }).getAttribute("href")).toBe(
      "/account/recovery-code",
    );
  });

  it("asks for the PIN, shows the new code once, and goes back to the account", async () => {
    const api = stubApi({
      signedIn: true,
      replies: {
        "POST /api/auth/recovery-code": [
          apiError("sign_in_failed", 401),
          { status: 200, body: { recoveryCode: NEXT } },
        ],
      },
    });
    const { container } = renderAt("/account/recovery-code");
    await screen.findByRole("heading", { level: 1, name: a.newRecoveryCode.title });
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.change(field(a.newRecoveryCode.pinLabel), { target: { value: "482916" } });
    fireEvent.click(screen.getByRole("button", { name: a.newRecoveryCode.submit }));
    expect((await screen.findByRole("alert")).textContent).toContain(a.errors.wrongPin);

    fireEvent.click(screen.getByRole("button", { name: a.newRecoveryCode.submit }));
    await screen.findByRole("heading", { level: 1, name: a.recoveryCode.title });
    expect(screen.getByTestId("recovery-code").textContent).toBe(NEXT.replaceAll("-", ""));
    expect(api.calls.filter((c) => c.url === "/api/auth/recovery-code").at(-1)?.body).toEqual({
      pin: "482916",
    });
    fireEvent.click(screen.getByRole("button", { name: a.newRecoveryCode.done }));
    expect(await screen.findByRole("heading", { level: 1, name: a.manage.title })).toBeDefined();
  });
});
