import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../../App";
import { wipeLocalData } from "../../log/local-data";
import { en } from "../../strings/en";
import { stubApi } from "../../test/api-stub";

/**
 * Issue #110: tapping Log while a family code sign-in is still finishing must still end on
 * "Who is using this phone?". The Log screen opened signed out has to follow the session when it
 * turns to signed in, rather than having already left for another address. Made-up code and PIN.
 */

const a = en.account;

/** The address on screen, read after each render. */
let path = "";
function WhereAmI() {
  path = useLocation().pathname;
  return null;
}

function renderAt(start: string) {
  return render(
    <MemoryRouter initialEntries={[start]}>
      <WhereAmI />
      {/* Stands for any link to the log. The bar's Log tab, where issue #110 was found, became
          part of the Timer (Dec 30); the Log screen must still follow the session whichever link
          opened it. */}
      <Link to="/log" data-testid="to-log">
        log
      </Link>
      <App />
    </MemoryRouter>,
  );
}

/** A new family code phone: nobody has said who they are yet, and the family has no one else. */
const noCaregiversYet = {
  "GET /api/caregivers": [
    { status: 200, body: { caregivers: [] } },
    { status: 200, body: { caregivers: [] } },
  ],
};

function logLink() {
  return screen.getByTestId("to-log");
}

function setActEnvironment(on: boolean) {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = on;
}

afterEach(async () => {
  setActEnvironment(true);
  cleanup();
  await wipeLocalData();
  vi.unstubAllGlobals();
});

describe("tapping Log while a sign-in is finishing (issue #110)", () => {
  it("the Log opened signed out shows the caregiver picker once the session says signed in", async () => {
    // Opened with no signal and no copy of the log: signed out, so the Log shows Welcome.
    const api = stubApi({
      me: { caregiver: null },
      replies: { "GET /api/me": ["network-error"], ...noCaregiversYet },
    });
    renderAt("/log");
    expect(await screen.findByRole("heading", { level: 1, name: a.welcome.title })).toBeDefined();

    // The server now says signed in (as it does the moment a sign-in finishes), and the session
    // asks again. The Log has to follow, with no new tap.
    api.setSignedIn(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: en.caregivers.whoTitle }),
    ).toBeDefined();
    expect(path).toBe("/log");
  });

  it("a tap on Log just before the session answers still ends on the caregiver picker", async () => {
    let answerMe: () => void = () => undefined;
    let meCalls = 0;
    const api = stubApi({ me: { caregiver: null }, replies: noCaregiversYet });
    const stubbed = globalThis.fetch;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string, init?: RequestInit) => {
        if (input === "/api/auth/sign-in/finish") {
          api.setSignedIn(true);
          return Response.json({ signedIn: true });
        }
        // The session's ask after the sign-in (the second /api/me) waits until the test says.
        // Its body is read without waiting on a stream, so the answer lands in one go.
        if (input === "/api/me" && ++meCalls === 2) {
          const real = await stubbed(input, init);
          const body: unknown = await real.json();
          return new Promise((resolve) => {
            answerMe = () => {
              resolve({ ok: real.ok, status: real.status, json: () => Promise.resolve(body) });
            };
          });
        }
        return stubbed(input, init);
      }),
    );
    renderAt("/sign-in/family-code");
    await screen.findByRole("heading", { level: 1, name: a.signIn.title });
    fireEvent.change(screen.getByLabelText(a.signIn.codeLabel, { exact: false }), {
      target: { value: "ABCD EFGH JKMN" },
    });
    fireEvent.change(screen.getByLabelText(a.signIn.pinLabel, { exact: false }), {
      target: { value: "482916" },
    });
    fireEvent.click(screen.getByRole("button", { name: a.signIn.submit }));
    await screen.findByRole("button", { name: a.signIn.submitting });
    await vi.waitFor(
      () => {
        expect(meCalls).toBe(2);
      },
      { timeout: 4000 },
    );

    // From here React runs as in a browser, not inside act(), so its steps can interleave with
    // the session's answer the way they did on the phone. The answer comes the moment the
    // tapped Log screen is on the page, before React's follow-up work for it has run.
    setActEnvironment(false);
    const seen = new MutationObserver(() => {
      if (screen.queryByRole("heading", { level: 1, name: a.signIn.title }) === null) {
        seen.disconnect();
        answerMe();
      }
    });
    seen.observe(document.body, { childList: true, subtree: true });
    logLink().click();
    await vi.waitFor(
      () => {
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en.caregivers.whoTitle);
      },
      { timeout: 4000 },
    );
    seen.disconnect();
    expect(path).toBe("/log");
  });
});
