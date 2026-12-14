import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CAREGIVERS_MAX, type Caregiver, type CaregiverListItem } from "@tummy/shared";
import { App } from "../../App";
import { tipsFor } from "../../caregivers/caregivers";
import { wipeLocalData } from "../../log/local-data";
import { en } from "../../strings/en";
import { apiError, helperMe, ownerMe, stubApi } from "../../test/api-stub";
import { axeViolations } from "../../test/axe";

/**
 * The caregiver screens (ADR 0015) in jsdom, with the API stubbed. Made-up names only. The demo
 * flow (src/demo/demo-owner-flow.test.tsx) runs the whole first-time path against the demo server.
 */

const c = en.caregivers;

const OWNER: Caregiver = {
  id: "0d3e5a10-0000-4000-8000-c00000000010",
  name: "Robin",
  relationship: "father",
  isOwner: true,
  basicsDone: true,
};
const NANA: Caregiver = {
  id: "0d3e5a10-0000-4000-8000-c00000000011",
  name: "Nana",
  relationship: "grandparent",
  isOwner: false,
  basicsDone: false,
};
const KAI: Caregiver = {
  id: "0d3e5a10-0000-4000-8000-c00000000012",
  name: "Kai",
  relationship: "other-caregiver",
  isOwner: false,
  basicsDone: true,
};
const ENTRY_ID = "0d3e5a10-0000-4000-8000-e00000000001";

function list(caregivers: CaregiverListItem[], times = 4) {
  return Array.from({ length: times }, () => ({ status: 200, body: { caregivers } }));
}

