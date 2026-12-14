import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axeViolations } from "../test/axe";
import { TextField } from "./TextField";

afterEach(cleanup);

describe("TextField", () => {
  it("connects the label to the input", () => {
    render(<TextField label="Your code" />);
    expect(screen.getByLabelText("Your code")).toBeDefined();
  });

  it("marks required fields in words", () => {
    render(<TextField label="Your code" required />);
    expect(screen.getByLabelText("Your code (required)")).toBeDefined();
  });

  it("ties the hint to the input", () => {
    render(<TextField label="Your code" hint="Six letters." />);
    const input = screen.getByLabelText("Your code");
    const hintId = input.getAttribute("aria-describedby");
    expect(hintId).toBeTruthy();
    expect(document.getElementById(hintId ?? "")?.textContent).toBe("Six letters.");
  });

  it("shows the error as text, marks the input invalid and ties them together", () => {
    render(<TextField label="Your code" error="Enter your code." />);
    const input = screen.getByLabelText("Your code");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const errorId = input.getAttribute("aria-describedby");
    expect(document.getElementById(errorId ?? "")?.textContent).toContain("Enter your code.");
  });

  it("is not invalid when there is no error", () => {
    render(<TextField label="Your code" />);
    expect(screen.getByLabelText("Your code").getAttribute("aria-invalid")).toBeNull();
  });

  it("has no axe violations, with or without an error", async () => {
    const { container } = render(
      <>
        <TextField label="One" hint="A hint." />
        <TextField label="Two" error="A problem." />
      </>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it("with enterKeyHint next, Enter moves to the next typed field, skipping buttons", () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => {
      e.preventDefault();
    });
    render(
      <form onSubmit={onSubmit}>
        <TextField label="One" enterKeyHint="next" />
        <button type="button">Show</button>
        <TextField label="Two" type="password" enterKeyHint="done" />
      </form>,
    );
    const one = screen.getByLabelText("One");
    const two = screen.getByLabelText("Two");
    one.focus();
    expect(fireEvent.keyDown(one, { key: "Enter" })).toBe(false);
    expect(document.activeElement).toBe(two);
    // Any other key, or Enter on a field that is not "next", is left alone.
    expect(fireEvent.keyDown(one, { key: "a" })).toBe(true);
    expect(fireEvent.keyDown(two, { key: "Enter" })).toBe(true);
  });

  it("leaves Enter alone on a next field with nothing after it", () => {
    render(
      <form>
        <TextField label="Only" enterKeyHint="next" />
      </form>,
    );
    expect(fireEvent.keyDown(screen.getByLabelText("Only"), { key: "Enter" })).toBe(true);
  });

  it("leaves Enter alone while a word is still being put together (an input method)", () => {
    render(
      <form>
        <TextField label="One" enterKeyHint="next" />
        <TextField label="Two" />
      </form>,
    );
    const one = screen.getByLabelText("One");
    one.focus();
    expect(fireEvent.keyDown(one, { key: "Enter", isComposing: true })).toBe(true);
    expect(document.activeElement).toBe(one);
  });
});
