// Builds the client demo into apps/web/dist-demo (docs/demo.md).
//
// DEMO=1 turns on the pretend in-browser API and sample data (apps/web/src/demo/). After the
// build, one character is rewritten: a library in the lesson bundle (the YAML reader) writes
// the Unicode replacement character U+FFFD literally inside a template string. Some hosts,
// claude.ai Artifacts among them, refuse files that contain it, because it usually means a file
// was damaged. "�" is the same character written as an escape, so the code is unchanged.
//
// --preview (pnpm build:demo:preview) builds the same demo for the preview folder on GitHub Pages,
// /tummy-time-app/preview/, into apps/web/dist-demo-preview. It is looked at, and passes the
// visual gate, before the same commit is published to the root (docs/runbook.md, "Preview before
// promote"). Neither build has a service worker (ADR 0010); the check at the end stops the build
// if one ever appears, because a worker at the root could answer for the preview folder with an
// old cached copy and hide the build being checked.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { relativeManifest, rootAddresses } from "./demo-manifest.mjs";
import { serviceWorkerFiles } from "./demo-preview.mjs";

const preview = process.argv.includes("--preview");
const outName = preview ? "dist-demo-preview" : "dist-demo";
const web = join(import.meta.dirname, "..", "apps", "web");
execFileSync("pnpm", ["exec", "vite", "build"], {
  cwd: web,
  stdio: "inherit",
  env: {
    ...process.env,
    DEMO: "1",
    ...(preview ? { DEMO_BASE: "/tummy-time-app/preview/" } : { DEMO_BASE: "./" }),
  },
});

const out = join(web, outName);
const assets = join(out, "assets");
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
const manifestFile = join(out, "manifest.webmanifest");
const manifest = relativeManifest(JSON.parse(readFileSync(manifestFile, "utf8")));
const left = rootAddresses(manifest);
if (left.length > 0) {
  throw new Error(`build-demo: manifest still has root addresses: ${left.join(", ")}`);
}
writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
console.log("build-demo: manifest addresses made relative to the demo's folder");

const workers = serviceWorkerFiles(readdirSync(out, { recursive: true, encoding: "utf8" }));
if (workers.length > 0) {
  throw new Error(`build-demo: ${outName} has service worker files: ${workers.join(", ")}`);
}
console.log(`build-demo: ${outName} has no service worker`);