/** A pull with one entry by Nana an hour ago, and one with no caregiver (saved before names). */
function logPull() {
  const hourAgo = new Date(Date.now() - 60 * 60_000).toISOString();
  const twoHoursAgo = new Date(Date.now() - 120 * 60_000).toISOString();
  return [
    {
      status: 200,
      body: {
        entries: [
          {
            id: ENTRY_ID,
            startedAt: hourAgo,
            durationSeconds: 300,
            caregiverId: NANA.id,
            rev: 1,
            deletedAt: null,
          },
          {
            id: "0d3e5a10-0000-4000-8000-e00000000002",
            startedAt: twoHoursAgo,
            durationSeconds: 120,
            caregiverId: null,
            rev: 2,
            deletedAt: null,
          },
        ],
        latestRev: 2,
        more: false,
      },
    },
  ];
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

function main() {
  return within(screen.getByRole("main"));
}

afterEach(async () => {
  cleanup();
  await wipeLocalData();
  vi.unstubAllGlobals();
});

describe("Who is using this phone?", () => {
  it("stands before the log until the person says who they are, with no axe violations", async () => {
    stubApi({
      signedIn: true,
      me: { ...helperMe, caregiver: null },
      replies: {
        "GET /api/caregivers": list([OWNER, NANA, KAI]),
        [`POST /api/caregivers/${KAI.id}/choose`]: [{ status: 200, body: KAI }],
      },
    });
    const { container } = renderAt("/log");
    await screen.findByRole("heading", { level: 1, name: c.whoTitle });
    expect(screen.getByText(c.sharedNotice)).toBeDefined();
    // A family-code phone is never offered the owner's name.
    expect(screen.queryByRole("radio", { name: /Robin/ })).toBeNull();
    expect(screen.getByRole("radio", { name: "Nana (Grandparent)" })).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);

    // Nothing picked: the error is in words, and the name field is not shown yet.
    fireEvent.click(screen.getByRole("button", { name: c.submit }));
    expect(await screen.findByText(c.errors.pickMissing, { exact: false })).toBeDefined();
    expect(screen.queryByLabelText(c.nameLabel, { exact: false })).toBeNull();
    // Focus is on the first choice, and every choice names the error itself.
    const radios = screen.getAllByRole("radio");
    expect(document.activeElement).toBe(radios[0]);
    for (const radio of radios) {
      const id = radio.getAttribute("aria-describedby") ?? "";
      expect(document.getElementById(id)?.textContent).toContain(c.errors.pickMissing);
    }
  });

  it("someone who used the code before picks their name and goes on (basics already done)", async () => {
    const stub = stubApi({
      signedIn: true,
      me: { ...helperMe, caregiver: null },
      replies: {
        "GET /api/caregivers": list([NANA, KAI]),
        [`POST /api/caregivers/${KAI.id}/choose`]: [{ status: 200, body: KAI }],
        // After the pick, /api/me answers who this is.
        "GET /api/me": [
          {
            status: 200,
            body: {
              signedIn: true,
              phonesSignedIn: 1,
              codePhones: 1,
              ...helperMe,
              caregiver: null,
            },
          },
          {
            status: 200,
            body: { signedIn: true, phonesSignedIn: 1, codePhones: 1, ...helperMe, caregiver: KAI },
          },
        ],
      },
    });
    renderAt("/log");
    await screen.findByRole("heading", { level: 1, name: c.whoTitle });
    fireEvent.click(screen.getByRole("radio", { name: "Kai (Sitter or other caregiver)" }));
    fireEvent.click(screen.getByRole("button", { name: c.submit }));
    await screen.findByRole("heading", { level: 1, name: en.log.title });
    expect(stub.calls.some((call) => call.url === `/api/caregivers/${KAI.id}/choose`)).toBe(true);
  });

  it("someone new must give a name and who they are; the name has the server's limits", async () => {
    stubApi({
      signedIn: true,
      me: { caregiver: null },
      replies: {
        "GET /api/caregivers": list([]),
        "POST /api/caregivers": [apiError("too_many_caregivers", 400)],
      },
    });
    renderAt("/log");
    await screen.findByRole("heading", { level: 1, name: c.whoTitle });
    // No one yet: straight to the name, no list to pick from.
    const name = screen.getByLabelText(c.nameLabel, { exact: false, selector: "input" });
    fireEvent.click(screen.getByRole("button", { name: c.submit }));
    expect(await screen.findAllByText(c.errors.nameMissing, { exact: false })).not.toHaveLength(0);
    expect(screen.getAllByText(c.errors.relationshipMissing, { exact: false })).not.toHaveLength(0);
    expect(document.activeElement).toBe(name);

    fireEvent.change(name, { target: { value: "x".repeat(41) } });
    fireEvent.click(screen.getByRole("button", { name: c.submit }));
    expect(await screen.findAllByText(c.errors.nameTooLong, { exact: false })).not.toHaveLength(0);

    fireEvent.change(name, { target: { value: `Kai${String.fromCodePoint(0x202e)}` } });
    fireEvent.click(screen.getByRole("button", { name: c.submit }));
    expect(await screen.findAllByText(c.errors.nameNotAllowed, { exact: false })).not.toHaveLength(
      0,
    );

    // With a good name but no answer to who they are, focus goes to the first of those choices,
    // which names the error.
    fireEvent.change(name, { target: { value: "Kai" } });
    fireEvent.click(screen.getByRole("button", { name: c.submit }));
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getAllByRole("radio")[0]);
    });
    const firstRelationship = screen.getAllByRole("radio")[0];
    const errorId = firstRelationship?.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(errorId)?.textContent).toContain(c.errors.relationshipMissing);

    // Picking one clears that error, so no choice still names it.
    fireEvent.click(screen.getByRole("radio", { name: c.relationships.grandparent }));
    expect(screen.queryAllByText(c.errors.relationshipMissing, { exact: false })).toHaveLength(0);
    for (const radio of screen.getAllByRole("radio")) {
      expect(radio.getAttribute("aria-describedby")).toBeNull();
    }

    // A full family is told so in words.
    fireEvent.click(screen.getByRole("button", { name: c.submit }));
    expect(await screen.findByText(c.errors.tooMany, { exact: false })).toBeDefined();
  });

  it("an owner in a family full of helpers only says their name, and gets through", async () => {
    const helpers: Caregiver[] = Array.from({ length: CAREGIVERS_MAX }, (_, i) => ({
      ...NANA,
      id: `0d3e5a10-0000-4000-8000-${String(100000000000 + i)}`,
      name: `Helper ${String(i)}`,
    }));
    const stub = stubApi({
      signedIn: true,
      me: { ...ownerMe, caregiver: null },
      replies: {
        "GET /api/caregivers": list(helpers),
        "POST /api/caregivers": [{ status: 200, body: OWNER }],
        "GET /api/me": [
          {
            status: 200,
            body: { signedIn: true, phonesSignedIn: 1, codePhones: 0, ...ownerMe, caregiver: null },
          },
          {
            status: 200,
            body: {
              signedIn: true,
              phonesSignedIn: 1,
              codePhones: 0,
              ...ownerMe,
              caregiver: OWNER,
            },
          },
        ],
      },
    });
    renderAt("/log");
    await screen.findByRole("heading", { level: 1, name: c.whoTitle });
    // The owner is never offered a helper's name: straight to their own.
    expect(screen.queryByRole("radio", { name: /Helper/ })).toBeNull();
    fireEvent.change(screen.getByLabelText(c.nameLabel, { exact: false, selector: "input" }), {
      target: { value: "Robin" },
    });
    fireEvent.click(screen.getByRole("radio", { name: c.relationships.father }));
    fireEvent.click(screen.getByRole("button", { name: c.submit }));
    await screen.findByRole("heading", { level: 1, name: en.log.title });
    expect(stub.calls.some((call) => call.url === "/api/caregivers")).toBe(true);
  });

  it("never stands before Account, which says no one on this phone has said who they are", async () => {
    stubApi({ signedIn: true, me: { caregiver: null } });
    renderAt("/account");
    await screen.findByRole("heading", { level: 1, name: en.account.manage.title });
    expect(screen.getByText(c.nobodyYet)).toBeDefined();
  });
});

