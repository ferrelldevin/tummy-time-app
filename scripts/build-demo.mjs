// Builds the client demo into apps/web/dist-demo (docs/demo.md).
//
// DEMO=1 turns on the pretend in-browser API and sample data (apps/web/src/demo/). After the
// build, one character is rewritten: a library in the lesson bundle (the YAML reader) writes
// the Unicode replacement character U+FFFD literally inside a template string. Some hosts,
// claude.ai Artifacts among them, refuse files that contain it, because it usually means a file
// was damaged. "�" is the same character written as an escape, so the code is unchanged.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { relativeManifest, rootAddresses } from "./demo-manifest.mjs";

const web = join(import.meta.dirname, "..", "apps", "web");
execFileSync("pnpm", ["exec", "vite", "build"], {
  cwd: web,
  stdio: "inherit",
  env: { ...process.env, DEMO: "1" },
});

const assets = join(web, "dist-demo", "assets");
for (const name of readdirSync(assets)) {
  if (!name.endsWith(".js")) continue;
  const file = join(assets, name);
  const text = readFileSync(file, "utf8");
  if (text.includes("�")) {
    writeFileSync(file, text.replaceAll("�", "\\uFFFD"));
    console.log(`build-demo: escaped U+FFFD in ${name}`);
  }
}

// The manifest's addresses start at the root; the demo lives in a folder (demo-manifest.mjs).
const manifestFile = join(web, "dist-demo", "manifest.webmanifest");
const manifest = relativeManifest(JSON.parse(readFileSync(manifestFile, "utf8")));
// The demo opens every screen from its one page (a memory router, no server), so a shortcut to
// the timer's own address would find no page on a static host. The demo has no shortcut.
delete manifest.shortcuts;
const left = rootAddresses(manifest);
if (left.length > 0) {
  throw new Error(`build-demo: manifest still has root addresses: ${left.join(", ")}`);
}
writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
console.log("build-demo: manifest addresses made relative to the demo's folder");
