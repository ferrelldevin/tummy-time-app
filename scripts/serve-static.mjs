// Serves a folder over HTTP/1.1 the way GitHub Pages does for the live check's self-test
// (.github/workflows/demo-live-check.yml): files as they are, index.html for a folder, a plain
// 404 for anything missing, and no extra headers.
// Why not `python3 -m http.server`: it answers in HTTP/1.0 and closes every connection, unlike
// Pages. (The iPhone looks once timed out against it; the cause was the port, 4190, which
// WebKit refuses as a mail port, so pick the port with care.) Why not `vite preview`: it adds
// the nginx security headers (vite.config.ts) that GitHub Pages does not send, so the copy
// would not match the live site.
// Usage: node scripts/serve-static.mjs <folder> <port>
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { pipeline } from "node:stream";
import { pathToFileURL } from "node:url";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

export function startServer(folder, port, host = "127.0.0.1") {
  const root = resolve(folder);
  const server = createServer(async (req, res) => {
    const notFound = () => {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not found\n");
    };
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { allow: "GET, HEAD" });
      res.end();
      return;
    }
    let url;
    let path;
    try {
      url = new URL(req.url ?? "/", "http://x");
      path = decodeURIComponent(url.pathname);
    } catch {
      notFound();
      return;
    }
    let file = normalize(join(root, path));
    // Nothing outside the folder, and nothing under .git (Pages serves neither).
    if (
      (file !== root && !file.startsWith(root + sep)) ||
      file.slice(root.length).split(sep).includes(".git")
    ) {
      notFound();
      return;
    }
    try {
      let info = await stat(file);
      if (info.isDirectory()) {
        if (!path.endsWith("/")) {
          // Built from the address as sent (still encoded), with one leading slash, so it can
          // never become "//host" and send the browser to another site.
          res.writeHead(301, { location: `/${url.pathname.replace(/^\/+/, "")}/${url.search}` });
          res.end();
          return;
        }
        file = join(file, "index.html");
        info = await stat(file);
      }
      if (!info.isFile()) {
        notFound();
        return;
      }
      res.writeHead(200, {
        "content-type": TYPES[extname(file).toLowerCase()] ?? "application/octet-stream",
        "content-length": info.size,
        "cache-control": "max-age=600",
      });
      if (req.method === "HEAD") res.end();
      // A read error ends this one answer, never the whole server.
      else
        pipeline(createReadStream(file), res, (error) => {
          if (error) res.destroy();
        });
    } catch {
      notFound();
    }
  });
  return new Promise((done, fail) => {
    server.once("error", fail);
    server.listen(port, host, () => done(server));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [folder, port] = process.argv.slice(2);
  if (!folder || !/^[0-9]{2,5}$/.test(port ?? "")) {
    console.error("Usage: node scripts/serve-static.mjs <folder> <port>");
    process.exit(2);
  }
  const server = await startServer(folder, Number(port));
  console.log(`Serving ${resolve(folder)} at http://127.0.0.1:${server.address().port}/`);
}