describe("the log and each entry", () => {
  it("says who logged each tummy time, and opens an entry", async () => {
    stubApi({
      signedIn: true,
      replies: {
        "GET /api/caregivers": list([OWNER, NANA]),
        "GET /api/logs?since=0": logPull(),
      },
    });
    const { container } = renderAt("/log");
    expect(await screen.findByText("By Nana")).toBeDefined();
    // Saved before names were added: "Someone", never a guess.
    expect(screen.getByText("By Someone")).toBeDefined();
    const [byNana] = main().getAllByRole("link", { name: /5 minutes/ });
    if (!byNana) throw new Error("no entry by Nana");
    fireEvent.click(byNana);
    await screen.findByRole("heading", { level: 1, name: c.entry.title });
    expect(screen.getByText(c.entry.by)).toBeDefined();
    expect(await screen.findByText("Nana")).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("an entry that is not there says so", async () => {
    stubApi({ signedIn: true, replies: { "GET /api/caregivers": list([]) } });
    renderAt("/log/entries/0d3e5a10-0000-4000-8000-e000000000ff");
    expect(await screen.findByText(c.entry.notFound)).toBeDefined();
  });

  it("offers Finish the basics to someone who skipped them", async () => {
    stubApi({
      signedIn: true,
      me: { caregiver: NANA },
      replies: { "GET /api/caregivers": list([NANA]) },
    });
    renderAt("/log");
    const link = await screen.findByRole("link", { name: c.finishBasics });
    expect(link.getAttribute("href")).toBe("/new-caregiver/basics");
  });
});

describe("Who is logging", () => {
  it("the owner sees each person's facts, with no ranking, and opens one person's times", async () => {
    stubApi({
      signedIn: true,
      me: { ...ownerMe, caregiver: OWNER },
      replies: {
        "GET /api/caregivers": list([OWNER, NANA, KAI]),
        "GET /api/logs?since=0": logPull(),
      },
    });
    const { container } = renderAt("/account/who-is-logging");
    await screen.findByRole("heading", { level: 1, name: c.whoLogging.title });
    const nana = (await screen.findByRole("link", { name: "Nana (Grandparent)" })).closest(".card");
    if (!(nana instanceof HTMLElement)) throw new Error("no card for Nana");
    expect(within(nana).getByText(c.whoLogging.basicsNotDone)).toBeDefined();
    expect(await within(nana).findByText("Last 7 days: 1 session")).toBeDefined();
    const robin = screen.getByRole("link", { name: "Robin (Dad)" }).closest(".card");
    if (!(robin instanceof HTMLElement)) throw new Error("no card for Robin");
    expect(within(robin).getByText(c.whoLogging.manager)).toBeDefined();
    expect(within(robin).getByText(c.whoLogging.never)).toBeDefined();
    // Listed in the order they joined, not by how much they log.
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Robin (Dad)",
      "Nana (Grandparent)",
      "Kai (Sitter or other caregiver)",
    ]);
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.click(screen.getByRole("link", { name: "Nana (Grandparent)" }));
    await screen.findByRole("heading", { level: 1, name: "Times logged by Nana" });
    expect(await screen.findByRole("link", { name: /5 minutes/ })).toBeDefined();
    expect(screen.queryByRole("link", { name: /2 minutes/ })).toBeNull();
  });

  it("leaves out the basics line for anyone the server keeps it from", async () => {
    stubApi({
      signedIn: true,
      me: { ...ownerMe, caregiver: OWNER },
      replies: {
        "GET /api/caregivers": list([OWNER, { ...NANA, basicsDone: null }]),
        "GET /api/logs?since=0": logPull(),
      },
    });
    renderAt("/account/who-is-logging");
    const nana = (await screen.findByRole("link", { name: "Nana (Grandparent)" })).closest(".card");
    if (!(nana instanceof HTMLElement)) throw new Error("no card for Nana");
    expect(within(nana).queryByText(c.whoLogging.basicsDone)).toBeNull();
    expect(within(nana).queryByText(c.whoLogging.basicsNotDone)).toBeNull();
  });

  it("a helper is told only the manager can see it", async () => {
    stubApi({
      signedIn: true,
      me: { ...helperMe, caregiver: KAI },
      replies: { "GET /api/caregivers": list([OWNER, KAI]) },
    });
    renderAt("/account/who-is-logging");
    expect(await screen.findByText(c.whoLogging.onlyManager)).toBeDefined();
    expect(screen.queryByText("Robin (Dad)")).toBeNull();
  });

  it("Account links to it for the owner, and to changing the person for a code phone", async () => {
    stubApi({ signedIn: true, me: { ...ownerMe, caregiver: OWNER } });
    renderAt("/account");
    expect(await screen.findByText("On this phone: Robin (Dad)")).toBeDefined();
    expect(main().getByRole("link", { name: c.whoLogging.accountLink })).toBeDefined();
    expect(main().queryByRole("link", { name: c.changePerson })).toBeNull();
  });
});

