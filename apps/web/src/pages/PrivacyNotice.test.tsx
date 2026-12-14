import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { PHONE_ROWS, SERVER_TABLES } from "../privacy/privacy-coverage";
import { en } from "../strings/en";
import { stubApi } from "../test/api-stub";
import { axeViolations } from "../test/axe";

const t = en.privacy;
const dataMap = readFileSync(join(import.meta.dirname, "../../../../docs/data-map.md"), "utf8");
const schema = readFileSync(join(import.meta.dirname, "../../../api/src/db/schema.ts"), "utf8");

/** The text of the data map between a "## " heading and the next one. */
function part(heading: string): string {
  const start = dataMap.indexOf(`\n## ${heading}\n`);
  if (start < 0) throw new Error(`no "## ${heading}" in docs/data-map.md`);
  const end = dataMap.indexOf("\n## ", start + 1);
  return dataMap.slice(start, end < 0 ? undefined : end);
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  stubApi({ signedIn: false });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the privacy notice matches the data map", () => {
  it("names a line for every server table, and no table that is not in the map", () => {
    const tables = [...part("On the server (database)").matchAll(/^### (.+)$/gm)].map(
      (m) => m[1] ?? "",
    );
    expect(tables.length).toBeGreaterThan(0);
    expect([...tables].sort()).toEqual(Object.keys(SERVER_TABLES).sort());
  });

  it("covers every table the database actually has", () => {
    const real = [...schema.matchAll(/pgTable\(\s*"([a-z_]+)"/g)].map((m) => m[1] ?? "");
    expect(real.length).toBeGreaterThan(0);
    expect([...real].sort()).toEqual(Object.keys(SERVER_TABLES).sort());
  });

  it("names a line for every row of the phone tables, in the map's order", () => {
    const rows = [...part("On the phone").matchAll(/^\| ([^|]+?) \|/gm)]
      .map((m) => m[1] ?? "")
      .filter((where) => where !== "Where" && !/^-+$/.test(where));
    expect(rows).toEqual(PHONE_ROWS.map(([where]) => where));
  });

  it("every line it points to exists, and every saved line is pointed to", () => {
    const pointed = new Set(Object.values(SERVER_TABLES).flatMap((keys) => keys ?? []));
    expect(pointed).toEqual(new Set(Object.keys(t.saved)));
    const onPhone = new Set(PHONE_ROWS.flatMap(([, keys]) => keys ?? []));
    expect(onPhone).toEqual(new Set(Object.keys(t.phone)));
  });

  it("says research is off while the map says it is off", () => {
    expect(dataMap).toMatch(/\*\*Switched off:\*\*/);
    expect(t.research).toMatch(/switched off/);
  });
});

describe("the Your privacy screen", () => {
  it("opens from About and shows the draft label, every line and the marked gap", async () => {
    renderAt("/about");
    const link = await screen.findByRole("link", { name: en.about.privacyLink });
    expect(link.getAttribute("href")).toBe("/privacy");
    link.click();
    expect(await screen.findByRole("heading", { level: 1, name: t.title })).toBeDefined();
    expect(screen.getByText(t.draft)).toBeDefined();
    for (const group of [t.saved, t.phone, t.never, t.who, t.remove]) {
      for (const line of Object.values(group)) expect(screen.getByText(line)).toBeDefined();
    }
    expect(screen.getByText(t.contact)).toBeDefined();
  });

  it("is linked from the account screen", async () => {
    stubApi({ signedIn: true });
    renderAt("/account");
    expect((await screen.findByRole("link", { name: t.link })).getAttribute("href")).toBe(
      "/privacy",
    );
  });

  it("has a heading and a list for each part", async () => {
    renderAt("/privacy");
    await screen.findByRole("heading", { level: 1, name: t.title });
    const main = screen.getByRole("main");
    for (const [title, group] of [
      [t.savedTitle, t.saved],
      [t.phoneTitle, t.phone],
      [t.neverTitle, t.never],
      [t.whoTitle, t.who],
      [t.removeTitle, t.remove],
    ] as const) {
      const section = within(main).getByRole("region", { name: title });
      expect(within(section).getAllByRole("listitem")).toHaveLength(Object.keys(group).length);
    }
  });

  it("has no axe violations", async () => {
    const { container } = renderAt("/privacy");
    await screen.findByRole("heading", { level: 1, name: t.title });
    expect(await axeViolations(container)).toEqual([]);
  });

  it("About no longer says that no names are kept", () => {
    expect(en.about.privacyBody).not.toMatch(/^No names/);
    expect(en.about.privacyBody).not.toMatch(/full names/i);
    expect(en.about.privacyBody).toMatch(/first names/);
  });
});
