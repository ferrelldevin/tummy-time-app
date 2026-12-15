// Types for scripts/demo-preview.mjs, so TypeScript files and tests can import it.
export declare const PREVIEW_BASE: string;
export declare function demoBuild(base: string | undefined): {
  base: string;
  outDir: string;
  storagePrefix: string;
};
export declare function serviceWorkerFiles(paths: string[]): string[];
export declare function registersServiceWorker(files: { name: string; text: string }[]): string[];
export declare const STORED_NAMES: string[];
export declare function storageProblems(
  files: { name: string; text: string }[],
  prefix: string,
): string[];
