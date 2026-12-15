import { cleanup, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { BottomBar } from "../components/BottomBar";
import { en } from "../strings/en";

/**
 * The bottom bar against the design studio's saved picks (docs/design/studio-picks.json, "tabs").
 * The studio's own tabs are Home, Learn, Timer, Log, Family; the file records the two places the
 * app knowingly differs ("departures"), so "tabs" is the app's list and the bar must match it.
 * Home's order and meaning are checked in pages/home/home-order.test.tsx.
 */

const picks = JSON.parse(
  readFileSync(join(import.meta.dirname, "../../../../docs/design/studio-picks.json"), "utf8"),
) as { tabs: string[]; studioTabs: string[]; studio: { nav: string; icons: string } };

/** Where each tab key goes. */
const HREF: Record<string, string> = {
  home: "/",
  lessons: "/lessons",
  timer: "/start-tummy-time",
  log: "/log",
  whenToCall: "/when-to-call",
};

afterEach(cleanup);

describe("the bottom bar follows the studio's tabs", () => {
  it("five tabs, the timer in the middle, as the studio's bar", () => {
    expect(picks.tabs).toHaveLength(picks.studioTabs.length);
    expect(picks.tabs.indexOf("timer")).toBe(picks.studioTabs.indexOf("timer"));
    expect(picks.tabs.indexOf("timer")).toBe(2);
  });

  it("the bar's links are the file's tabs, in its order, with the catalog's words", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <BottomBar />
      </MemoryRouter>,
    );
    const bar = screen.getByRole("navigation", { name: en.nav.label });
    const links = within(bar).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(picks.tabs.map((t) => HREF[t]));
    const words = en.nav as Record<string, string>;
    expect(links.map((a) => a.textContent)).toEqual(picks.tabs.map((t) => words[t]));
  });

  it("keeps the studio's floating pill bar and Phosphor icons", () => {
    expect(picks.studio.nav).toBe("pill");
    expect(picks.studio.icons).toBe("ph");
  });
});
