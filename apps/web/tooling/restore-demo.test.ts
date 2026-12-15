import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// scripts/restore-demo.sh puts a checked copy of the demo back on gh-pages
// (.github/workflows/demo-restore.yml). These tests run it against a throwaway repository on disk:
// a "remote" with gh-pages, demo-verified and a restore/ branch, and a gh-pages checkout of it.
const script = join(import.meta.dirname, "..", "..", "..", "scripts", "restore-demo.sh");
const env = {
  ...process.env,
  GIT_AUTHOR_NAME: "test",
  GIT_AUTHOR_EMAIL: "test@example.invalid",
  GIT_COMMITTER_NAME: "test",
  GIT_COMMITTER_EMAIL: "test@example.invalid",
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
};

let root: string;
let remote: string;
let site: string;

function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
}

/** Commit the given files (and nothing else) as the next commit of `branch` in the remote. */
function publish(branch: string, files: Record<string, string>): string {
  const work = mkdtempSync(join(root, "work-"));
  git(work, "init", "-q", "-b", branch);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(work, name), text);
  git(work, "add", "-A");
  git(work, "commit", "-q", "-m", `${branch}: ${Object.keys(files).join(" ")}`);
  git(work, "push", "-q", "--force", remote, `HEAD:refs/heads/${branch}`);
  return git(work, "rev-parse", "HEAD");
}

