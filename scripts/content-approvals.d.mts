// Types for scripts/content-approvals.mjs, so the TypeScript tests can import it.
export declare const APPROVED: "approved";
/** What the rules read of a parsed lesson or card: its sign-off, and everything else as words. */
export interface SignedContent {
  status: string;
  approvedOn?: string | undefined;
}
export interface ApprovalItem {
  key: string;
  status: string;
  approvedOn: string | undefined;
  words: string;
}
/** Each item's sign-off dates, each with the fingerprint of the words it covered. */
export type ApprovalRecord = Record<string, Record<string, string>>;
export declare function contentWords(parsed: object): string;
export declare function approvalItems(
  lessons: readonly (SignedContent & { id: string })[],
  card: SignedContent,
): ApprovalItem[];
export declare function nextApprovals(
  items: readonly ApprovalItem[],
  previous: ApprovalRecord,
  options?: { today?: string | undefined; signOff?: readonly string[] | undefined },
): { next: ApprovalRecord; problems: string[] };
export declare function approvalProblems(
  items: readonly ApprovalItem[],
  recorded: ApprovalRecord,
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
export declare function releasePasses(input: {
  tag: string | undefined;
  blockers: readonly string[];
  recordProblems: readonly string[];
}): boolean;
