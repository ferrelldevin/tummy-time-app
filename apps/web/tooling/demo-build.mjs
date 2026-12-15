// Rules shared by scripts/build-demo.mjs, vite.config.ts, the demo's Playwright config and their
// tests (tooling/demo-preview.test.ts). Kept inside apps/web, because the container image build
// (infra/web.Dockerfile) copies only apps/web and runs vite.config.ts, which imports this file.

/** Where the preview build is served on GitHub Pages (docs/runbook.md, "Preview before promote"). */
export const PREVIEW_BASE = "/tummy-time-app/preview/";

/**
 * The demo build's options from its base (DEMO_BASE): "./" for the live demo, which works from
 * any folder, or a folder like PREVIEW_BASE.
 * - outDir: a preview goes to dist-demo-preview/, so it never replaces the live demo's files.
 * - storagePrefix: put in front of every name the app stores under in the browser
 *   (apps/web/src/storage-names.ts). The preview and the live demo are served from the same
 *   origin (ferrelldevin.github.io), so they would otherwise share localStorage and IndexedDB,
 *   and "Reset the demo" on one would reset the other. "" for the live demo, so the names it
 *   already uses do not change; the folder's last name and a dash for a preview ("preview-").
 * @param {string | undefined} base
 * @returns {{ base: string, outDir: string, storagePrefix: string }}
 */
export function demoBuild(base) {
  const b = base ?? "./";
  if (b === "./") return { base: b, outDir: "dist-demo", storagePrefix: "" };
  const folders = /^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/$/.test(b) ? b.split("/").filter(Boolean) : [];
  const last = folders.at(-1);
  if (last === undefined) {
    throw new Error(`DEMO_BASE must be "./" or a folder like "${PREVIEW_BASE}".`);
  }
  return { base: b, outDir: "dist-demo-preview", storagePrefix: `${last}-` };
}

/**
 * Every name the app stores under in the browser, without a prefix: the values of
 * storageNames("") in apps/web/src/storage-names.ts (a unit test keeps the two the same).
 */
export const STORED_NAMES = ["tummy-plan", "tummy-demo-server", "tummy-time", "tummy-study"];

/**
 * What is wrong with a built demo's storage names, for its prefix: with a prefix, every name must
 * appear with it, and none may appear bare as a whole quoted string (that would be the live
 * demo's name). With no prefix, no name may appear with "preview-".
 * @param {{ name: string, text: string }[]} files the built script files
 * @param {string} prefix the build's storagePrefix
 * @returns {string[]} one line per problem; [] when the build keeps to its own names
 */
export function storageProblems(files, prefix) {
  const all = files.map((f) => f.text).join("\n");
  const quoted = (name) => ['"', "'", "`"].some((q) => all.includes(`${q}${name}${q}`));
  if (prefix === "") {
    return STORED_NAMES.filter((n) => all.includes(`preview-${n}`)).map(
      (n) => `stores under the preview's "preview-${n}"`,
    );
  }
  return STORED_NAMES.flatMap((n) => [
    ...(quoted(`${prefix}${n}`) ? [] : [`does not store under "${prefix}${n}"`]),
    ...(quoted(n) ? [`still names the live demo's "${n}"`] : []),
  ]);
}

/**
 * The files in a build folder that would be, or would register, a service worker: what
 * vite-plugin-pwa writes (sw.js, workbox-*.js, registerSW.js) and the usual other names.
 * The demo and its preview must have none (ADR 0010, docs/runbook.md "Preview before promote").
 * @param {string[]} paths file paths inside the build folder, "/" or "\" separated
 * @returns {string[]} the ones that look like a service worker, "/" separated
 */
export function serviceWorkerFiles(paths) {
  return paths
    .map((p) => p.replaceAll("\\", "/"))
    .filter((p) => /(^|\/)(sw|service-worker|registerSW|workbox-[^/]+)\.js$/.test(p));
}

/**
 * The built script files that reach the browser's service worker container at all, whatever
 * the worker file is called: the second half of the same rule, for a worker registered from
 * inside a bundle. Looking for one spelling of the register call missed others
 * (`serviceWorker["register"](...)`, or `const c = navigator.serviceWorker; c.register(...)`,
 * the way apps/web/src/update/updater.ts does it), so any use of the name fails. The only use
 * left alone is the feature test `"serviceWorker" in navigator`, which reads nothing.
 * Today's demo scripts do not contain the name at all (checked with grep on both builds).
 * @param {{ name: string, text: string }[]} files
 * @returns {string[]} their names
 */
export function usesServiceWorker(files) {
  return files
    .filter((f) => /serviceWorker/.test(f.text.replace(/(["'`])serviceWorker\1\s*in\b/g, "")))
    .map((f) => f.name);
}
