// Types for scripts/license-rules.mjs, so the TypeScript test can import it.
export declare const PERMISSIVE: ReadonlySet<string>;
export declare const TOOLS_ONLY: ReadonlyMap<string, readonly string[]>;
export declare function isAllowedTool(license: string, name: string): boolean;
