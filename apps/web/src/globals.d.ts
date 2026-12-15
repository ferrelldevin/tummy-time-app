/** Set at build time by vite.config.ts from SITE_BANNER: "test" or "". */
declare const __SITE_BANNER__: string;
/** Set at build time by vite.config.ts: true only for the demo build (DEMO=1). */
declare const __DEMO__: boolean;
/** Set at build time by vite.config.ts from package.json: the app's version. */
declare const __APP_VERSION__: string;
/**
 * Set at build time by vite.config.ts: put in front of every name the app stores under in the
 * browser. "" except in the demo preview build ("preview-"); see src/storage-names.ts.
 */
declare const __STORAGE_PREFIX__: string;
