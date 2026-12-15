import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { contrastRatio, luminance } from "../design/contrast";
import { timer } from "../log/timer";
import { planStore } from "../plan/store";
import { en } from "../strings/en";
import { stubApi } from "../test/api-stub";
import { axeViolations } from "../test/axe";
import { rules } from "../test/css-rules";

/**
 * The "Baby crying?" coach after its design pass: the step header (words and dots), the
 * breathing guide, and the idea rows. The walk itself (breathe, try, how, the two ends, the
 * timer links, the draft labels) is tested in demo-screens.test.tsx and
 * BabyCrying.signoff.test.tsx; this file checks what the design pass added.
 */
const t = en.babyCrying;

function renderCoach() {
  return render(
    <MemoryRouter initialEntries={["/baby-crying"]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  planStore.clear();
  stubApi({ signedIn: false });
});

afterEach(() => {
  cleanup();
  timer.stop(Date.now());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Moves the breathing on by n half-breaths (4 seconds each). Needs fake timers. */
async function halves(n: number) {
  for (let i = 0; i < n; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
  }
}

function stage(container: HTMLElement): HTMLElement {
  const el = container.querySelector<HTMLElement>(".breathe__stage");
  if (!el) throw new Error("no breathing guide");
  return el;
}

function circle(container: HTMLElement): HTMLElement {
  const el = container.querySelector<HTMLElement>(".breathe__circle");
  if (!el) throw new Error("no breathing circle");
  return el;
}

/** How many breath dots are filled in. */
function breathDotsDone(container: HTMLElement): number {
  return stage(container).querySelectorAll(".dots__dot--done").length;
}

describe("the coach's step header", () => {
  it("shows the step in words and in three dots that screen readers skip", () => {
    const { container } = renderCoach();
    const header = container.querySelector(".guided-progress");
    expect(header?.textContent).toBe(t.stepLabel.replace("{n}", "1").replace("{total}", "3"));
    const dots = header?.querySelector(".dots");
    expect(dots?.getAttribute("aria-hidden")).toBe("true");
    expect(dots?.querySelectorAll(".dots__dot")).toHaveLength(3);
    expect(dots?.querySelectorAll(".dots__dot--on")).toHaveLength(1);
  });

  it("moves the dots on with the steps", async () => {
    vi.useFakeTimers();
    const { container } = renderCoach();
    fireEvent.click(screen.getByRole("button", { name: t.breatheStart }));
    await halves(7);
    fireEvent.click(screen.getByRole("button", { name: t.breatheDone }));
    const header = container.querySelector(".guided-progress");
    expect(header?.querySelector(".guided-progress__text")?.textContent).toBe("Step 2 of 3");
    expect(header?.querySelectorAll(".dots__dot--done")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: t.ideas[2] }));
    expect(header?.querySelectorAll(".dots__dot--done")).toHaveLength(2);
  });
});

describe("the breathing guide", () => {
  it("is hidden from screen readers and holds nothing to tap", () => {
    const { container } = renderCoach();
    const guide = stage(container);
    expect(guide.getAttribute("aria-hidden")).toBe("true");
    expect(guide.querySelectorAll("a, button, input, [tabindex]")).toHaveLength(0);
  });

  it("keeps the words on the page: the body line and one status line, not a live region per word", async () => {
    vi.useFakeTimers();
    const { container } = renderCoach();
    expect(screen.getByText(t.breatheBody)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: t.breatheStart }));
    // The app shell has live regions of its own; the coach adds exactly one.
    const coach = container.querySelector(".coach");
    const live = () =>
      coach?.querySelectorAll('[role="status"], [role="alert"], [aria-live]') ?? [];
    expect(live()).toHaveLength(1);
    expect(live()[0]?.textContent).toBe(`Breath 1 of 3. ${t.breatheIn}`);
    await halves(1);
    expect(live()[0]?.textContent).toBe(t.breatheOut);
    expect(live()).toHaveLength(1);
  });

  it("grows on breathe in and shrinks on breathe out, with the same word inside", async () => {
    vi.useFakeTimers();
    const { container } = renderCoach();
    // Before it starts: no in or out, and no word (the button says "Start breathing").
    expect(circle(container).className).toBe("breathe__circle");
    expect(circle(container).querySelector(".breathe__word")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: t.breatheStart }));
    expect(circle(container).classList.contains("breathe__circle--in")).toBe(true);
    expect(circle(container).textContent).toBe(t.breatheIn);
    await halves(1);
    expect(circle(container).classList.contains("breathe__circle--out")).toBe(true);
    expect(circle(container).textContent).toBe(t.breatheOut);
  });

  it("fills one breath dot per breath, and all three at the end", async () => {
    vi.useFakeTimers();
    const { container } = renderCoach();
    expect(breathDotsDone(container)).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: t.breatheStart }));
    expect(breathDotsDone(container)).toBe(0);
    await halves(2);
    expect(breathDotsDone(container)).toBe(1);
    await halves(2);
    expect(breathDotsDone(container)).toBe(2);
    await halves(3);
    expect(breathDotsDone(container)).toBe(3);
    expect(stage(container).querySelectorAll(".dots__dot--on")).toHaveLength(0);
    expect(circle(container).classList.contains("breathe__circle--done")).toBe(true);
    expect(circle(container).textContent).toBe(t.breatheDone);
  });
});

