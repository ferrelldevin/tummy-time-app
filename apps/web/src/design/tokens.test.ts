import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { rules } from "../test/css-rules";

const css = readFileSync(join(import.meta.dirname, "tokens.css"), "utf8");

/** The day theme is everything before the night block; the night block only overrides. */
const NIGHT = "@media (prefers-color-scheme: dark)";
const dayCss = css.slice(0, css.indexOf(NIGHT));
const nightCss = css.slice(css.indexOf(NIGHT));

function read(text: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const m of text.matchAll(/(--color-[a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    const [, name, value] = m;
    if (name && value) {
      found[name] = value;
    }
  }
  return found;
}

let theme: "day" | "night" = "day";

/** The colors of the theme under test: night takes the day colors it does not override. */
function colors(): Record<string, string> {
  return theme === "day" ? read(dayCss) : { ...read(dayCss), ...read(nightCss) };
}

function ratio(fg: string, bg: string): number {
  const c = colors();
  const a = c[fg];
  const b = c[bg];
  if (!a || !b) {
    throw new Error(`Missing token: ${fg} or ${bg}`);
  }
  return contrastRatio(a, b);
}

// Every place text is drawn on a background: [text token, background token].
const textPairs: [string, string][] = [
  ["--color-text", "--color-bg"],
  ["--color-text", "--color-surface"],
  ["--color-text", "--color-info-bg"],
  ["--color-text", "--color-success-bg"],
  ["--color-text", "--color-danger-bg"],
  ["--color-text-muted", "--color-bg"],
  ["--color-text-muted", "--color-surface"],
  ["--color-link", "--color-bg"],
  ["--color-link", "--color-surface"],
  ["--color-danger", "--color-bg"],
  ["--color-danger", "--color-surface"],
  ["--color-danger", "--color-danger-bg"],
  ["--color-success", "--color-success-bg"],
  ["--color-on-primary", "--color-primary"],
  ["--color-on-accent", "--color-accent"],
  ["--color-on-primary", "--color-primary-strong"],
  ["--color-text", "--color-teal-soft"],
  ["--color-text", "--color-sun-soft"],
  ["--color-text", "--color-sage-soft"],
  ["--color-text", "--color-lilac-soft"],
  ["--color-text-muted", "--color-teal-soft"],
  ["--color-text-muted", "--color-sun-soft"],
  ["--color-text-muted", "--color-sage-soft"],
  ["--color-text-muted", "--color-lilac-soft"],
  ["--color-link", "--color-teal-soft"],
  ["--color-link", "--color-sun-soft"],
  ["--color-link", "--color-sage-soft"],
  ["--color-link", "--color-lilac-soft"],
  ["--color-primary", "--color-teal-soft"],
  // Added with the design pass: the sunken well, the clay accent (small marks such as a kicker)
  // and the urgent red, which now has its own pair instead of borrowing --color-accent.
  ["--color-text", "--color-surface-sunk"],
  ["--color-text-muted", "--color-surface-sunk"],
  ["--color-accent", "--color-bg"],
  ["--color-accent", "--color-surface"],
  ["--color-accent", "--color-sun-soft"],
  ["--color-accent", "--color-teal-soft"],
  ["--color-primary", "--color-lilac-soft"],
  ["--color-on-urgent", "--color-urgent"],
  ["--color-primary", "--color-bg"],
  ["--color-primary", "--color-surface"],
  ["--color-link", "--color-info-bg"],
  // The white check on the green "done" badge and the quiz marks, and the muted text and links
  // inside the "When to call" card.
  ["--color-on-primary", "--color-success"],
  ["--color-text-muted", "--color-danger-bg"],
  ["--color-link", "--color-danger-bg"],
  // The quiet notices (Alert.tsx): the note's and the done message's icon on the one sage tint
  // they share now (a done message no longer has its own green panel).
  ["--color-primary", "--color-info-bg"],
  ["--color-success", "--color-info-bg"],
  // A lesson's key point (.lesson-body p:first-child) is bold text on the same tint, and its
  // words may hold a muted aside or a link: the text and link pairs are above, this is the third.
  ["--color-text-muted", "--color-info-bg"],
];

// The quiet panels sit straight on the oat page with no outline, so the tint itself has to show:
// a notice tint at 1.01 to 1 and the key point's old --color-teal-soft at 1.08 to 1 all but
// vanished by day. Not text, so no WCAG number; 1.1 is the floor the deeper tints were set to.
const PANEL_ON_PAGE = 1.1;
const panelTints = ["--color-info-bg", "--color-success-bg", "--color-danger-bg"];

// Lines and focus rings are not text, so WCAG asks for 3:1 against what is next to them.
const lineBackgrounds = ["--color-bg", "--color-surface"];
const lineColors = ["--color-border", "--color-focus", "--color-primary", "--color-accent"];

describe.each(["day", "night"] as const)("design tokens: contrast, %s theme", (which) => {
  beforeEach(() => {
    theme = which;
  });

  it("reads colors from tokens.css", () => {
    expect(Object.keys(colors()).length).toBeGreaterThan(10);
  });

  it("the night theme overrides every text and surface color", () => {
    const night = read(nightCss);
    for (const [fg, bg] of textPairs) {
      expect(night[fg], fg).toBeDefined();
      expect(night[bg], bg).toBeDefined();
    }
  });

  it.each(textPairs)("text %s on %s is at least 4.5:1", (fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  for (const line of lineColors) {
    for (const bg of lineBackgrounds) {
      it(`${line} on ${bg} is at least 3:1`, () => {
        expect(ratio(line, bg)).toBeGreaterThanOrEqual(3);
      });
    }
  }

  // Week chart bars sit on a card, near the page and the sunken rail, so each bar has to be seen on all three.
  for (const bg of ["--color-surface", "--color-bg", "--color-surface-sunk"]) {
    it(`--color-chart-bar on ${bg} is at least 3:1`, () => {
      expect(ratio("--color-chart-bar", bg)).toBeGreaterThanOrEqual(3);
    });
  }

  for (const tint of panelTints) {
    it(`${tint} stands off the page (--color-bg) by at least ${String(PANEL_ON_PAGE)} to 1`, () => {
      expect(ratio(tint, "--color-bg")).toBeGreaterThanOrEqual(PANEL_ON_PAGE);
    });
  }

  // The "!" mark on the When to call card is the urgent red on the card's danger tint, so the
  // mark has to be seen there (a graphic: 3:1). The stripe it replaces carried no such check.
  it("--color-urgent on --color-danger-bg is at least 3:1", () => {
    expect(ratio("--color-urgent", "--color-danger-bg")).toBeGreaterThanOrEqual(3);
  });

  // The logo's accent (the mat, Embrace's head) sits on the primary tile, so it needs 3:1 there.
  it("--color-brand-accent on --color-primary is at least 3:1", () => {
    expect(ratio("--color-brand-accent", "--color-primary")).toBeGreaterThanOrEqual(3);
  });

  // The urgent red means "When to call" and nothing else, so an error or a problem alert must
  // never be painted in it (docs/design/README.md, Rules).
  it("--color-danger is not the urgent red", () => {
    const c = colors();
    expect(c["--color-danger"]).toBeDefined();
    expect(c["--color-danger"]).not.toBe(c["--color-urgent"]);
  });

  it("the contrast function is right on known values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });
});

// The header's Draft badge and its popover (components/DraftBadge.tsx): read their text and
// background colors from styles.css, so a change to either rule is checked in both themes.
describe.each(["day", "night"] as const)("the Draft badge and its popover, %s theme", (which) => {
  beforeEach(() => {
    theme = which;
  });
  const sheet = readFileSync(join(import.meta.dirname, "..", "styles.css"), "utf8");
  const tokenOf = (selector: string, prop: string): string => {
    const rule = rules(sheet).find((r) => r.prelude === selector && r.within.length === 0);
    const m = new RegExp(`(?:^|;)\\s*${prop}:\\s*var\\((--color-[a-z-]+)\\)`).exec(
      rule?.body ?? "",
    );
    if (!m?.[1]) throw new Error(`no ${prop} token in ${selector}`);
    return m[1];
  };

  it("the badge's word is at least 4.5:1 on its tint", () => {
    expect(
      ratio(tokenOf(".draft-badge", "color"), tokenOf(".draft-badge", "background")),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("the badge's tint is not the page color, so the badge shape is seen", () => {
    expect(colors()[tokenOf(".draft-badge", "background")]).not.toBe(colors()["--color-bg"]);
  });

  it("the popover's words and links are at least 4.5:1 on it, and its close icon 3:1", () => {
    const bg = tokenOf(".draft-popover", "background");
    expect(ratio(tokenOf(".draft-popover", "color"), bg)).toBeGreaterThanOrEqual(4.5);
    expect(ratio("--color-link", bg)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(tokenOf(".draft-popover__close", "color"), bg)).toBeGreaterThanOrEqual(3);
  });
});

describe("quiet panels: the key point and the notices use a panel tint and the soft shadow", () => {
  const styles = readFileSync(join(import.meta.dirname, "..", "styles.css"), "utf8");
  const panels = [".alert", ".update-notice", ".lesson-body p:first-child"];
  it.each(panels)("%s", (selector) => {
    const rule = rules(styles).find((r) => r.prelude === selector && r.within.length === 0);
    expect(rule, selector).toBeDefined();
    const body = rule?.body ?? "";
    const bg = /(?:^|;)\s*background(?:-color)?:\s*var\((--[a-z-]+)\)/.exec(body)?.[1];
    expect(panelTints, `${selector} background`).toContain(bg);
    expect(body, `${selector} shadow`).toMatch(/box-shadow:\s*var\(--shadow-1\)/);
  });
});

describe("design tokens: sizes", () => {
  it("every font size is in rem and none is below 1rem", () => {
    const sizes = [...css.matchAll(/--font-size-[a-z0-9]+:\s*([^;]+);/g)].map((m) => m[1] ?? "");
    expect(sizes.length).toBeGreaterThanOrEqual(5);
    for (const size of sizes) {
      expect(size).toMatch(/^[0-9.]+rem$/);
      expect(parseFloat(size)).toBeGreaterThanOrEqual(1);
    }
  });

  it("no rule in any stylesheet sets text below 1rem (the accessibility statement relies on it)", () => {
    const srcDir = join(import.meta.dirname, "..");
    const sheets = readdirSync(srcDir, { recursive: true, encoding: "utf8" }).filter((f) =>
      f.endsWith(".css"),
    );
    expect(sheets.length).toBeGreaterThan(0);
    const small: string[] = [];
    // A size is fine if it is a --font-size token (each is 1rem or more, tested above), 100%,
    // inherit, or 1rem or more. Read through rules(), which drops comments.
    const ok = (size: string) =>
      size.startsWith("var(--font-size-") ||
      size === "100%" ||
      size === "inherit" ||
      (/^[0-9.]+rem$/.test(size) && parseFloat(size) >= 1);
    for (const sheet of sheets) {
      for (const rule of rules(readFileSync(join(srcDir, sheet), "utf8"), sheet)) {
        for (const decl of rule.body.split(";")) {
          const colon = decl.indexOf(":");
          if (colon === -1) continue;
          const prop = decl.slice(0, colon).trim();
          const value = decl.slice(colon + 1).trim();
          if (prop === "font-size" && !ok(value)) small.push(`${sheet}: ${rule.prelude} ${value}`);
          // The size tokens are set in tokens.css only, where a test checks each one. A rule
          // elsewhere that sets one again would get past both checks.
          if (prop.startsWith("--font-size-") && sheet !== join("design", "tokens.css")) {
            small.push(`${sheet}: ${rule.prelude} sets ${prop}`);
          }
          // The shorthand: "inherit", or a value whose size word (before any "/line-height") is fine.
          if (prop === "font" && value !== "inherit") {
            const size = value
              .split(/\s+/)
              .map((w) => w.split("/")[0] ?? "")
              .find((w) => /^(var\(--font-size-|[0-9.]+(rem|em|px|%)$)/.test(w));
            if (!size || !ok(size)) small.push(`${sheet}: ${rule.prelude} font: ${value}`);
          }
        }
      }
    }
    expect(small).toEqual([]);
  });

  it("the tap target minimum is 44 px at the default font size", () => {
    const m = /--target-min:\s*([0-9.]+)rem/.exec(css);
    expect(parseFloat(m?.[1] ?? "0") * 16).toBeGreaterThanOrEqual(44);
  });
});

// Slim buttons (walkthrough chapter 47): a button is drawn shorter than its tap target, and an
// invisible layer in styles.css makes up the difference. These read the sizes the layer and the
// browser checks (e2e-demo/slim-buttons.spec.ts) rely on.
describe("button heights", () => {
  const rem = (name: string): number => {
    const m = new RegExp(`${name}:\\s*([0-9.]+)rem\\s*;`).exec(css);
    if (!m?.[1]) throw new Error(`Missing size token: ${name}`);
    return parseFloat(m[1]) * 16;
  };

  it("a default button is drawn slimmer than the tap target, but not tiny", () => {
    const drawn = rem("--control-height");
    expect(drawn).toBeLessThan(rem("--target-min"));
    // The layer adds half the difference above and below; keep that a small margin, not a pill
    // that looks pressable in one place and takes presses well outside it.
    expect(rem("--target-min") - drawn).toBeLessThanOrEqual(8);
    expect(drawn).toBeGreaterThanOrEqual(36);
  });

  it("a large button (a screen's main action) is a full tap target on its own, and still slim", () => {
    const large = rem("--control-height-large");
    expect(large).toBeGreaterThanOrEqual(rem("--target-min"));
    expect(large).toBeGreaterThan(rem("--control-height"));
    // It was 60 px; Devin asked for less height. Growing it back past 52 px fails here.
    expect(large).toBeLessThanOrEqual(52);
  });
});

// Night mode for the browser's own parts of a form (walkthrough chapter 65): the date and time
// boxes draw their calendar and clock icons, and their pickers, from color-scheme. Only tokens.css
// may set it: light by day, dark in the night block. A rule anywhere else that sets it would leave
// those icons dark on the dark boxes. The browser check is in e2e/log.spec.ts.
describe("color-scheme follows the theme", () => {
  const src = join(import.meta.dirname, "..");
  const cssFiles = readdirSync(src, { recursive: true, encoding: "utf8" }).filter(
    (f) => f.endsWith(".css") && !f.endsWith("tokens.css"),
  );

  it("is light by day and dark in the night block", () => {
    expect(dayCss).toMatch(/:root\s*{[^}]*color-scheme:\s*light\s*;/);
    expect(nightCss).toMatch(/:root\s*{[^}]*color-scheme:\s*dark\s*;/);
  });

  it("is set nowhere else, so every form box inherits it", () => {
    expect(cssFiles).toContain("styles.css");
    // Each line that sets it, with its file and line number, so a failure names the rule.
    const setters = cssFiles.flatMap((f) =>
      readFileSync(join(src, f), "utf8")
        .split("\n")
        .flatMap((line, n) =>
          /(?<!prefers-)color-scheme\s*:/.test(line)
            ? [`${f}:${String(n + 1)}: ${line.trim()}`]
            : [],
        ),
    );
    expect(setters).toEqual([]);
  });

  it("the turtle guide has its own tint at night, not the peach that turns brown", () => {
    const night = { ...read(dayCss), ...read(nightCss) };
    expect(night["--color-guide-bg"]).toBeDefined();
    expect(night["--color-guide-bg"]).not.toBe(night["--color-sun-soft"]);
    expect(read(dayCss)["--color-guide-bg"]).toBe(read(dayCss)["--color-sun-soft"]);
  });
});
