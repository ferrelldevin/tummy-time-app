// Rules shared by scripts/build-demo.mjs and its test (apps/web/tooling/demo-preview.test.ts).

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