describe("the breathing guide with reduced motion (styles.css)", () => {
  const css = readFileSync(join(import.meta.dirname, "..", "styles.css"), "utf8");
  const all = rules(css);
  const breathe = all.filter((r) => r.prelude.includes(".breathe"));
  const NO_PREF = /prefers-reduced-motion:\s*no-preference/;
  const REDUCE = /prefers-reduced-motion:\s*reduce/;

  it("moves only when the phone allows motion", () => {
    expect(breathe.length).toBeGreaterThan(3);
    const moving = breathe.filter((r) =>
      /(^|;)\s*(transition|animation|transform)\s*:/.test(r.body),
    );
    expect(moving.length).toBeGreaterThan(0);
    const loose = moving.filter((r) => !r.within.some((w) => NO_PREF.test(w)));
    expect(loose.map((r) => r.prelude)).toEqual([]);
  });

  it("gives a still cue instead: a thick ring on breathe in, a thin one on breathe out", () => {
    const still = (selector: string) =>
      all.find((r) => r.prelude === selector && r.within.some((w) => REDUCE.test(w)))?.body ?? "";
    const inside = still(".breathe__circle--in");
    const outside = still(".breathe__circle--out");
    expect(inside).toMatch(/box-shadow:\s*inset 0 0 0 0\.375rem var\(--color-primary\)/);
    expect(outside).toMatch(/box-shadow:\s*inset 0 0 0 0\.125rem var\(--color-primary\)/);
    for (const body of [inside, outside]) {
      expect(body).not.toMatch(/transition|animation|transform/);
    }
  });

  it("gives the circle a real edge in Windows contrast themes, which drop its shadow", () => {
    const forced = all.find(
      (r) =>
        r.prelude === ".breathe__circle" && r.within.includes("@media (forced-colors: active)"),
    );
    expect(forced?.body).toMatch(/border:[^;]*CanvasText/);
  });

  it("keeps each idea row at least 44 px tall", () => {
    const idea = all.find((r) => r.prelude === ".idea" && r.within.length === 0);
    const rem = /min-height:\s*([0-9.]+)rem/.exec(idea?.body ?? "")?.[1];
    expect(Number(rem) * 16).toBeGreaterThanOrEqual(44);
  });
});

/**
 * Reads a CSS length as px (1rem = 16 px): var(--x) is swapped for its value, min(Nrem, M%) for
 * its rem cap (the largest the circle gets; the room and the paint both grow with the same size,
 * so the cap is a fair sample), max(a, b) for the larger of two lengths (the circle's floor sits
 * under the cap, so the cap is still the sample), and the rest is plain arithmetic.
 */
