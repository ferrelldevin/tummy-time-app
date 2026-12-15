// Types for scripts/demo-manifest.mjs, so the TypeScript test can import it.
export interface Manifest {
  id?: string;
  start_url?: string;
  scope?: string;
  icons?: { src: string; [key: string]: unknown }[];
  [key: string]: unknown;
}
export declare function relativeManifest(manifest: Manifest): Manifest;
export declare function rootAddresses(manifest: Manifest): string[];
