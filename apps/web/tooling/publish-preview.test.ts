import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// scripts/publish-preview.sh puts one pull request's demo build at pr-preview/pr-<n>/ on gh-pages
// (.github/workflows/demo-preview.yml). These tests run it against a throwaway repository on disk.
const script = join(import.meta.dirname, "..", "..", "..", "scripts", "publish-preview.sh");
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
let build: string;

function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
}

function run(...args: string[]) {
  return spawnSync("bash", [script, ...args], { cwd: site, env, encoding: "utf8" });
}

function remoteFiles(): string[] {
  git(site, "fetch", "-q", "origin", "gh-pages");
  return git(site, "ls-tree", "-r", "--name-only", "origin/gh-pages").split("\n").sort();
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "publish-preview-"));
  remote = join(root, "remote.git");
  git(root, "init", "-q", "--bare", remote);
  const work = join(root, "work");
  mkdirSync(work);
  git(work, "init", "-q", "-b", "gh-pages");
  writeFileSync(join(work, "index.html"), "live demo");
  git(work, "add", "-A");
  git(work, "commit", "-q", "-m", "live");
  git(work, "push", "-q", remote, "HEAD:refs/heads/gh-pages");
  site = join(root, "site");
  git(root, "clone", "-q", "--depth", "1", "--branch", "gh-pages", `file://${remote}`, site);
  build = join(root, "dist-demo");
  mkdirSync(join(build, "assets"), { recursive: true });
  writeFileSync(join(build, "index.html"), "preview build");
  writeFileSync(join(build, "assets", "app.js"), "app");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("publishing a pull request preview", () => {
  it("adds the build under pr-preview/pr-<n>/ and leaves the live demo alone", () => {
    const result = run("publish", "42", build);
    expect(result.status, result.stderr).toBe(0);
    expect(remoteFiles()).toEqual([
      "index.html",
      "pr-preview/pr-42/assets/app.js",
      "pr-preview/pr-42/index.html",
    ]);
    expect(git(site, "show", "origin/gh-pages:index.html")).toBe("live demo");
  });

  it("replaces an older preview of the same pull request, dropping files it no longer has", () => {
    expect(run("publish", "42", build).status).toBe(0);
    rmSync(join(build, "assets"), { recursive: true });
    writeFileSync(join(build, "index.html"), "second build");
    expect(run("publish", "42", build).status).toBe(0);
    expect(remoteFiles()).toEqual(["index.html", "pr-preview/pr-42/index.html"]);
    expect(git(site, "show", "origin/gh-pages:pr-preview/pr-42/index.html")).toBe("second build");
  });

  it("keeps other pull requests' previews", () => {
    expect(run("publish", "7", build).status).toBe(0);
    expect(run("publish", "8", build).status).toBe(0);
    expect(run("remove", "7").status).toBe(0);
    expect(remoteFiles()).toEqual([
      "index.html",
      "pr-preview/pr-8/assets/app.js",
      "pr-preview/pr-8/index.html",
    ]);
  });

  it("does nothing when there is nothing to change", () => {
    expect(run("publish", "42", build).status).toBe(0);
    const before = git(site, "ls-remote", "origin", "refs/heads/gh-pages");
    const again = run("publish", "42", build);
    expect(again.status).toBe(0);
    expect(again.stdout).toContain("Nothing to do");
    expect(git(site, "ls-remote", "origin", "refs/heads/gh-pages")).toBe(before);
    expect(run("remove", "99").stdout).toContain("Nothing to do");
  });

  it("starts again from the newest gh-pages when another push lands first", () => {
    // Someone publishes the live demo after this script fetched but before it pushed. A pre-push
    // hook in the checkout makes that happen once, so the script's first push is refused.
    const other = join(root, "other");
    git(root, "clone", "-q", "--branch", "gh-pages", `file://${remote}`, other);
    writeFileSync(join(other, "index.html"), "newer live demo");
    git(other, "commit", "-q", "-am", "newer");
    const hook = join(site, ".git", "hooks", "pre-push");
    writeFileSync(
      hook,
      [
        "#!/bin/sh",
        `if [ ! -e "${root}/raced" ]; then`,
        `  touch "${root}/raced"`,
        `  env -u GIT_DIR -u GIT_WORK_TREE -u GIT_INDEX_FILE git -C "${other}" push -q origin HEAD:refs/heads/gh-pages`,
        "fi",
        "",
      ].join("\n"),
      { mode: 0o755 },
    );
    const result = run("publish", "42", build);
    expect(result.status, result.stderr).toBe(0);
    expect(existsSync(join(root, "raced"))).toBe(true);
    expect(result.stdout).toContain("trying again");
    expect(result.stdout).toContain("Done on try 2");
    expect(git(site, "show", "origin/gh-pages:index.html")).toBe("newer live demo");
    expect(remoteFiles()).toContain("pr-preview/pr-42/index.html");
  });

  it("removes nothing, without failing, when gh-pages has no previews at all", () => {
    const result = run("remove", "5");
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("Nothing to do");
    expect(remoteFiles()).toEqual(["index.html"]);
  });

  it.each([["0"], ["-1"], ["../1"], ["1/2"], ["abc"], [""], ["1\n::warning::x"]])(
    "refuses the pull request number %j",
    (number) => {
      const result = run("publish", number, build);
      expect(result.status).not.toBe(0);
      expect(result.stdout + result.stderr).not.toContain("::warning::x");
      expect(existsSync(join(site, "pr-preview"))).toBe(false);
    },
  );

  it("refuses a folder with no index.html and an unknown first word", () => {
    rmSync(join(build, "index.html"));
    expect(run("publish", "42", build).status).not.toBe(0);
    expect(run("deploy", "42", build).status).not.toBe(0);
    expect(readFileSync(join(site, "index.html"), "utf8")).toBe("live demo");
  });
});
