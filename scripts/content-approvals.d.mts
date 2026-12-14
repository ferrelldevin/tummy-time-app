// Types for scripts/content-approvals.mjs, so the TypeScript tests can import it.
export declare const APPROVED: "approved";
export interface SignOff {
  status: string | undefined;
  approvedOn: string | undefined;
}
export interface ApprovalItem extends SignOff {
  key: string;
  words: string;
}
export interface ApprovalRecord {
  approvedOn: string | undefined;
  sha256: string;
}
export declare function lessonWords(source: string): string;
export declare function lessonSignOff(source: string): SignOff;
export declare function cardWords(source: string): string;
export declare function cardSignOff(source: string): SignOff;
export declare function approvalItems(
  files: Record<string, string>,
  cardSource: string,
): ApprovalItem[];
export declare function nextApprovals(
  items: readonly ApprovalItem[],
  previous?: Record<string, ApprovalRecord>,
): { next: Record<string, ApprovalRecord>; problems: string[] };
export declare function approvalProblems(
  items: readonly ApprovalItem[],
  recorded: Record<string, ApprovalRecord>,
): string[];
export declare function releaseBlockers(input: {
  lessons: readonly {
    id: string;
    title: string;
    code?: string | undefined;
    order: number;
    status: string;
    planned?: unknown;
  }[];
  card: { status: string };
}): string[];
export declare function isFinalTag(tag: string): boolean;
