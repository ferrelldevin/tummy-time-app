import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { trackInputModality } from "./input-modality";
import { rules } from "./test/css-rules";

let stop: (() => void) | undefined;
afterEach(() => {
  stop?.();
  delete document.documentElement.dataset.input;
});

describe("input modality", () => {
  it("a tap marks pointer, a key marks keyboard, a Cmd shortcut or a lone modifier changes nothing", () => {
    stop = trackInputModality();
    const root = document.documentElement;
    expect(root.dataset.input).toBeUndefined();
    window.dispatchEvent(new Event("pointerdown"));
    expect(root.dataset.input).toBe("pointer");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));
    expect(root.dataset.input).toBe("keyboard");
    window.dispatchEvent(new Event("pointerdown"));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "c", metaKey: true }));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Alt", altKey: true }));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", shiftKey: true }));
    expect(root.dataset.input).toBe("pointer");
  });

  it("Option+Tab (Safari's way between buttons) and Ctrl+Tab count as keyboard", () => {
    stop = trackInputModality();
    const root = document.documentElement;
    for (const init of [{ altKey: true }, { altKey: true, shiftKey: true }, { ctrlKey: true }]) {
      window.dispatchEvent(new Event("pointerdown"));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", ...init }));
      expect(root.dataset.input, JSON.stringify(init)).toBe("keyboard");
    }
  });

  it("styles.css hides the outline ring after a tap only, and never on a field", () => {
    const css = readFileSync(join(import.meta.dirname, "styles.css"), "utf8");
    const rule = rules(css).find((r) => r.prelude.startsWith(':root[data-input="pointer"]'));
    expect(rule?.prelude).toContain(":not(input, textarea, select)");
    expect(rule?.body).toMatch(/outline:\s*none/);
  });
});