function cssPx(src: string, vars: Record<string, string>): number {
  let text = src;
  for (let i = 0; text.includes("var("); i += 1) {
    if (i > 20) throw new Error(`Cannot resolve ${src}`);
    text = text.replace(/var\((--[a-z0-9-]+)\)/g, (_, name: string) => {
      const value = vars[name];
      if (value === undefined) throw new Error(`No value for ${name}`);
      return `(${value})`;
    });
  }
  text = text
    .replace(/min\(\s*([0-9.]+)rem\s*,\s*[0-9.]+%\s*\)/g, (_, rem: string) =>
      String(Number(rem) * 16),
    )
    .replace(/([0-9.]+)rem/g, (_, rem: string) => String(Number(rem) * 16))
    .replace(/max\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\)/g, (_, a: string, b: string) =>
      String(Math.max(Number(a), Number(b))),
    )
    .replace(/calc/g, "");
  const tokens = text.match(/[0-9]*\.?[0-9]+|[-+*/()]/g) ?? [];
  if (tokens.join("") !== text.replace(/\s+/g, "")) throw new Error(`Cannot read ${src}`);
  let at = 0;
  const factor = (): number => {
    const tok = tokens[at++];
    if (tok === "(") {
      const value = sum();
      at += 1;
      return value;
    }
    if (tok === "-") return -factor();
    return Number(tok);
  };
  const product = (): number => {
    let value = factor();
    while (tokens[at] === "*" || tokens[at] === "/") {
      const op = tokens[at++];
      const right = factor();
      value = op === "*" ? value * right : value / right;
    }
    return value;
  };
  const sum = (): number => {
    let value = product();
    while (tokens[at] === "+" || tokens[at] === "-") {
      const op = tokens[at++];
      const right = product();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  };
  const value = sum();
  if (at !== tokens.length || Number.isNaN(value)) throw new Error(`Cannot read ${src}`);
  return value;
}