function restore(from: string) {
  return spawnSync("bash", [script, from], { cwd: site, env, encoding: "utf8" });
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "restore-demo-"));
  remote = join(root, "remote.git");
  git(root, "init", "-q", "--bare", remote);
  const good = { "index.html": "good build", "app.js": "good" };
  publish("demo-verified", good);
  publish("restore/demo-live-2026-12-15", good);
  publish("gh-pages", { "index.html": "broken build", "extra.js": "new file" });
  site = join(root, "site");
  git(root, "clone", "-q", "--depth", "1", "--branch", "gh-pages", `file://${remote}`, site);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("restoring the demo", () => {
  it("puts the verified files back as a new commit, removing files the bad build added", () => {
    const before = git(site, "rev-parse", "HEAD");
    const run = restore("demo-verified");
    expect(run.status, run.stderr).toBe(0);
    git(site, "fetch", "-q", "origin", "gh-pages");
    const files = git(site, "ls-tree", "--name-only", "origin/gh-pages").split("\n");
    expect(files.sort()).toEqual(["app.js", "index.html"]);
    expect(git(site, "show", "origin/gh-pages:index.html")).toBe("good build");
    // A new commit on top, not a force push: the broken version is still in the history.
    expect(git(site, "rev-parse", "origin/gh-pages^")).toBe(before);
    expect(git(site, "log", "-1", "--format=%s", "origin/gh-pages")).toMatch(
      /^Restore demo from demo-verified \([0-9a-f]+\), replacing [0-9a-f]+$/,
    );
  });

  it("accepts a fixed restore point", () => {
    const run = restore("restore/demo-live-2026-12-15");
    expect(run.status, run.stderr).toBe(0);
    expect(readFileSync(join(site, "index.html"), "utf8")).toBe("good build");
    expect(existsSync(join(site, "extra.js"))).toBe(false);
  });

  it("does nothing when the live demo already matches", () => {
    expect(restore("demo-verified").status).toBe(0);
    const after = git(site, "rev-parse", "HEAD");
    const again = restore("demo-verified");
    expect(again.status).toBe(0);
    expect(again.stdout).toContain("Nothing to do");
    expect(git(site, "rev-parse", "HEAD")).toBe(after);
  });

  it.each([
    "main",
    "gh-pages",
    "restore/../main",
    "restore/..",
    "restore/a/b",
    "demo-verified; rm -rf /",
    "demo-verified\n::warning::x",
    "",
  ])("refuses to put back %j", (from) => {
    const run = restore(from);
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain("Only demo-verified or a restore/<name> branch");
    expect(run.stderr).not.toContain("::warning::");
    expect(readFileSync(join(site, "index.html"), "utf8")).toBe("broken build");
  });

  it("refuses a branch that is not a demo build", () => {
    publish("restore/not-a-demo", { "README.md": "notes" });
    const run = restore("restore/not-a-demo");
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain("has no index.html");
    expect(readFileSync(join(site, "index.html"), "utf8")).toBe("broken build");
  });

  it("goes back along gh-pages' own history in a shallow clone, nested folders included", () => {
    // The real case: demo-verified is an older gh-pages commit, and the checkout has depth 1.
    const work = mkdtempSync(join(root, "pages-"));
    git(work, "init", "-q", "-b", "gh-pages");
    const write = (name: string, text: string) => {
      execFileSync("mkdir", ["-p", join(work, name, "..")]);
      writeFileSync(join(work, name), text);
    };
    write("index.html", "good build");
    write("assets/a.js", "good a");
    write(".nojekyll", "");
    git(work, "add", "-A");
    git(work, "commit", "-q", "-m", "good");
    const good = git(work, "rev-parse", "HEAD");
    git(work, "rm", "-q", "assets/a.js");
    write("assets2/b.js", "bad b");
    write("index.html", "bad build");
    git(work, "add", "-A");
    git(work, "commit", "-q", "-m", "bad");
    git(work, "push", "-q", "--force", remote, "HEAD:refs/heads/gh-pages");
    git(work, "push", "-q", "--force", remote, `${good}:refs/heads/demo-verified`);
    const shallow = join(root, "shallow");
    git(root, "clone", "-q", "--depth", "1", "--branch", "gh-pages", `file://${remote}`, shallow);

    const run = spawnSync("bash", [script, "demo-verified"], {
      cwd: shallow,
      env,
      encoding: "utf8",
    });
    expect(run.status, run.stderr).toBe(0);
    git(shallow, "fetch", "-q", "origin", "gh-pages");
    const files = git(shallow, "ls-tree", "-r", "--name-only", "origin/gh-pages").split("\n");
    expect(files.sort()).toEqual([".nojekyll", "assets/a.js", "index.html"]);
    expect(git(shallow, "rev-parse", "origin/gh-pages^{tree}")).toBe(
      git(shallow, "rev-parse", `${good}^{tree}`),
    );
  });

  it("refuses to run outside a gh-pages checkout", () => {
    const other = mkdtempSync(join(root, "other-"));
    git(other, "init", "-q");
    const run = spawnSync("bash", [script, "demo-verified"], { cwd: other, env, encoding: "utf8" });
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain("inside a gh-pages checkout");
  });
  it("keeps today's pull request previews: open ones stay, closed ones do not come back", () => {
    const commitTree = (branch: string, files: Record<string, string>) => {
      const work = mkdtempSync(join(root, "tree-"));
      git(work, "init", "-q", "-b", branch);
      for (const [name, text] of Object.entries(files)) {
        mkdirSync(dirname(join(work, name)), { recursive: true });
        writeFileSync(join(work, name), text);
      }
      git(work, "add", "-A");
      git(work, "commit", "-q", "-m", branch);
      git(work, "push", "-q", "--force", remote, `HEAD:refs/heads/${branch}`);
    };
    commitTree("demo-verified", {
      "index.html": "good build",
      "pr-preview/pr-1/index.html": "closed since",
    });
    commitTree("gh-pages", {
      "index.html": "broken build",
      "pr-preview/pr-2/index.html": "still open",
    });
    const fresh = join(root, "fresh");
    git(root, "clone", "-q", "--depth", "1", "--branch", "gh-pages", `file://${remote}`, fresh);
    const run = spawnSync("bash", [script, "demo-verified"], { cwd: fresh, env, encoding: "utf8" });
    expect(run.status, run.stderr).toBe(0);
    git(fresh, "fetch", "-q", "origin", "gh-pages");
    const files = git(fresh, "ls-tree", "-r", "--name-only", "origin/gh-pages").split("\n").sort();
    expect(files).toEqual(["index.html", "pr-preview/pr-2/index.html"]);
    expect(git(fresh, "show", "origin/gh-pages:index.html")).toBe("good build");
  });
});
