import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
// The server the live check's self-test uses in place of GitHub Pages
// (scripts/serve-static.mjs). It has to behave like Pages: files as they are, a folder's
// index.html, and a real 404, so a missing stylesheet still fails the check.
import { startServer } from "../../../scripts/serve-static.mjs";

let server: Server;
let base: string;

beforeAll(async () => {
  const root = mkdtempSync(join(tmpdir(), "serve-static-"));
  mkdirSync(join(root, "site", "assets"), { recursive: true });
  writeFileSync(join(root, "site", "index.html"), "<!doctype html><title>t</title>");
  writeFileSync(join(root, "site", "assets", "app.css"), "body{}");
  writeFileSync(join(root, "secret.txt"), "outside");
  mkdirSync(join(root, "site", ".git"));
  writeFileSync(join(root, "site", ".git", "config"), "[core]");
  mkdirSync(join(root, "site", ".github"));
  writeFileSync(join(root, "site", ".github", "x.txt"), "x");
  server = await startServer(join(root, "site"), 0);
  base = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
});

function rawGet(
  path: string,
): Promise<{ status: number | undefined; location: string | undefined }> {
  const { port } = server.address() as AddressInfo;
  return new Promise((done, fail) => {
    request({ host: "127.0.0.1", port, path }, (res) => {
      res.resume();
      done({ status: res.statusCode, location: res.headers.location });
    })
      .on("error", fail)
      .end();
  });
}
const rawStatus = async (path: string) => (await rawGet(path)).status;
const rawLocation = async (path: string) => (await rawGet(path)).location ?? "";

afterAll(
  () =>
    new Promise<void>((done) => {
      server.close(() => {
        done();
      });
    }),
);

describe("the self-test's stand-in for GitHub Pages", () => {
  it("serves a folder's index.html, ignoring the query string", async () => {
    const res = await fetch(`${base}/?v=abc`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(await res.text()).toContain("<title>t</title>");
  });

  it("serves a file with its type and length", async () => {
    const res = await fetch(`${base}/assets/app.css`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/css; charset=utf-8");
    expect(res.headers.get("content-length")).toBe("6");
  });

  it("answers a missing file with 404, never the home page", async () => {
    const res = await fetch(`${base}/assets/gone.css`);
    expect(res.status).toBe(404);
  });

  it("adds the slash to a folder, as Pages does", async () => {
    const res = await fetch(`${base}/assets`, { redirect: "manual" });
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("/assets/");
  });

  it("never serves a file outside the folder", async () => {
    // Sent as written, not through fetch. Plain "/../" is tidied by the URL parser before the
    // guard sees it; the encoded "..%2f" forms are what reach the guard.
    for (const path of [
      "/../secret.txt",
      "/%2e%2e/secret.txt",
      "/..%2fsecret.txt",
      "/assets/..%2f..%2fsecret.txt",
    ]) {
      expect(await rawStatus(path), path).toBe(404);
    }
  });

  it("never serves a .git folder", async () => {
    expect(await rawStatus("/.git/config")).toBe(404);
  });

  it("keeps a redirect on this server, with its query", async () => {
    const res = await fetch(`${base}/assets?v=1`, { redirect: "manual" });
    expect(res.headers.get("location")).toBe("/assets/?v=1");
    // Paths that tidy down to "//assets" must not redirect to a host called "assets".
    for (const path of ["/x/..//assets", "/.//assets?q"]) {
      expect(await rawLocation(path), path).toMatch(/^\/[^/]/);
    }
  });

  it("hides only a folder called .git, not names that start with it", async () => {
    expect(await rawStatus("/.github/x.txt")).toBe(200);
    expect(await rawStatus("/.git/config")).toBe(404);
  });
});
