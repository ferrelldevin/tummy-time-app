import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { en } from "../strings/en";
import { axeViolations } from "../test/axe";
import { About } from "./About";

afterEach(cleanup);

const show = () =>
  render(
    <MemoryRouter>
      <About />
    </MemoryRouter>,
  );

// Each build is stamped with its commit (vite.config.ts, __BUILD_COMMIT__), so anyone can read
// which version a phone runs. A commit, never a date (CLAUDE.md).
describe("About: version line", () => {
  it("the build constant is a 7-character commit or dev", () => {
    expect(__BUILD_COMMIT__).toMatch(/^([0-9a-f]{7}|dev)$/);
  });

  it("shows one plain line with this build's commit", () => {
    show();
    const line = screen.getByTestId("build-version");
    expect(line.textContent).toBe(`Version: ${__BUILD_COMMIT__}`);
    expect(line.textContent).toBe(en.about.version.replace("{commit}", __BUILD_COMMIT__));
  });

  it("has no date or time in it", () => {
    show();
    const text = screen.getByTestId("build-version").textContent;
    expect(text).not.toMatch(/\d{4}-\d{2}|\d{1,2}[/:]\d{2}/);
  });

  it("has no axe violations", async () => {
    const { container } = show();
    expect(await axeViolations(container)).toEqual([]);
  });
});
