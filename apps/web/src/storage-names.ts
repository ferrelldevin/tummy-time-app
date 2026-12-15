/**
 * Every name this app stores under in the browser (localStorage keys and IndexedDB databases).
 * They all start with one prefix, set when the app is built (__STORAGE_PREFIX__, vite.config.ts):
 * "" for every build but the demo preview, so the names real phones already hold never change.
 *
 * Why a prefix: the demo preview (/tummy-time-app/preview/) and the live demo
 * (/tummy-time-app/) are served from one origin, ferrelldevin.github.io, and a browser keeps
 * storage per origin, not per folder. Without it the two would read each other's sample family,
 * and "Reset the demo" on one would reset the other (docs/runbook.md, "Preview before promote").
 * No name here is a new stored field: each is a place docs/data-map.md already lists.
 */
export function storageNames(prefix: string) {
  return {
    /** localStorage: the "Getting started" answers and lesson progress (src/plan/store.ts). */
    plan: `${prefix}tummy-plan`,
    /** localStorage, demo build only: the pretend server's sample data (src/demo/demo-server.ts). */
    demoServer: `${prefix}tummy-demo-server`,
    /** IndexedDB: this phone's copy of the log and its outbox (src/log/local-data.ts). */
    log: `${prefix}tummy-time`,
    /** IndexedDB: research events waiting to be sent (src/study/outbox.ts). */
    study: `${prefix}tummy-study`,
  } as const;
}

/**
 * The names this build stores under: storageNames() with this build's prefix (a unit test checks
 * the two agree). Written out so the built files hold each whole name, which
 * scripts/build-demo.mjs checks for in the preview build.
 */
export const STORAGE = {
  plan: `${__STORAGE_PREFIX__}tummy-plan`,
  demoServer: `${__STORAGE_PREFIX__}tummy-demo-server`,
  log: `${__STORAGE_PREFIX__}tummy-time`,
  study: `${__STORAGE_PREFIX__}tummy-study`,
} as const satisfies ReturnType<typeof storageNames>;
