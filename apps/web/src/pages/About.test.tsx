import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { BUILD_META_NAME } from "../buildCommit";
import { en } from "../strings/en";
import { axeViolations } from "../test/axe";
import { About } from "./About";

afterEach(() => {
  cleanup();
  document.querySelectorAll(`meta[name="${BUILD_META_NAME}"]`).forEach((m) => {
    m.remove();
  });
});

/** Plays the build: index.html carries the label in <meta name="tummy-build"> (tooling/build-id.ts). */
function withBuildLabel(label: string): void {
  const meta = document.createElement("meta");
  meta.setAttribute("name", BUILD_META_NAME);
  meta.setAttribute("content", label);
  document.head.append(meta);
}

const show = () =>
  render(
    <MemoryRouter>
      <About />
    </MemoryRouter>,
  );

const versionLine = () => screen.getByTestId("build-version").textContent;

// Each build carries its commit in index.html, and About reads it back, so anyone can read which
// version a phone runs. A commit, never a date (CLAUDE.md).
describe("About: version line", () => {
  it("shows one plain line with the commit from the build's meta tag", () => {
    withBuildLabel("abc1234");
    show();
    expect(versionLine()).toBe("Version: abc1234");
    expect(versionLine()).toBe(en.about.version.replace("{commit}", "abc1234"));
  });

  it("shows 7 characters of a longer commit, in lowercase", () => {
    withBuildLabel("ABC1234DEF567890");
    show();
    expect(versionLine()).toBe("Version: abc1234");
  });

  it.each([
    ["no meta tag", null],
    ["the e2e label", "e2e-next"],
    ["the Docker default", "local"],
    ["the unfilled placeholder", "%TUMMY_BUILD_ID%"],
    ["a quote-and-script string", '"><script>alert(1)</script>'],
  ])('shows "dev" for %s', (_name, label) => {
    if (label !== null) withBuildLabel(label);
    const { container } = show();
    expect(versionLine()).toBe("Version: dev");
    expect(container.querySelector("script")).toBeNull();
  });

  it("has no date or time in it", () => {
    withBuildLabel("0123456789abcdef0123456789abcdef01234567");
    show();
    expect(versionLine()).not.toMatch(/\d{4}-\d{2}|\d{1,2}[/:]\d{2}/);
  });

  it("has no axe violations", async () => {
    withBuildLabel("abc1234");
    const { container } = show();
    expect(await axeViolations(container)).toEqual([]);
  });
});
