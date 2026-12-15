import { execFileSync } from "node:child_process";
import { shortCommit } from "../src/buildCommit.ts";

/**
 * The one place a build's label is chosen. vite.config.ts passes it to tooling/build-id.ts, which
 * writes it into index.html (<meta name="tummy-build">); About shows it as "Version: abc1234"
 * through src/buildCommit.ts. So the tag and About can never disagree.
 *
 * In order:
 * 1. TUMMY_BUILD_ID, when it is set. A commit is cut to 7 characters (infra/deploy.sh sets it to
 *    the commit's first 7 for the Docker build, whose build folder has no .git; the pull request
 *    preview, .github/workflows/demo-preview.yml, passes the branch's full last commit). Any
 *    other label is kept as it is: the browser tests build a second copy labelled "e2e-next" to
 *    play a new version (e2e/update.spec.ts), and the Docker image defaults to "local". About
 *    shows "dev" for those.
 * 2. The commit checked out, from git: a build on your own computer, the GitHub Pages demo (built
 *    by hand from main in a git checkout, docs/demo.md), and CI. On a pull_request run CI checks
 *    out GitHub's test merge of the branch into main, so the label is that merge commit (the code
 *    CI really built), not the branch's own last commit. The preview passes it in as step 1.
 * 3. "dev": no git and no TUMMY_BUILD_ID (a copy of the files without .git).
 */
export function buildLabel(
  env: { TUMMY_BUILD_ID?: string | undefined },
  head: string | null,
): string {
  const id = (env.TUMMY_BUILD_ID ?? "").trim();
  if (id !== "") {
    return shortCommit(id) ?? id;
  }
  return shortCommit(head) ?? "dev";
}

/** The full commit checked out in the folder `cwd` is in, or null if git cannot tell. */
export function gitHead(cwd: string): string | null {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}
