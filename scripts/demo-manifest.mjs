// The demo build is served from a folder (GitHub Pages puts it under /tummy-time-app/, an
// Artifact host under its own path), so the manifest's root addresses would point outside it:
// "Add to Home Screen" would open the host's root and find no icons. The demo build rewrites
// each address that starts at the root to start from the manifest's own folder instead.
// Relative addresses in a manifest are read from the manifest's address (W3C Web App Manifest).

/** Starts at the root of the host: "/x", but not "//host/x", which names another host. */
const atRoot = (value) => typeof value === "string" && /^\/(?!\/)/.test(value);
const fix = (url) => (atRoot(url) ? `.${url}` : url);
const fixEach = (list, key) =>
  Array.isArray(list) ? list.map((item) => ({ ...item, [key]: fix(item[key]) })) : list;

/**
 * A copy of the manifest with every address member made relative ("/x" becomes "./x").
 *
 * `id` is left out. The manifest standard reads `id` against the host's root, not against the
 * manifest's folder, so "./" would still mean the whole host. Without `id`, a browser uses
 * `start_url`, which does point at the demo's folder.
 */
export function relativeManifest(manifest) {
  const out = { ...manifest };
  delete out.id;
  for (const key of ["start_url", "scope"]) {
    if (key in out) out[key] = fix(out[key]);
  }
  if ("icons" in out) out.icons = fixEach(out.icons, "src");
  if ("screenshots" in out) out.screenshots = fixEach(out.screenshots, "src");
  if (Array.isArray(out.shortcuts)) {
    out.shortcuts = out.shortcuts.map((s) => ({
      ...s,
      url: fix(s.url),
      ...("icons" in s ? { icons: fixEach(s.icons, "src") } : {}),
    }));
  }
  if (out.share_target && typeof out.share_target === "object") {
    out.share_target = { ...out.share_target, action: fix(out.share_target.action) };
  }
  if ("file_handlers" in out) out.file_handlers = fixEach(out.file_handlers, "action");
  if ("protocol_handlers" in out) out.protocol_handlers = fixEach(out.protocol_handlers, "url");
  return out;
}

/**
 * Every text value anywhere in the manifest that still starts at the root, plus `id` if it is
 * there. This walks the whole file on its own, not the list above, so a member that
 * relativeManifest() does not know about stops the build instead of slipping through.
 * It cannot tell an address from other text, so any text value that starts with one slash
 * stops the build too. That is on purpose: a confusing stop is better than a broken demo.
 */
export function rootAddresses(manifest) {
  const found = manifest && typeof manifest === "object" && "id" in manifest ? ["id"] : [];
  const walk = (value) => {
    if (atRoot(value)) found.push(value);
    else if (value && typeof value === "object") Object.values(value).forEach(walk); // lists too
  };
  walk(manifest);
  return found;
}
