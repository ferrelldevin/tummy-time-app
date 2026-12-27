import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import type { MeResponse } from "@tummy/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../../App";
import { en } from "../../strings/en";
import { apiError, helperMe, ownerMe, stubApi } from "../../test/api-stub";
import { axeViolations } from "../../test/axe";

/**
 * The owner sign-in screens (ADR 0014, Block 11): Welcome, Create a family, Sign in, Forgot and
 * Reset password, Share with a caregiver, Change password, Add your own sign-in, and the
 * Account screen for each role. The API is the stub in test/api-stub.ts.
 */

const a = en.account;
const GOOD_PASSWORD = "green boats sing at noon";
const TOKEN = "A".repeat(43);

/** Shows where the router is, so a test can check that a token or a result left the address. */
function WhereAmI() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search + location.hash}</output>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <WhereAmI />
    </MemoryRouter>,
  );
}

function field(name: RegExp | string): HTMLInputElement {
  return screen.getByLabelText(name, { selector: "input" });
}

function describedText(input: HTMLElement): string {
  return (input.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" | ");
}

async function heading(name: string) {
  return screen.findByRole("heading", { level: 1, name });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Welcome", () => {
  it("leads with the owner's way in, then the family code, then no email at all", async () => {
    stubApi();
    const { container } = renderAt("/welcome");
    await heading(a.welcome.title);
    const links = within(screen.getByRole("main"))
      .getAllByRole("link")
      .map((l) => [l.textContent, l.getAttribute("href")]);
    const main = links.filter(([, href]) =>
      ["/create-family", "/sign-in", "/sign-in/family-code", "/create-account"].includes(
        href ?? "",
      ),
    );
    expect(main).toEqual([
      [a.welcome.createFamily, "/create-family"],
      [a.welcome.signIn, "/sign-in"],
      [a.welcome.codeSignIn, "/sign-in/family-code"],
      [a.welcome.startWithoutEmail, "/create-account"],
    ]);
    // Nothing configured on the server: no "Sign in with" buttons.
    expect(screen.queryByRole("link", { name: /Sign in with Google/ })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("shows a 'Sign in with' button only for each provider the server offers", async () => {
    stubApi({ authOptions: { providers: ["microsoft"] } });
    const { container } = renderAt("/welcome");
    const button = await screen.findByRole("link", { name: "Sign in with Microsoft" });
    expect(button.getAttribute("href")).toBe("/api/auth/providers/microsoft/start?mode=sign-in");
    expect(screen.queryByRole("link", { name: "Sign in with Google" })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("with no answer from the server, offers no provider buttons", async () => {
    stubApi({ replies: { "GET /api/auth/options": ["network-error"] } });
    renderAt("/welcome");
    await heading(a.welcome.title);
    await waitFor(() => {
      expect(screen.getByRole("link", { name: a.welcome.createFamily })).toBeDefined();
    });
    expect(screen.queryByRole("link", { name: /Sign in with (Google|Microsoft)/ })).toBeNull();
  });
});

describe("Create a family", () => {
  it("has email and new-password fields with the right autocomplete, a hint, and the care team line", async () => {
    stubApi();
    const { container } = renderAt("/create-family");
    await heading(a.createFamily.title);
    expect(screen.getByText(a.createFamily.notAdvice)).toBeDefined();
    const email = field(a.createFamily.emailLabel);
    expect(email.getAttribute("type")).toBe("email");
    expect(email.getAttribute("autocomplete")).toBe("email");
    const password = field(a.createFamily.passwordLabel);
    expect(password.getAttribute("type")).toBe("password");
    expect(password.getAttribute("autocomplete")).toBe("new-password");
    // Paste and password managers: no length cap on the input itself.
    expect(password.hasAttribute("maxlength")).toBe(false);
    expect(describedText(password)).toContain(a.password.newHint);
    expect(field(a.createFamily.confirmLabel).getAttribute("autocomplete")).toBe("new-password");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("Show password switches the field between hidden and shown", async () => {
    stubApi();
    renderAt("/create-family");
    await heading(a.createFamily.title);
    const password = field(a.createFamily.passwordLabel);
    const toggle = screen.getAllByRole("button", { name: a.password.show })[0];
    if (!toggle) throw new Error("no toggle");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);
    expect(password.getAttribute("type")).toBe("text");
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
  });

  it("checks the email, the length (in characters, not bytes) and the second copy before sending", async () => {
    const api = stubApi();
    const { container } = renderAt("/create-family");
    await heading(a.createFamily.title);
    fireEvent.change(field(a.createFamily.emailLabel), { target: { value: "not an email" } });
    // 14 characters: one short.
    fireEvent.change(field(a.createFamily.passwordLabel), { target: { value: "ééééééééééééé1" } });
    fireEvent.click(screen.getByRole("button", { name: a.createFamily.submit }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(a.errors.emailShape);
    expect(alert.textContent).toContain(a.errors.passwordShort);
    await waitFor(() => {
      expect(document.activeElement).toBe(field(a.createFamily.emailLabel));
    });
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.change(field(a.createFamily.emailLabel), { target: { value: "sam@example.test" } });
    // 15 accented letters are 15 characters, even though some phones send them as 30 units.
    fireEvent.change(field(a.createFamily.passwordLabel), { target: { value: "é".repeat(15) } });
    fireEvent.change(field(a.createFamily.confirmLabel), { target: { value: "é".repeat(14) } });
    fireEvent.click(screen.getByRole("button", { name: a.createFamily.submit }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(a.errors.passwordMismatch);
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(field(a.createFamily.confirmLabel));
    });
    expect(api.calls.some((c) => c.url === "/api/auth/owner/sign-up")).toBe(false);
  });

  it.each([
    ["weak_password", 400, a.errors.weakPassword, a.createFamily.passwordLabel],
    ["email_taken", 409, a.errors.emailTaken, a.createFamily.emailLabel],
  ] as const)(
    "%s: plain words on the right field, and focus there",
    async (code, status, text, label) => {
      stubApi({ replies: { "POST /api/auth/owner/sign-up": [apiError(code, status)] } });
      renderAt("/create-family");
      await heading(a.createFamily.title);
      fireEvent.change(field(a.createFamily.emailLabel), { target: { value: "sam@example.test" } });
      fireEvent.change(field(a.createFamily.passwordLabel), { target: { value: GOOD_PASSWORD } });
      fireEvent.change(field(a.createFamily.confirmLabel), { target: { value: GOOD_PASSWORD } });
      fireEvent.click(screen.getByRole("button", { name: a.createFamily.submit }));
      expect((await screen.findByRole("alert")).textContent).toContain(text);
      await waitFor(() => {
        expect(document.activeElement).toBe(field(label));
      });
      expect(describedText(field(label))).toContain(text);
    },
  );

  it("on success offers Share with a caregiver or the log, and keeps nothing on the phone", async () => {
    localStorage.clear();
    sessionStorage.clear();
    const api = stubApi({
      me: ownerMe,
      replies: {
        "POST /api/auth/owner/sign-up": [{ status: 201, body: { familyCode: "ABCD EFGH JKMN" } }],
      },
    });
    const { container } = renderAt("/create-family");
    await heading(a.createFamily.title);
    fireEvent.change(field(a.createFamily.emailLabel), { target: { value: " sam@example.test " } });
    fireEvent.change(field(a.createFamily.passwordLabel), { target: { value: GOOD_PASSWORD } });
    fireEvent.change(field(a.createFamily.confirmLabel), { target: { value: GOOD_PASSWORD } });
    fireEvent.click(screen.getByRole("button", { name: a.createFamily.submit }));
    const ready = await heading(a.familyReady.title);
    await waitFor(() => {
      expect(document.activeElement).toBe(ready);
    });
    expect(api.calls.find((c) => c.url === "/api/auth/owner/sign-up")?.body).toEqual({
      email: "sam@example.test",
      password: GOOD_PASSWORD,
    });
    expect(screen.getByRole("link", { name: a.familyReady.share }).getAttribute("href")).toBe(
      "/account/share",
    );
    expect(screen.queryByText("ABCD EFGH JKMN")).toBeNull();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: a.familyReady.later }));
    expect(await heading(en.log.title)).toBeDefined();
  });
});

describe("Sign in (owner)", () => {
  it("has a username email field, a current-password field, Forgot, and the family code one tap away", async () => {
    stubApi();
    const { container } = renderAt("/sign-in");
    await heading(a.ownerSignIn.title);
    expect(field(a.ownerSignIn.emailLabel).getAttribute("autocomplete")).toBe("username");
    const password = field(a.ownerSignIn.passwordLabel);
    expect(password.getAttribute("type")).toBe("password");
    expect(password.getAttribute("autocomplete")).toBe("current-password");
    expect(screen.getByRole("link", { name: a.ownerSignIn.forgot }).getAttribute("href")).toBe(
      "/forgot-password",
    );
    expect(screen.getByRole("link", { name: a.ownerSignIn.codeSignIn }).getAttribute("href")).toBe(
      "/sign-in/family-code",
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it("an empty form names both problems and moves focus to the email", async () => {
    stubApi();
    renderAt("/sign-in");
    await heading(a.ownerSignIn.title);
    fireEvent.click(screen.getByRole("button", { name: a.ownerSignIn.submit }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(a.errors.emailMissing);
    expect(alert.textContent).toContain(a.errors.passwordMissing);
    await waitFor(() => {
      expect(document.activeElement).toBe(field(a.ownerSignIn.emailLabel));
    });
  });

  it.each([
    ["sign_in_failed", 401, a.errors.ownerSignInFailed],
    ["account_locked", 429, a.errors.locked],
    ["rate_limited", 429, a.errors.rateLimited],
  ] as const)(
    "%s is announced in plain words, with focus on the message",
    async (code, status, text) => {
      const api = stubApi({
        replies: { "POST /api/auth/owner/sign-in": [apiError(code, status)] },
      });
      const { container } = renderAt("/sign-in");
      await heading(a.ownerSignIn.title);
      fireEvent.change(field(a.ownerSignIn.emailLabel), { target: { value: "sam@example.test" } });
      // A short password is still sent: the length rule is for new passwords only.
      fireEvent.change(field(a.ownerSignIn.passwordLabel), { target: { value: "short" } });
      fireEvent.click(screen.getByRole("button", { name: a.ownerSignIn.submit }));
      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toContain(text);
      await waitFor(() => {
        expect(document.activeElement?.contains(alert)).toBe(true);
      });
      expect(describedText(field(a.ownerSignIn.passwordLabel))).toContain(text);
      expect(api.calls.find((c) => c.url === "/api/auth/owner/sign-in")?.body).toEqual({
        email: "sam@example.test",
        password: "short",
      });
      expect(await axeViolations(container)).toEqual([]);
    },
  );

  it("signs in and opens the Log", async () => {
    stubApi({
      me: ownerMe,
      replies: { "POST /api/auth/owner/sign-in": [{ status: 200, body: { signedIn: true } }] },
    });
    renderAt("/sign-in");
    await heading(a.ownerSignIn.title);
    fireEvent.change(field(a.ownerSignIn.emailLabel), { target: { value: "sam@example.test" } });
    fireEvent.change(field(a.ownerSignIn.passwordLabel), { target: { value: GOOD_PASSWORD } });
    fireEvent.click(screen.getByRole("button", { name: a.ownerSignIn.submit }));
    expect(await heading(en.log.title)).toBeDefined();
  });

  it("after signing in, Back skips the finished sign-in form (one history entry, issue #110)", async () => {
    stubApi({
      me: ownerMe,
      replies: { "POST /api/auth/owner/sign-in": [{ status: 200, body: { signedIn: true } }] },
    });
    function Back() {
      const navigate = useNavigate();
      return (
        <button type="button" data-testid="back" onClick={() => void navigate(-1)}>
          back
        </button>
      );
    }
    render(
      <MemoryRouter initialEntries={["/", "/sign-in"]} initialIndex={1}>
        <App />
        <WhereAmI />
        <Back />
      </MemoryRouter>,
    );
    await heading(a.ownerSignIn.title);
    fireEvent.change(field(a.ownerSignIn.emailLabel), { target: { value: "sam@example.test" } });
    fireEvent.change(field(a.ownerSignIn.passwordLabel), { target: { value: GOOD_PASSWORD } });
    fireEvent.click(screen.getByRole("button", { name: a.ownerSignIn.submit }));
    expect(await heading(en.log.title)).toBeDefined();
    // The Log took the sign-in form's place, so Back goes to where the person came from.
    fireEvent.click(screen.getByTestId("back"));
    await waitFor(() => {
      expect(screen.getByTestId("where").textContent).toBe("/");
    });
  });

  it("offers each configured provider", async () => {
    stubApi({ authOptions: { providers: ["google", "microsoft"] } });
    renderAt("/sign-in");
    const google = await screen.findByRole("link", { name: "Sign in with Google" });
    expect(google.getAttribute("href")).toBe("/api/auth/providers/google/start?mode=sign-in");
    expect(screen.getByRole("link", { name: "Sign in with Microsoft" })).toBeDefined();
  });

  it.each([
    ["failed", a.signInResult.failed, "alert"],
    ["not-allowed", a.signInResult.notAllowed, "alert"],
    ["already-linked", a.signInResult.alreadyLinked, "alert"],
  ] as const)(
    "?signin=%s is shown politely and taken out of the address",
    async (result, text, role) => {
      stubApi();
      const { container } = renderAt(`/sign-in?signin=${result}`);
      await heading(a.ownerSignIn.title);
      expect(screen.getByRole(role).textContent).toContain(text);
      await waitFor(() => {
        expect(screen.getByTestId("where").textContent).toBe("/sign-in");
      });
      expect(screen.getByRole(role).textContent).toContain(text);
      expect(await axeViolations(container)).toEqual([]);
    },
  );

  it("?signin=signed-in, once signed in, offers the log", async () => {
    stubApi({ signedIn: true, me: ownerMe });
    renderAt("/sign-in?signin=signed-in");
    await heading(a.ownerSignIn.title);
    expect(screen.getByText(a.signInResult.signedIn)).toBeDefined();
    expect(
      (await screen.findByRole("link", { name: a.signInResult.goToLog })).getAttribute("href"),
    ).toBe("/log");
  });

  it("an unknown ?signin= value shows nothing", async () => {
    stubApi();
    renderAt("/sign-in?signin=<b>hi</b>");
    await heading(a.ownerSignIn.title);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("Forgot your password?", () => {
  it("with no mail service, says so plainly and points to the family code", async () => {
    const api = stubApi({ authOptions: { passwordReset: false } });
    const { container } = renderAt("/forgot-password");
    await heading(a.forgot.title);
    expect(await screen.findByText(a.forgot.off)).toBeDefined();
    expect(screen.getByText(a.forgot.offCode)).toBeDefined();
    expect(screen.getByText(a.forgot.offTeam)).toBeDefined();
    expect(screen.getByRole("link", { name: a.forgot.codeSignIn }).getAttribute("href")).toBe(
      "/sign-in/family-code",
    );
    expect(screen.queryByLabelText(a.forgot.emailLabel)).toBeNull();
    expect(api.calls.some((c) => c.url === "/api/auth/password/forgot")).toBe(false);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("with mail, sends the email and always gives the same answer", async () => {
    const api = stubApi({
      authOptions: { passwordReset: true },
      replies: { "POST /api/auth/password/forgot": [{ status: 202, body: { sent: true } }] },
    });
    const { container } = renderAt("/forgot-password");
    await heading(a.forgot.title);
    fireEvent.click(await screen.findByRole("button", { name: a.forgot.submit }));
    expect((await screen.findByRole("alert")).textContent).toContain(a.errors.emailMissing);
    fireEvent.change(field(a.forgot.emailLabel), { target: { value: "sam@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: a.forgot.submit }));
    expect(await screen.findByText(a.forgot.sent)).toBeDefined();
    expect(api.calls.find((c) => c.url === "/api/auth/password/forgot")?.body).toEqual({
      email: "sam@example.test",
    });
    expect(await axeViolations(container)).toEqual([]);
  });

  it("if the server says mail is off after all, says so", async () => {
    stubApi({
      authOptions: { passwordReset: true },
      replies: { "POST /api/auth/password/forgot": [apiError("not_available", 404)] },
    });
    renderAt("/forgot-password");
    await heading(a.forgot.title);
    fireEvent.change(await screen.findByLabelText(a.forgot.emailLabel, { selector: "input" }), {
      target: { value: "sam@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: a.forgot.submit }));
    expect(await screen.findByText(a.forgot.off)).toBeDefined();
  });
});

describe("Choose a new password (reset link)", () => {
  it("takes the token out of the address at once and sends it with the new password", async () => {
    const api = stubApi({
      replies: { "POST /api/auth/password/reset": [{ status: 200, body: { reset: true } }] },
    });
    const { container } = renderAt(`/reset-password#token=${TOKEN}`);
    await heading(a.reset.title);
    await waitFor(() => {
      expect(screen.getByTestId("where").textContent).toBe("/reset-password");
    });
    expect(field(a.reset.passwordLabel).getAttribute("autocomplete")).toBe("new-password");
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.change(field(a.reset.passwordLabel), { target: { value: GOOD_PASSWORD } });
    fireEvent.change(field(a.reset.confirmLabel), { target: { value: GOOD_PASSWORD } });
    fireEvent.click(screen.getByRole("button", { name: a.reset.submit }));
    expect(await screen.findByText(a.reset.done)).toBeDefined();
    expect(api.calls.find((c) => c.url === "/api/auth/password/reset")?.body).toEqual({
      token: TOKEN,
      password: GOOD_PASSWORD,
    });
    expect(
      within(screen.getByRole("main"))
        .getByRole("link", { name: a.reset.signIn })
        .getAttribute("href"),
    ).toBe("/sign-in");
  });

  it.each(["", "#token=short", `#token=${"A".repeat(42)}!`, `?token=${TOKEN}`])(
    "a missing, malformed or misplaced token (%s) gets the bad link page with a way to ask again",
    async (query) => {
      const api = stubApi();
      const { container } = renderAt(`/reset-password${query}`);
      await heading(a.reset.badLinkTitle);
      expect(screen.getByRole("link", { name: a.reset.askAgain }).getAttribute("href")).toBe(
        "/forgot-password",
      );
      expect(api.calls.some((c) => c.url === "/api/auth/password/reset")).toBe(false);
      expect(await axeViolations(container)).toEqual([]);
    },
  );

  it("invalid_link from the server: the bad link page", async () => {
    stubApi({ replies: { "POST /api/auth/password/reset": [apiError("invalid_link", 400)] } });
    renderAt(`/reset-password#token=${TOKEN}`);
    await heading(a.reset.title);
    fireEvent.change(field(a.reset.passwordLabel), { target: { value: GOOD_PASSWORD } });
    fireEvent.change(field(a.reset.confirmLabel), { target: { value: GOOD_PASSWORD } });
    fireEvent.click(screen.getByRole("button", { name: a.reset.submit }));
    expect(await heading(a.reset.badLinkTitle)).toBeDefined();
    expect(screen.getByRole("alert").textContent).toContain(a.reset.badLink);
  });

  it("weak_password from the server: on the password field", async () => {
    stubApi({ replies: { "POST /api/auth/password/reset": [apiError("weak_password", 400)] } });
    renderAt(`/reset-password#token=${TOKEN}`);
    await heading(a.reset.title);
    fireEvent.change(field(a.reset.passwordLabel), { target: { value: GOOD_PASSWORD } });
    fireEvent.change(field(a.reset.confirmLabel), { target: { value: GOOD_PASSWORD } });
    fireEvent.click(screen.getByRole("button", { name: a.reset.submit }));
    expect((await screen.findByRole("alert")).textContent).toContain(a.errors.weakPassword);
    await waitFor(() => {
      expect(document.activeElement).toBe(field(a.reset.passwordLabel));
    });
  });
});

describe("Share with a caregiver", () => {
  it("shows the code, says the PIN must be set first, and how many phones use the code", async () => {
    stubApi({
      signedIn: true,
      me: { ...ownerMe, pinSet: false, codePhones: 0 },
      replies: { "GET /api/family/code": [{ status: 200, body: { familyCode: "ABCDEFGHJKMN" } }] },
    });
    const { container } = renderAt("/account/share");
    await heading(a.share.title);
    expect((await screen.findByTestId("family-code")).textContent).toBe("ABCD EFGH JKMN");
    expect(screen.getByText(/A B C D, E F G H, J K M N/)).toBeDefined();
    expect(screen.getByText(a.share.pinNeeded)).toBeDefined();
    expect(screen.getByRole("button", { name: a.share.setPin })).toBeDefined();
    expect(screen.getByText(a.share.phonesNone)).toBeDefined();
    for (const line of [...a.share.can, ...a.share.cannot]) {
      expect(screen.getByText(line)).toBeDefined();
    }
    expect(await axeViolations(container)).toEqual([]);
  });

  it("sets the PIN, then says so and offers Change the PIN", async () => {
    const api = stubApi({
      signedIn: true,
      me: { ...ownerMe, pinSet: false },
      replies: {
        "GET /api/family/code": [{ status: 200, body: { familyCode: "ABCD EFGH JKMN" } }],
        "POST /api/family/pin": [{ status: 200, body: { pinSet: true } }],
      },
    });
    renderAt("/account/share");
    await heading(a.share.title);
    fireEvent.change(field(a.share.pinLabel), { target: { value: "482 916" } });
    fireEvent.change(field(a.share.confirmLabel), { target: { value: "482916" } });
    // From now on /api/me says a PIN is set.
    vi.unstubAllGlobals();
    const after = stubApi({
      signedIn: true,
      me: { ...ownerMe, pinSet: true, codePhones: 2 },
      replies: {
        "POST /api/family/pin": [{ status: 200, body: { pinSet: true } }],
      },
    });
    fireEvent.click(screen.getByRole("button", { name: a.share.setPin }));
    expect(await screen.findByText(a.share.pinSaved)).toBeDefined();
    expect(after.calls.find((c) => c.url === "/api/family/pin")?.body).toEqual({ pin: "482916" });
    expect(await screen.findByRole("button", { name: a.share.changePin })).toBeDefined();
    expect(screen.getByText(a.share.pinIsSet)).toBeDefined();
    expect(screen.getByText("2 phones are signed in with the code.")).toBeDefined();
    expect(api.calls.some((c) => c.url === "/api/family/pin")).toBe(false);
  });

  it("asks for the password when the server wants it, then sends it with the PIN (ADR 0018)", async () => {
    const api = stubApi({
      signedIn: true,
      me: { ...ownerMe, pinSet: true },
      replies: {
        "GET /api/family/code": [{ status: 200, body: { familyCode: "ABCD EFGH JKMN" } }],
        "POST /api/family/pin": [
          apiError("password_needed", 403),
          apiError("sign_in_failed", 401),
          { status: 200, body: { pinSet: true } },
        ],
      },
    });
    const { container } = renderAt("/account/share");
    await heading(a.share.title);
    expect(screen.queryByLabelText(a.confirm.label)).toBeNull();
    fireEvent.change(field(a.share.pinLabel), { target: { value: "482916" } });
    fireEvent.change(field(a.share.confirmLabel), { target: { value: "482916" } });
    fireEvent.click(screen.getByRole("button", { name: a.share.changePin }));
    expect(await screen.findByText(a.confirm.needed)).toBeDefined();
    const password = field(a.confirm.label);
    expect(password.getAttribute("autocomplete")).toBe("current-password");
    await waitFor(() => {
      expect(document.activeElement).toBe(password);
    });
    expect(await axeViolations(container)).toEqual([]);

    // Empty: said at once, nothing sent.
    fireEvent.click(screen.getByRole("button", { name: a.share.changePin }));
    expect((await screen.findByRole("alert")).textContent).toContain(a.confirm.empty);
    expect(api.calls.filter((c) => c.url === "/api/family/pin")).toHaveLength(1);

    fireEvent.change(field(a.confirm.label), { target: { value: "not my password at all" } });
    fireEvent.click(screen.getByRole("button", { name: a.share.changePin }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(a.errors.wrongPassword);
    });
    fireEvent.change(field(a.confirm.label), { target: { value: "quiet harbor lantern ninety" } });
    fireEvent.click(screen.getByRole("button", { name: a.share.changePin }));
    expect(await screen.findByText(a.share.pinSaved)).toBeDefined();
    expect(api.calls.filter((c) => c.url === "/api/family/pin").at(-1)?.body).toEqual({
      pin: "482916",
      password: "quiet harbor lantern ninety",
    });
    expect(screen.queryByLabelText(a.confirm.label)).toBeNull();
  });

  it("an owner with no password is asked to sign in again before a new code", async () => {
    stubApi({
      signedIn: true,
      me: { ...ownerMe, pinSet: true, ownerSignIn: { email: false, providers: ["google"] } },
      replies: {
        "GET /api/family/code": [{ status: 200, body: { familyCode: "ABCD EFGH JKMN" } }],
        "POST /api/family/code/rotate": [apiError("sign_in_again", 403)],
      },
    });
    renderAt("/account/share");
    await screen.findByTestId("family-code");
    fireEvent.click(screen.getByRole("button", { name: a.share.newCode }));
    fireEvent.click(screen.getByRole("button", { name: a.share.newCodeYes }));
    expect((await screen.findByRole("alert")).textContent).toContain(a.confirm.signInAgain);
    expect(screen.queryByLabelText(a.confirm.label)).toBeNull();
    expect(screen.getByRole("link", { name: "Sign in again with Google" })).toBeDefined();
    expect(screen.getByTestId("family-code").textContent).toBe("ABCD EFGH JKMN");
  });

  it("a new code with the password the server asked for", async () => {
    const api = stubApi({
      signedIn: true,
      me: { ...ownerMe, pinSet: true },
      replies: {
        "GET /api/family/code": [{ status: 200, body: { familyCode: "ABCD EFGH JKMN" } }],
        "POST /api/family/code/rotate": [
          apiError("password_needed", 403),
          { status: 200, body: { familyCode: "PQRS TUVW XYZ2" } },
        ],
      },
    });
    renderAt("/account/share");
    await screen.findByTestId("family-code");
    fireEvent.click(screen.getByRole("button", { name: a.share.newCode }));
    fireEvent.click(screen.getByRole("button", { name: a.share.newCodeYes }));
    fireEvent.change(await screen.findByLabelText(a.confirm.label, { selector: "input" }), {
      target: { value: "quiet harbor lantern ninety" },
    });
    fireEvent.click(screen.getByRole("button", { name: a.share.newCodeYes }));
    expect(await screen.findByText(a.share.newCodeDone)).toBeDefined();
    const sent = api.calls.filter((c) => c.url === "/api/family/code/rotate");
    expect(sent.map((c) => c.body)).toEqual([{}, { password: "quiet harbor lantern ninety" }]);
  });

  it("cancelling a new code takes away the password field and its error", async () => {
    stubApi({
      signedIn: true,
      me: { ...ownerMe, pinSet: true },
      replies: {
        "GET /api/family/code": [{ status: 200, body: { familyCode: "ABCD EFGH JKMN" } }],
        "POST /api/family/code/rotate": [apiError("password_needed", 403)],
      },
    });
    renderAt("/account/share");
    await screen.findByTestId("family-code");
    fireEvent.click(screen.getByRole("button", { name: a.share.newCode }));
    fireEvent.click(screen.getByRole("button", { name: a.share.newCodeYes }));
    await screen.findByLabelText(a.confirm.label, { selector: "input" });
    fireEvent.click(screen.getByRole("button", { name: a.share.newCodeYes }));
    expect((await screen.findByRole("alert")).textContent).toContain(a.confirm.empty);
    fireEvent.click(screen.getByRole("button", { name: a.share.newCodeNo }));
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: a.share.newCode }));
    expect(screen.queryByLabelText(a.confirm.label)).toBeNull();
  });

  it("a PIN the server says is too easy goes on the PIN field", async () => {
    stubApi({
      signedIn: true,
      me: ownerMe,
      replies: {
        "GET /api/family/code": [{ status: 200, body: { familyCode: "ABCD EFGH JKMN" } }],
        "POST /api/family/pin": [apiError("weak_pin", 400)],
      },
    });
    renderAt("/account/share");
    await heading(a.share.title);
    fireEvent.change(field(a.share.pinLabel), { target: { value: "123456" } });
    fireEvent.change(field(a.share.confirmLabel), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: a.share.setPin }));
    expect((await screen.findByRole("alert")).textContent).toContain(a.errors.weakPin);
    await waitFor(() => {
      expect(document.activeElement).toBe(field(a.share.pinLabel));
    });
  });

  it("a family whose code was shown only once: explains, and offers a new code", async () => {
    stubApi({
      signedIn: true,
      me: { ...ownerMe, pinSet: true, codePhones: 1 },
      replies: { "GET /api/family/code": [{ status: 200, body: { familyCode: null } }] },
    });
    const { container } = renderAt("/account/share");
    expect(await screen.findByText(a.share.codeGone)).toBeDefined();
    expect(screen.queryByTestId("family-code")).toBeNull();
    expect(screen.getByText(a.share.phonesOne)).toBeDefined();
    expect(screen.getByRole("button", { name: a.share.newCode })).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("Make a new code asks first, says what it does, then shows the new code", async () => {
    const api = stubApi({
      signedIn: true,
      me: { ...ownerMe, pinSet: true, codePhones: 3 },
      replies: {
        "GET /api/family/code": [{ status: 200, body: { familyCode: "ABCD EFGH JKMN" } }],
        "POST /api/family/code/rotate": [{ status: 200, body: { familyCode: "PQRS TUVW XYZ2" } }],
      },
    });
    const { container } = renderAt("/account/share");
    await screen.findByTestId("family-code");
    fireEvent.click(screen.getByRole("button", { name: a.share.newCode }));
    expect(screen.getByText(a.share.newCodeSure)).toBeDefined();
    expect(api.calls.some((c) => c.url === "/api/family/code/rotate")).toBe(false);
    expect(await axeViolations(container)).toEqual([]);
    // Cancel changes nothing.
    fireEvent.click(screen.getByRole("button", { name: a.share.newCodeNo }));
    expect(screen.queryByText(a.share.newCodeSure)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: a.share.newCode }));
    fireEvent.click(screen.getByRole("button", { name: a.share.newCodeYes }));
    expect(await screen.findByText(a.share.newCodeDone)).toBeDefined();
    expect(screen.getByTestId("family-code").textContent).toBe("PQRS TUVW XYZ2");
    expect(api.calls.find((c) => c.url === "/api/family/code/rotate")?.method).toBe("POST");
  });

  it("could not get the code: says so, with Try again", async () => {
    stubApi({
      signedIn: true,
      me: ownerMe,
      replies: {
        "GET /api/family/code": [
          "network-error",
          { status: 200, body: { familyCode: "ABCD EFGH JKMN" } },
        ],
      },
    });
    renderAt("/account/share");
    expect(await screen.findByText(a.share.codeLoadFailed)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: a.share.tryAgain }));
    expect((await screen.findByTestId("family-code")).textContent).toBe("ABCD EFGH JKMN");
  });

  it.each([
    ["helper", helperMe],
    ["family", {}],
  ] as const)(
    "a %s session is told only the owner can share, and asks for no code",
    async (_r, me) => {
      const api = stubApi({ signedIn: true, me });
      const { container } = renderAt("/account/share");
      await heading(a.share.title);
      expect(screen.getByText(a.share.onlyOwner)).toBeDefined();
      expect(api.calls.some((c) => c.url === "/api/family/code")).toBe(false);
      expect(await axeViolations(container)).toEqual([]);
    },
  );
});

describe("Your account, by role", () => {
  it("owner with an email: ways in, Share, Change password, and delete with the password (no PIN)", async () => {
    stubApi({ signedIn: true, me: ownerMe, authOptions: { providers: ["google"] } });
    const { container } = renderAt("/account");
    await heading(a.manage.title);
    expect(screen.getByText(a.manage.emailYes)).toBeDefined();
    expect(screen.getByRole("link", { name: a.manage.share }).getAttribute("href")).toBe(
      "/account/share",
    );
    expect(screen.getByRole("link", { name: a.manage.changePassword }).getAttribute("href")).toBe(
      "/account/password",
    );
    // Linking starts with a POST from the app (ADR 0018), never a plain link.
    expect(await screen.findByRole("button", { name: "Link Google" })).toBeDefined();
    expect(screen.queryByRole("link", { name: "Link Google" })).toBeNull();
    expect(screen.queryByLabelText(a.manage.deletePinLabel)).toBeNull();
    const password = field(a.manage.ownerDeletePasswordLabel);
    expect(password.getAttribute("autocomplete")).toBe("current-password");
    expect(screen.queryByText(a.manage.addSignInTitle)).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("owner: a linked provider is listed and not offered again", async () => {
    stubApi({
      signedIn: true,
      me: { ...ownerMe, ownerSignIn: { email: true, providers: ["google"] } },
      authOptions: { providers: ["google", "microsoft"] },
    });
    renderAt("/account");
    await heading(a.manage.title);
    expect(screen.getByText("Google: linked")).toBeDefined();
    expect(await screen.findByRole("button", { name: "Link Microsoft" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Link Google" })).toBeNull();
  });

  it("owner: linking asks for the password when the server wants it, then sends it", async () => {
    const api = stubApi({
      signedIn: true,
      me: ownerMe,
      authOptions: { providers: ["google"] },
      replies: {
        "POST /api/auth/providers/google/link": [
          apiError("password_needed", 403),
          { status: 200, body: { location: "https://accounts.example.test/authorize?x=1" } },
        ],
      },
    });
    const { container } = renderAt("/account");
    await heading(a.manage.title);
    fireEvent.click(await screen.findByRole("button", { name: "Link Google" }));
    expect(await screen.findByText(a.confirm.needed)).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.change(field(a.confirm.label), { target: { value: "quiet harbor lantern ninety" } });
    fireEvent.click(screen.getByRole("button", { name: "Link Google" }));
    await waitFor(() => {
      expect(api.calls.filter((c) => c.url === "/api/auth/providers/google/link")).toHaveLength(2);
    });
    const sent = api.calls.filter((c) => c.url === "/api/auth/providers/google/link");
    expect(sent.map((c) => [c.method, c.body])).toEqual([
      ["POST", {}],
      ["POST", { password: "quiet harbor lantern ninety" }],
    ]);
  });

  it("owner: linking sends the phone to the provider, one round trip at a time", async () => {
    const authorize = "https://accounts.example.test/authorize?x=1";
    const api = stubApi({
      signedIn: true,
      me: ownerMe,
      authOptions: { providers: ["google", "microsoft"] },
      replies: {
        "POST /api/auth/providers/google/link": [
          { status: 200, body: { location: authorize } },
          { status: 200, body: { location: authorize } },
        ],
      },
    });
    renderAt("/account");
    await heading(a.manage.title);
    const google = await screen.findByRole("button", { name: "Link Google" });
    const assign = vi.fn();
    const real = window.location;
    const stand = Object.create(real) as Location;
    Object.defineProperty(stand, "assign", { value: assign });
    const spy = vi.spyOn(window, "location", "get").mockReturnValue(stand);
    const linkCalls = () =>
      api.calls.filter((c) => c.url.startsWith("/api/auth/providers/")).map((c) => c.url);
    try {
      fireEvent.click(google);
      // A second press while the first is on its way would replace the first one's cookie.
      fireEvent.click(screen.getByRole("button", { name: "Link Microsoft" }));
      await waitFor(() => {
        expect(assign).toHaveBeenCalledWith(authorize);
      });
      expect(linkCalls()).toEqual(["/api/auth/providers/google/link"]);

      // Back from the provider's page, restored from the browser's memory: pressing works again.
      act(() => {
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      });
      fireEvent.click(google);
      await waitFor(() => {
        expect(assign).toHaveBeenCalledTimes(2);
      });
      expect(linkCalls()).toHaveLength(2);
    } finally {
      spy.mockRestore();
    }
  });

  it("owner with no password: linking an old sign-in offers their own provider to sign in again", async () => {
    stubApi({
      signedIn: true,
      me: { ...ownerMe, ownerSignIn: { email: false, providers: ["google"] } },
      authOptions: { providers: ["google", "microsoft"] },
      replies: { "POST /api/auth/providers/microsoft/link": [apiError("sign_in_again", 403)] },
    });
    const { container } = renderAt("/account");
    await heading(a.manage.title);
    fireEvent.click(await screen.findByRole("button", { name: "Link Microsoft" }));
    expect((await screen.findByRole("alert")).textContent).toContain(a.confirm.signInAgain);
    expect(
      screen.getByRole("link", { name: "Sign in again with Google" }).getAttribute("href"),
    ).toBe("/api/auth/providers/google/start?mode=again");
    expect(screen.queryByLabelText(a.confirm.label)).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("owner: delete sends the password; a wrong one is announced; the right one deletes", async () => {
    const api = stubApi({
      signedIn: true,
      me: ownerMe,
      replies: {
        "DELETE /api/me": [
          apiError("sign_in_failed", 401),
          { status: 200, body: { deleted: true } },
        ],
      },
    });
    renderAt("/account");
    await heading(a.manage.title);
    fireEvent.click(screen.getByRole("button", { name: a.manage.deleteSubmit }));
    expect((await screen.findByRole("alert")).textContent).toContain(a.errors.passwordMissing);
    fireEvent.change(field(a.manage.ownerDeletePasswordLabel), { target: { value: "wrong one" } });
    fireEvent.click(screen.getByRole("button", { name: a.manage.deleteSubmit }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(a.errors.wrongPassword);
    });
    fireEvent.change(field(a.manage.ownerDeletePasswordLabel), {
      target: { value: GOOD_PASSWORD },
    });
    fireEvent.click(screen.getByRole("button", { name: a.manage.deleteSubmit }));
    expect(await screen.findByText(a.signedOut.deleted)).toBeDefined();
    const deletes = api.calls.filter((c) => c.method === "DELETE");
    expect(deletes.map((c) => c.body)).toEqual([
      { password: "wrong one" },
      { password: GOOD_PASSWORD },
    ]);
  });

  it("owner with a provider only: no password field, a second 'are you sure', then an empty delete", async () => {
    const providerOwner = {
      ...ownerMe,
      ownerSignIn: { email: false, providers: ["google" as const] },
    };
    const api = stubApi({
      signedIn: true,
      me: providerOwner,
      replies: { "DELETE /api/me": [{ status: 200, body: { deleted: true } }] },
    });
    const { container } = renderAt("/account");
    await heading(a.manage.title);
    expect(screen.getByText(a.manage.emailNo)).toBeDefined();
    expect(screen.queryByRole("link", { name: a.manage.changePassword })).toBeNull();
    expect(screen.queryByLabelText(a.manage.ownerDeletePasswordLabel)).toBeNull();
    expect(screen.getByText(a.manage.providerDeleteHint)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: a.manage.providerDeleteStart }));
    expect(screen.getByText(a.manage.providerDeleteSure)).toBeDefined();
    expect(api.calls.some((c) => c.method === "DELETE")).toBe(false);
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: a.manage.providerDeleteYes }));
    expect(await screen.findByText(a.signedOut.deleted)).toBeDefined();
    expect(api.calls.find((c) => c.method === "DELETE")?.body).toEqual({});
  });

  it("owner with a provider only: sign_in_again says to sign in again, with the provider's button", async () => {
    stubApi({
      signedIn: true,
      me: { ...ownerMe, ownerSignIn: { email: false, providers: ["microsoft"] } },
      replies: { "DELETE /api/me": [apiError("sign_in_again", 403)] },
    });
    const { container } = renderAt("/account");
    await heading(a.manage.title);
    fireEvent.click(screen.getByRole("button", { name: a.manage.providerDeleteStart }));
    fireEvent.click(screen.getByRole("button", { name: a.manage.providerDeleteYes }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(a.errors.signInAgain);
    await waitFor(() => {
      expect(document.activeElement?.contains(alert)).toBe(true);
    });
    expect(
      screen.getByRole("link", { name: "Sign in again with Microsoft" }).getAttribute("href"),
    ).toBe("/api/auth/providers/microsoft/start?mode=again");
    expect(screen.getByRole("heading", { level: 1, name: a.manage.title })).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("helper: who manages the family, sign out on this phone only, no delete and no sharing", async () => {
    stubApi({ signedIn: true, me: helperMe });
    const { container } = renderAt("/account");
    await heading(a.manage.title);
    expect(screen.getByText(a.manage.helperBody)).toBeDefined();
    expect(screen.getByRole("button", { name: a.manage.signOut })).toBeDefined();
    // The API refuses a helper's "sign out on all phones": it would sign the owner out too.
    expect(screen.queryByRole("button", { name: a.manage.signOutEverywhere })).toBeNull();
    expect(screen.queryByText(a.manage.everywhereHint)).toBeNull();
    expect(screen.queryByText(a.manage.deleteTitle)).toBeNull();
    expect(screen.queryByRole("button", { name: a.manage.deleteSubmit })).toBeNull();
    expect(screen.queryByRole("link", { name: a.manage.share })).toBeNull();
    expect(screen.queryByText(a.manage.addSignInTitle)).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("family with no owner: today's screen plus Add your own sign-in", async () => {
    stubApi({ signedIn: true });
    const { container } = renderAt("/account");
    await heading(a.manage.title);
    expect(screen.getByText(a.manage.addSignInBody)).toBeDefined();
    expect(screen.getByRole("link", { name: a.manage.addSignIn }).getAttribute("href")).toBe(
      "/account/add-sign-in",
    );
    expect(field(a.manage.deletePinLabel)).toBeDefined();
    expect(screen.queryByRole("link", { name: a.manage.share })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it.each([
    ["linked", a.signInResult.linked, "status"],
    ["already-linked", a.signInResult.alreadyLinked, "alert"],
    ["signed-in-again", a.signInResult.signedInAgain, "status"],
    ["other-account", a.signInResult.otherAccount, "alert"],
  ] as const)(
    "?signin=%s on Account is shown and taken out of the address",
    async (result, text, role) => {
      stubApi({ signedIn: true, me: ownerMe });
      renderAt(`/account?signin=${result}`);
      await heading(a.manage.title);
      const messages = screen.getAllByRole(role).map((el) => el.textContent);
      expect(messages.some((m) => m.includes(text))).toBe(true);
      await waitFor(() => {
        expect(screen.getByTestId("where").textContent).toBe("/account");
      });
    },
  );
});

describe("Change your password", () => {
  async function fill(current: string, next: string, again = next) {
    await heading(a.changePassword.title);
    fireEvent.change(field(a.changePassword.currentLabel), { target: { value: current } });
    fireEvent.change(field(a.changePassword.newLabel), { target: { value: next } });
    fireEvent.change(field(a.changePassword.confirmLabel), { target: { value: again } });
    fireEvent.click(screen.getByRole("button", { name: a.changePassword.submit }));
  }

  it("has the right autocomplete values and no axe violations", async () => {
    stubApi({ signedIn: true, me: ownerMe });
    const { container } = renderAt("/account/password");
    await heading(a.changePassword.title);
    expect(field(a.changePassword.currentLabel).getAttribute("autocomplete")).toBe(
      "current-password",
    );
    expect(field(a.changePassword.newLabel).getAttribute("autocomplete")).toBe("new-password");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("a wrong current password goes on that field", async () => {
    stubApi({
      signedIn: true,
      me: ownerMe,
      replies: { "POST /api/me/password": [apiError("sign_in_failed", 401)] },
    });
    renderAt("/account/password");
    await fill("old one", GOOD_PASSWORD);
    expect((await screen.findByRole("alert")).textContent).toContain(a.errors.wrongCurrentPassword);
    await waitFor(() => {
      expect(document.activeElement).toBe(field(a.changePassword.currentLabel));
    });
  });

  it("changes it and says the other phones are signed out", async () => {
    const api = stubApi({
      signedIn: true,
      me: ownerMe,
      replies: { "POST /api/me/password": [{ status: 200, body: { changed: true } }] },
    });
    renderAt("/account/password");
    await fill("old one", GOOD_PASSWORD);
    expect(await screen.findByText(a.changePassword.done)).toBeDefined();
    expect(api.calls.find((c) => c.url === "/api/me/password")?.body).toEqual({
      currentPassword: "old one",
      newPassword: GOOD_PASSWORD,
    });
  });

  const providerOnly: Partial<MeResponse> = {
    ...ownerMe,
    ownerSignIn: { email: false, providers: [] },
  };
  it.each([
    ["helper", helperMe],
    ["provider-only owner", providerOnly],
  ] as const)("a %s is told it is only for email sign-ins", async (_who, me) => {
    stubApi({ signedIn: true, me });
    renderAt("/account/password");
    await heading(a.changePassword.title);
    expect(screen.getByText(a.changePassword.onlyEmail)).toBeDefined();
    expect(screen.queryByLabelText(a.changePassword.currentLabel)).toBeNull();
  });
});

describe("Add your own sign-in (family with no owner)", () => {
  async function fill(pin = "482 916") {
    await heading(a.addSignIn.title);
    fireEvent.change(field(a.addSignIn.emailLabel), { target: { value: "sam@example.test" } });
    fireEvent.change(field(a.addSignIn.passwordLabel), { target: { value: GOOD_PASSWORD } });
    fireEvent.change(field(a.addSignIn.confirmLabel), { target: { value: GOOD_PASSWORD } });
    fireEvent.change(field(a.addSignIn.pinLabel), { target: { value: pin } });
    fireEvent.click(screen.getByRole("button", { name: a.addSignIn.submit }));
  }

  it("explains what changes for the phones that use the code", async () => {
    stubApi({ signedIn: true });
    const { container } = renderAt("/account/add-sign-in");
    await heading(a.addSignIn.title);
    expect(screen.getByText(a.addSignIn.helpers)).toBeDefined();
    expect(field(a.addSignIn.emailLabel).getAttribute("autocomplete")).toBe("email");
    expect(field(a.addSignIn.passwordLabel).getAttribute("autocomplete")).toBe("new-password");
    const pin = field(a.addSignIn.pinLabel);
    expect(pin.getAttribute("autocomplete")).toBe("current-password");
    expect(pin.getAttribute("inputmode")).toBe("numeric");
    expect(describedText(pin)).toContain(a.addSignIn.pinHint);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("asks for the PIN before sending anything", async () => {
    const api = stubApi({ signedIn: true });
    renderAt("/account/add-sign-in");
    await fill("");
    expect((await screen.findByRole("alert")).textContent).toContain(a.errors.pinMissing);
    await waitFor(() => {
      expect(document.activeElement).toBe(field(a.addSignIn.pinLabel));
    });
    expect(api.calls.some((c) => c.url === "/api/auth/owner/add")).toBe(false);
  });

  it.each([
    ["sign_in_failed", 401, a.errors.wrongPin],
    ["account_locked", 429, a.errors.locked],
  ] as const)(
    "%s goes on the PIN field, as on the other PIN screens",
    async (code, status, text) => {
      stubApi({
        signedIn: true,
        replies: { "POST /api/auth/owner/add": [apiError(code, status)] },
      });
      const { container } = renderAt("/account/add-sign-in");
      await fill();
      expect((await screen.findByRole("alert")).textContent).toContain(text);
      const pin = field(a.addSignIn.pinLabel);
      await waitFor(() => {
        expect(document.activeElement).toBe(pin);
      });
      expect(describedText(pin)).toContain(text);
      expect(screen.queryByText(a.addSignIn.done)).toBeNull();
      expect(await axeViolations(container)).toEqual([]);
    },
  );

  it("adds the sign-in and offers Share with a caregiver", async () => {
    const api = stubApi({
      signedIn: true,
      replies: { "POST /api/auth/owner/add": [{ status: 200, body: { ownerAdded: true } }] },
    });
    renderAt("/account/add-sign-in");
    await fill();
    expect(await screen.findByText(a.addSignIn.done)).toBeDefined();
    expect(screen.getByRole("link", { name: a.addSignIn.share }).getAttribute("href")).toBe(
      "/account/share",
    );
    expect(api.calls.find((c) => c.url === "/api/auth/owner/add")?.body).toEqual({
      email: "sam@example.test",
      password: GOOD_PASSWORD,
      pin: "482916",
    });
  });

  it.each([
    ["email_taken", 409, a.errors.emailTaken],
    ["weak_password", 400, a.errors.weakPassword],
    ["forbidden", 403, a.addSignIn.notNeeded],
  ] as const)("%s is shown in plain words", async (code, status, text) => {
    stubApi({ signedIn: true, replies: { "POST /api/auth/owner/add": [apiError(code, status)] } });
    renderAt("/account/add-sign-in");
    await fill();
    expect((await screen.findByRole("alert")).textContent).toContain(text);
  });

  it.each([
    ["owner", ownerMe],
    ["helper", helperMe],
  ] as const)("an %s session is told the family already has a manager", async (_who, me) => {
    stubApi({ signedIn: true, me });
    renderAt("/account/add-sign-in");
    await heading(a.addSignIn.title);
    expect(screen.getByText(a.addSignIn.notNeeded)).toBeDefined();
    expect(screen.queryByLabelText(a.addSignIn.emailLabel)).toBeNull();
  });
});

describe("offline: the owner screens say they need a connection and do not try", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["/create-family", a.createFamily.needsConnection, a.createFamily.submit],
    ["/sign-in", a.ownerSignIn.needsConnection, a.ownerSignIn.submit],
  ] as const)("%s", async (path, text, button) => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const api = stubApi();
    const { container } = renderAt(path);
    const note = await screen.findByText(text);
    fireEvent.click(screen.getByRole("button", { name: button }));
    await waitFor(() => {
      expect(note.closest(".needs-connection")).toBe(document.activeElement);
    });
    expect(api.calls.some((c) => c.method === "POST")).toBe(false);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("Share with a caregiver: one note, and Set a PIN does not try", async () => {
    const api = stubApi({
      signedIn: true,
      me: ownerMe,
      replies: {
        "GET /api/family/code": [{ status: 200, body: { familyCode: "ABCD EFGH JKMN" } }],
      },
    });
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    renderAt("/account/share");
    const notes = await screen.findAllByText(a.share.needsConnection);
    expect(notes).toHaveLength(1);
    fireEvent.change(field(a.share.pinLabel), { target: { value: "482916" } });
    fireEvent.change(field(a.share.confirmLabel), { target: { value: "482916" } });
    fireEvent.click(screen.getByRole("button", { name: a.share.setPin }));
    await waitFor(() => {
      expect(notes[0]?.closest(".needs-connection")).toBe(document.activeElement);
    });
    expect(api.calls.some((c) => c.url === "/api/family/pin")).toBe(false);
  });
});

describe("new screens keep When to call one tap away", () => {
  it.each(["/create-family", "/forgot-password", "/reset-password", "/sign-in/family-code"])(
    "%s",
    async (path) => {
      stubApi();
      renderAt(path);
      await screen.findByRole("heading", { level: 1 });
      const nav = screen.getByRole("navigation", { name: en.nav.label });
      expect(within(nav).getByRole("link", { name: en.nav.whenToCall }).getAttribute("href")).toBe(
        "/when-to-call",
      );
    },
  );
});