describe("the hook for tips", () => {
  it("gives nothing yet, for anyone", () => {
    expect(tipsFor(NANA)).toEqual([]);
    expect(tipsFor(null)).toEqual([]);
  });
});

describe("the short start", () => {
  it("Done marks the basics finished and goes back to the log", async () => {
    const stub = stubApi({
      signedIn: true,
      me: { caregiver: NANA },
      replies: {
        "GET /api/caregivers": list([NANA]),
        "POST /api/caregivers/me/basics-done": [
          { status: 200, body: { ...NANA, basicsDone: true } },
        ],
      },
    });
    const { container } = renderAt("/new-caregiver/basics");
    await screen.findByRole("heading", { level: 1, name: c.basics.title });
    expect(screen.getByText(en.draftLabel)).toBeDefined();
    expect(screen.getByText(c.basics.emergency)).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(main().getByRole("link", { name: c.basics.next }));
    await screen.findByRole("heading", { level: 1, name: c.howToLog.title });
    fireEvent.click(screen.getByRole("button", { name: c.howToLog.done }));
    await screen.findByRole("heading", { level: 1, name: en.log.title });
    await waitFor(() => {
      expect(stub.calls.some((call) => call.url === "/api/caregivers/me/basics-done")).toBe(true);
    });
  });
});
