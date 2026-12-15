import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Rule } from "./visual-checks";

/**
 * The review sheet: one self-contained HTML page with every screen of a visual gate run at 390 px,
 * light (ADR 0021, walkthrough chapter 38). Any screen with a flag gets a red outline, a red box
 * round each element the flag is about, and one plain-English line saying why. It is for a person
 * to look through in a minute, on a computer or a phone. CI keeps it as the "review-sheet"
 * artifact.
 *
 * Each screen is written to raw/ as a PNG and a JSON file while the tests run (writeShot); the
 * page is put together once at the end (writeSheet, from visual-teardown.ts), because the tests
 * run in parallel.
 */

export const SHEET_DIR = resolve(import.meta.dirname, "..", "review-sheet");
const RAW_DIR = join(SHEET_DIR, "raw");
export const SHEET_FILE = join(SHEET_DIR, "review-sheet.html");

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SheetFlag {
  rule: Rule;
  hard: boolean;
  message: string;
  /** Set when the gate already knows about it (KNOWN_ISSUES in visual.spec.ts): who fixes it. */
  known?: string;
  boxes: Box[];
}

export interface SheetScreen {
  /** Sort key and file name: walk number, screen number, name. */
  key: string;
  /** What a person calls the screen. */
  title: string;
  width: number;
  height: number;
  flags: SheetFlag[];
}

/** Clears raw/ after the sheet is made, so a screen that is no longer walked never shows on it. */
export function clearShots(): void {
  rmSync(RAW_DIR, { recursive: true, force: true });
}

export function writeShot(screen: SheetScreen, png: Buffer): void {
  mkdirSync(RAW_DIR, { recursive: true });
  writeFileSync(join(RAW_DIR, `${screen.key}.png`), png);
  writeFileSync(join(RAW_DIR, `${screen.key}.json`), JSON.stringify(screen, null, 2));
}

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${String(c.charCodeAt(0))};`);

const pct = (n: number, of: number) => `${((Math.max(0, n) / of) * 100).toFixed(3)}%`;

/** The page itself, from the screens and their pictures (base64 PNG), in key order. */
export function buildSheet(
  screens: { screen: SheetScreen; png64: string }[],
  commit: string,
): string {
  const sorted = [...screens].sort((a, b) => a.screen.key.localeCompare(b.screen.key));
  const flagged = sorted.filter((s) => s.screen.flags.length > 0).length;
  const cards = sorted
    .map(({ screen, png64 }) => {
      const red = screen.flags.length > 0;
      const boxes = screen.flags
        .flatMap((f) => f.boxes)
        .map(
          (b) =>
            `<span class="box" style="left:${pct(b.x, screen.width)};top:${pct(b.y, screen.height)};width:${pct(b.width, screen.width)};height:${pct(b.height, screen.height)}"></span>`,
        )
        .join("");
      const reasons = screen.flags
        .map(
          (f) =>
            `<li>${escape(f.message)}${f.known ? ` <em>(known: ${escape(f.known)})</em>` : ""}</li>`,
        )
        .join("");
      return `<figure class="card${red ? " card--flagged" : ""}" data-flagged="${String(red)}">
<figcaption><strong>${escape(screen.title)}</strong>${red ? `<ul class="why">${reasons}</ul>` : '<p class="ok">Nothing flagged.</p>'}</figcaption>
<div class="shot"><img src="data:image/png;base64,${png64}" width="${String(screen.width)}" height="${String(screen.height)}" alt="${escape(screen.title)}">${boxes}</div>
</figure>`;
    })
    .join("\n");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>TeleTummy review sheet</title>
<style>
:root { color-scheme: light; --bg: #f6f4ef; --card: #fff; --text: #1d1d1b; --muted: #55524b; --red: #c4161c; }
:root.dark { color-scheme: dark; --bg: #1b1b1a; --card: #262624; --text: #f2f0ea; --muted: #c9c5bb; --red: #ff6b6b; }
body { margin: 0; padding: 1rem; background: var(--bg); color: var(--text); font: 16px/1.4 system-ui, sans-serif; }
header { display: flex; flex-wrap: wrap; gap: .75rem 1.5rem; align-items: center; margin-bottom: 1rem; }
h1 { font-size: 1.25rem; margin: 0; }
button, label { font: inherit; min-height: 44px; }
button { padding: 0 1rem; border-radius: 8px; border: 1px solid var(--muted); background: var(--card); color: var(--text); }
label { display: inline-flex; gap: .5rem; align-items: center; }
.grid { display: flex; flex-wrap: wrap; gap: 1.25rem; align-items: flex-start; }
.card { margin: 0; width: 390px; max-width: 100%; background: var(--card); border: 2px solid transparent; border-radius: 10px; padding: .75rem; }
.card--flagged { border: 4px solid var(--red); }
figcaption { margin-bottom: .5rem; }
.why { margin: .25rem 0 0; padding-left: 1.25rem; color: var(--red); }
.ok { margin: .25rem 0 0; color: var(--muted); }
.shot { position: relative; line-height: 0; }
.shot img { width: 100%; height: auto; outline: 1px solid var(--muted); }
.box { position: absolute; outline: 3px solid var(--red); outline-offset: 1px; }
.only-flagged .card:not(.card--flagged) { display: none; }
</style>
</head>
<body>
<header>
<h1>Review sheet: ${String(sorted.length)} screens, ${String(flagged)} flagged</h1>
<span>390 px wide, light. Build ${escape(commit)}.</span>
<label><input type="checkbox" id="only"> Only flagged</label>
<button type="button" id="theme">Dark page</button>
</header>
<p>Red outline: look at this screen. Each red line says why; red boxes mark where. Flags are about how a screen looks on a phone (scrolling to the main button, text taller than half the screen, a label on two lines, things cut off or on top of each other), not a word count.</p>
<main class="grid">
${cards}
</main>
<script>
document.getElementById("only").addEventListener("change", (e) => document.body.classList.toggle("only-flagged", e.target.checked));
document.getElementById("theme").addEventListener("click", (e) => { const dark = document.documentElement.classList.toggle("dark"); e.target.textContent = dark ? "Light page" : "Dark page"; });
</script>
</body>
</html>
`;
}

function readShots(): { screen: SheetScreen; png64: string }[] {
  if (!existsSync(RAW_DIR)) return [];
  return readdirSync(RAW_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -".json".length))
    .map((key) => ({
      screen: JSON.parse(readFileSync(join(RAW_DIR, `${key}.json`), "utf8")) as SheetScreen,
      png64: readFileSync(join(RAW_DIR, `${key}.png`)).toString("base64"),
    }));
}

/** The sheet's flags as plain text, one screen per line, for the test log. */
export function summary(): string {
  const shots = readShots()
    .map((s) => s.screen)
    .sort((a, b) => a.key.localeCompare(b.key));
  const flagged = shots.filter((s) => s.flags.length > 0);
  const lines = flagged.map(
    (s) =>
      `- ${s.title}: ${[...new Set(s.flags.map((f) => f.message + (f.known ? " (known)" : "")))].join(" | ")}`,
  );
  return [
    `Review sheet: ${String(shots.length)} screens, ${String(flagged.length)} flagged.`,
    ...lines,
  ].join("\n");
}

/** Puts the page together from raw/. Does nothing if no screen was written (no sheet project ran). */
export function writeSheet(): boolean {
  const screens = readShots();
  if (screens.length === 0) return false;
  const commit = (process.env.GITHUB_SHA ?? "local").slice(0, 7);
  writeFileSync(SHEET_FILE, buildSheet(screens, commit));
  return true;
}
