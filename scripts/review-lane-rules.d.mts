// Types for scripts/review-lane-rules.mjs, so the TypeScript test can import it.
export type Lane = "functional" | "visual" | "taste" | "devin";
export interface ChangedFile {
  status: string;
  path: string;
}
export declare const LANES: readonly Lane[];
export declare function laneForFile(status: string, path: string): { lane: Lane; reason: string };
export declare function laneForChange(files: readonly ChangedFile[]): {
  lane: Lane;
  reasons: string[];
  upload: boolean;
};
export declare function parseFileList(text: string): ChangedFile[];
