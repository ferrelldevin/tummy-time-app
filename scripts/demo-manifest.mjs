// The demo build is served from a folder (GitHub Pages puts it under /tummy-time-app/, an
// Artifact host under its own path), so the manifest's root addresses would point outside it:
// "Add to Home Screen" would open the host's root and find no icons. The demo build rewrites
// each address that starts at the root to start from the manifest's own folder instead.
// Relative addresses in a manifest are read from the manifest's address (W3C Web App Manifest).

/** A copy of the manifest with every root address ("/x") made relative ("./x"). */
export function relativeManifest(manifest) {
  const fix = (url) => (typeof url === "string" && url.startsWith("/") ? `.${url}` : url);
  return {
    ...manifest,
    ...(manifest.id !== undefined ? { id: fix(manifest.id) } : {}),
    ...(manifest.start_url !== undefined ? { start_url: fix(manifest.start_url) } : {}),
    ...(manifest.scope !== undefined ? { scope: fix(manifest.scope) } : {}),
    ...(Array.isArray(manifest.icons)
      ? { icons: manifest.icons.map((icon) => ({ ...icon, src: fix(icon.src) })) }
      : {}),
  };
}

/** The addresses in a manifest that still start at the root. Empty when the demo is safe. */
export function rootAddresses(manifest) {
  const urls = [
    manifest.id,
    manifest.start_url,
    manifest.scope,
    ...(manifest.icons ?? []).map((i) => i.src),
  ];
  return urls.filter((u) => typeof u === "string" && u.startsWith("/"));
}
