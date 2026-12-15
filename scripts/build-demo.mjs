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
import {
  demoBuild,
  PREVIEW_BASE,
  registersServiceWorker,
  serviceWorkerFiles,
  storageProblems,
} from "../apps/web/tooling/demo-build.mjs";

const preview = process.argv.includes("--preview");
const build = demoBuild(preview ? PREVIEW_BASE : "./");
const outName = build.outDir;
const web = join(import.meta.dirname, "..", "apps", "web");
execFileSync("pnpm", ["exec", "vite", "build"], {
  cwd: web,
  stdio: "inherit",
  env: {
    ...process.env,
    DEMO: "1",
    DEMO_BASE: build.base,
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
const scripts = readdirSync(assets)
  .filter((name) => name.endsWith(".js"))
  .map((name) => ({ name, text: readFileSync(join(assets, name), "utf8") }));
const registering = registersServiceWorker(scripts);
if (registering.length > 0) {
  throw new Error(
    `build-demo: ${outName} registers a service worker in: ${registering.join(", ")}`,
  );
}
console.log(`build-demo: ${outName} has no service worker and registers none`);

// The preview keeps its own browser storage (apps/web/src/storage-names.ts), so it cannot share
// or reset the live demo's, and the live demo never uses the preview's. Checked in the built
// files, so a build that lost or gained the prefix stops here.
const storage = storageProblems(scripts, build.storagePrefix);
if (storage.length > 0) {
  throw new Error(`build-demo: ${outName} ${storage.join("; ")}`);
}
console.log(`build-demo: ${outName} stores under its own names (prefix "${build.storagePrefix}")`);
