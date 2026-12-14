// Reads what the sign-off rules need from the app's word list (ADR 0019): the sign-offs in
// content/word-list-signoffs.json, the words each group covers, and the photo descriptions.
// The word list is TypeScript; Node 22 runs it directly (type stripping), so the scripts read the
// same object the app shows. Needs `pnpm build:shared` first.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

/** Returns { ok: true, value: WordListInput } or { ok: false, errors }. */
export async function loadWordList(contentDir) {
  const { parseWordListSignOffsFile } = await import("../packages/shared/dist/index.js");
  const { en } = await import(resolve(root, "apps/web/src/strings/en.ts"));
  const { wordListWords } = await import(resolve(root, "apps/web/src/content/word-list-items.ts"));
  let source;
  try {
    source = readFileSync(resolve(contentDir, "word-list-signoffs.json"), "utf8");
  } catch {
    return { ok: false, errors: ["word-list-signoffs.json: is missing or unreadable"] };
  }
  const signOffs = parseWordListSignOffsFile(source);
  if (!signOffs.ok) {
    return { ok: false, errors: signOffs.errors.map((e) => `word-list-signoffs.json: ${e}`) };
  }
  return {
    ok: true,
    value: { signOffs: signOffs.value, words: wordListWords(en), photoAlt: en.photoAlt },
  };
}