/** Splits a list value (like box-shadow) on the commas that are not inside brackets. */
function splitList(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i += 1) {
    if (value[i] === "(") depth += 1;
    else if (value[i] === ")") depth -= 1;
    else if (value[i] === "," && depth === 0) {
      parts.push(value.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(value.slice(start).trim());
  return parts;
}

describe("the breathing circle's halo never covers the breath dots (styles.css)", () => {
  // Found in review: on "Breathe in" the grown halo reached about 51 px below the circle, but the
  // dots started 36 px below it, so the halo painted over them. This reads what the CSS paints
  // (the circle's size, its widest halo, how far it grows) on its own and checks the room kept
  // around the circle against it, so a new size, halo or grow value cannot bring the bug back.
  const css = readFileSync(join(import.meta.dirname, "..", "styles.css"), "utf8");
  const tokens = readFileSync(join(import.meta.dirname, "..", "design", "tokens.css"), "utf8");
  const all = rules(css);
  const NO_PREF = /prefers-reduced-motion:\s*no-preference/;
  const top = (prelude: string) =>
    all.find((r) => r.prelude === prelude && r.within.length === 0)?.body ?? "";
  const decl = (body: string, prop: string) => {
    const value = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`).exec(body)?.[1]?.trim();
    if (!value) throw new Error(`No ${prop} in ${body}`);
    return value;
  };
  const stageBody = top(".breathe__stage");
  const circleBody = top(".breathe__circle");
  const vars: Record<string, string> = Object.fromEntries(
    [...`${tokens};${stageBody}`.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [
      m[1] ?? "",
      (m[2] ?? "").trim(),
    ]),
  );
  const px = (src: string) => cssPx(src, vars);

  /** The widest plain halo (a "0 0 0 <spread>" shadow) in a rule's box-shadow, in px. */
  const widestHalo = (body: string) =>
    Math.max(
      ...splitList(decl(body, "box-shadow"))
        .filter((part) => part.startsWith("0 0 0 "))
        .map((part) => px(part.slice("0 0 0 ".length).replace(/\s+color-mix\(.*$/, ""))),
    );

  const size = px(decl(circleBody, "width"));
  const room = px(decl(circleBody, "margin-block"));
  const grow = px(
    /scale\((.+)\)\s*$/.exec(
      decl(
        all.find(
          (r) => r.prelude === ".breathe__circle--in" && r.within.some((w) => NO_PREF.test(w)),
        )?.body ?? "",
        "transform",
      ),
    )?.[1] ?? "",
  );

  it("reads the values it needs", () => {
    expect(size).toBeGreaterThan(100);
    expect(grow).toBeGreaterThan(1);
    expect(widestHalo(circleBody)).toBeGreaterThan(0);
  });

  it("the well trims anything that would still reach past it", () => {
    expect(decl(stageBody, "overflow")).toBe("clip");
  });

  it("keeps room above and below the circle for its grown halo, with a gap before the dots", () => {
    // Every circle rule (the still cues with reduced motion too) is checked at the grown size.
    const circleRules = all.filter((r) => /^\.breathe__circle(--[a-z]+)?$/.test(r.prelude));
    const withHalo = circleRules.filter((r) => /box-shadow\s*:/.test(r.body));
    expect(withHalo.length).toBeGreaterThanOrEqual(3);
    for (const rule of withHalo) {
      const reach = widestHalo(rule.body) * grow + (size * (grow - 1)) / 2;
      expect(room, rule.prelude).toBeGreaterThanOrEqual(reach);
    }
    expect(px(decl(stageBody, "gap"))).toBeGreaterThan(0);
  });
});

describe("the breathing circle at 200% text, with reduced motion, and inside its card (styles.css)", () => {
  // Found in review: at 200% text the 58% width won, the circle got smaller than the word
  // "Breathe", and the word split mid-word. The real sizes are measured in a browser by
  // e2e-demo/demo.spec.ts at 360, 390 and 430 px; this checks the rules that make them hold.
  const css = readFileSync(join(import.meta.dirname, "..", "styles.css"), "utf8");
  const all = rules(css);
  const REDUCE = /prefers-reduced-motion:\s*reduce/;
  const top = (prelude: string) =>
    all.find((r) => r.prelude === prelude && r.within.length === 0)?.body ?? "";
  const value = (body: string, prop: string) =>
    new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`).exec(body)?.[1]?.trim();

  it("never lets the circle get smaller than 5.5rem, whatever the well's width", () => {
    const size = value(top(".breathe__stage"), "--breathe-size") ?? "";
    const floor = /^max\(\s*min\([^)]*\)\s*,\s*([0-9.]+)rem\s*\)$/.exec(size)?.[1];
    expect(size, "the size is max(min(cap, share of the well), floor)").toMatch(/^max\(/);
    expect(Number(floor)).toBeGreaterThanOrEqual(5.5);
  });

  it("breaks the word only between words, with no hyphen", () => {
    const word = top(".breathe__word");
    expect(value(word, "overflow-wrap")).toBe("normal");
    expect(value(word, "hyphens")).toBe("none");
    expect(word).not.toMatch(/word-break\s*:/);
  });

  it("with reduced motion, the circle neither grows nor shrinks: both scales are 1", () => {
    const still = all.find(
      (r) => r.prelude === ".breathe__stage" && r.within.some((w) => REDUCE.test(w)),
    );
    expect(value(still?.body ?? "", "--breathe-grow")).toBe("1");
    expect(value(still?.body ?? "", "--breathe-shrink")).toBe("1");
  });

  it("keeps the well and the closing picture no rounder than the 21px card around them", () => {
    const radius = (name: string) => {
      const tokens = readFileSync(join(import.meta.dirname, "..", "design", "tokens.css"), "utf8");
      const rem = new RegExp(`${name}:\\s*([0-9.]+)rem`).exec(tokens)?.[1];
      if (!rem) throw new Error(`No ${name} in tokens.css`);
      return Number(rem) * 16;
    };
    const card = /var\((--radius-[0-9])\)/.exec(
      value(top(".soft-card"), "border-radius") ?? "",
    )?.[1];
    expect(card).toBe("--radius-2");
    for (const prelude of [".breathe__stage", ".coach__end .illustration"]) {
      const inner = /var\((--radius-[0-9])\)/.exec(value(top(prelude), "border-radius") ?? "")?.[1];
      expect(inner, prelude).toBeDefined();
      expect(radius(inner ?? ""), prelude).toBeLessThanOrEqual(radius(card ?? ""));
    }
  });
});

describe("the breathing circle stays lighter than its well, day and night", () => {
  // Found in review: at night the circle (--color-surface) was darker than the sage-tint well,
  // so it looked sunk in instead of raised. Reads each theme's well color from styles.css.
  const css = readFileSync(join(import.meta.dirname, "..", "styles.css"), "utf8");
  const tokens = readFileSync(join(import.meta.dirname, "..", "design", "tokens.css"), "utf8");
  const NIGHT = "@media (prefers-color-scheme: dark)";
  const read = (text: string) =>
    Object.fromEntries(
      [...text.matchAll(/(--color-[a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [m[1], m[2]]),
    ) as Record<string, string>;
  const day = read(tokens.slice(0, tokens.indexOf(NIGHT)));
  const night = { ...day, ...read(tokens.slice(tokens.indexOf(NIGHT))) };
  const all = rules(css);
  const bg = (within: (w: string[]) => boolean, prelude: string) =>
    /background:\s*var\((--color-[a-z-]+)\)/.exec(
      all.find((r) => r.prelude === prelude && within(r.within))?.body ?? "",
    )?.[1];
  const dayWell = bg((w) => w.length === 0, ".breathe__stage");
  const nightWell = bg((w) => w.includes(NIGHT), ".breathe__stage") ?? dayWell;
  const face = bg((w) => w.length === 0, ".breathe__circle");

  it.each([
    ["day", day, dayWell],
    ["night", night, nightWell],
  ] as const)("%s", (_, theme, well) => {
    const a = theme[face ?? ""];
    const b = theme[well ?? ""];
    if (!a || !b) throw new Error(`Missing token: ${String(face)} or ${String(well)}`);
    expect(luminance(a)).toBeGreaterThan(luminance(b));
  });
});

describe("the coach's colors pass contrast, day and night", () => {
  const tokens = readFileSync(join(import.meta.dirname, "..", "design", "tokens.css"), "utf8");
  const NIGHT = "@media (prefers-color-scheme: dark)";
  const read = (text: string) =>
    Object.fromEntries(
      [...text.matchAll(/(--color-[a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [m[1], m[2]]),
    ) as Record<string, string>;
  const day = read(tokens.slice(0, tokens.indexOf(NIGHT)));
  const night = { ...day, ...read(tokens.slice(tokens.indexOf(NIGHT))) };

  // [text, background, where]
  const pairs: [string, string, string][] = [
    ["--color-primary", "--color-surface", "the word inside the breathing circle"],
    ["--color-on-primary", "--color-primary", "'Done' inside the finished breathing circle"],
    ["--color-accent", "--color-sun-soft", "an idea's number"],
    ["--color-accent", "--color-surface", "the picked idea's number"],
    ["--color-text", "--color-surface", "an idea's words"],
    ["--color-text", "--color-sun-soft", "the picked idea's words"],
    ["--color-primary", "--color-teal-soft", "'Short tries still count'"],
  ];
  it.each(pairs)("%s on %s (%s) is at least 4.5:1", (fg, bg) => {
    for (const theme of [day, night]) {
      const a = theme[fg];
      const b = theme[bg];
      if (!a || !b) throw new Error(`Missing token: ${fg} or ${bg}`);
      expect(contrastRatio(a, b)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("axe on every step of the coach", () => {
  // axe waits on real timers, so each step is reached with fake timers and checked with real ones.
  async function check(container: HTMLElement) {
    vi.useRealTimers();
    expect(await axeViolations(container)).toEqual([]);
  }

  async function toIdeas() {
    fireEvent.click(screen.getByRole("button", { name: t.breatheStart }));
    await halves(7);
    fireEvent.click(screen.getByRole("button", { name: t.breatheDone }));
  }

  it("breathing, mid-breath", async () => {
    vi.useFakeTimers();
    const { container } = renderCoach();
    fireEvent.click(screen.getByRole("button", { name: t.breatheStart }));
    await halves(1);
    await check(container);
  });

  it("breathing, done", async () => {
    vi.useFakeTimers();
    const { container } = renderCoach();
    fireEvent.click(screen.getByRole("button", { name: t.breatheStart }));
    await halves(7);
    await check(container);
  });

  it("try one thing", async () => {
    vi.useFakeTimers();
    const { container } = renderCoach();
    await toIdeas();
    await check(container);
  });

  it("how is it going", async () => {
    vi.useFakeTimers();
    const { container } = renderCoach();
    await toIdeas();
    fireEvent.click(screen.getByRole("button", { name: t.ideas[0] }));
    expect(screen.getByText(t.ideas[0])).toBeDefined();
    await check(container);
  });

  it("nice work", async () => {
    vi.useFakeTimers();
    const { container } = renderCoach();
    await toIdeas();
    fireEvent.click(screen.getByRole("button", { name: t.ideas[0] }));
    fireEvent.click(screen.getByRole("button", { name: t.better }));
    expect(screen.getByRole("heading", { level: 2, name: t.goodTitle })).toBeDefined();
    await check(container);
  });

  it("it is OK to stop", async () => {
    vi.useFakeTimers();
    const { container } = renderCoach();
    await toIdeas();
    fireEvent.click(screen.getByRole("button", { name: t.ideas[3] }));
    fireEvent.click(screen.getByRole("button", { name: t.stillCrying }));
    expect(screen.getByText(t.stopCounts)).toBeDefined();
    await check(container);
  });
});
