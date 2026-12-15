/**
 * Which build a phone runs. The build writes one label into index.html,
 * `<meta name="tummy-build" content="...">` (tooling/build-commit.ts picks it, tooling/build-id.ts
 * writes it). About reads it back here at run time instead of having it baked into the script, so
 * the main script file stays byte for byte the same from one commit to the next and a phone only
 * downloads it again when the code really changed.
 */

/** The name of the meta tag in index.html that carries the build label. */
export const BUILD_META_NAME = "tummy-build";

/**
 * A git commit, 7 to 40 hex characters in either case, as its first 7 in lowercase. Anything else
 * ("local", "e2e-next", "dev", an empty tag, a string with markup in it) gives null, so nothing but
 * a commit can reach the page.
 */
export function shortCommit(value: string | null | undefined): string | null {
  const v = (value ?? "").trim().toLowerCase();
  return /^[0-9a-f]{7,40}$/.test(v) ? v.slice(0, 7) : null;
}

/** The commit this page was built from, read from its meta tag, or "dev" when it holds none. */
export function pageCommit(doc: Document = document): string {
  const meta = doc.querySelector(`meta[name="${BUILD_META_NAME}"]`);
  return shortCommit(meta?.getAttribute("content")) ?? "dev";
}
