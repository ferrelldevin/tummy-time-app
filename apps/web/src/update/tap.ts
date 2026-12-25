/**
 * Hears taps on in-app links before the router does, so the updater can ask for the switch to a
 * waiting new version before the address changes (updater.ts, ADR 0025).
 *
 * One click listener on the document, in the capture phase: it runs before React's own handler,
 * and when the updater holds the tap it stops the click's default. React Router's Link and
 * NavLink do not move when the click's default is already stopped. Later the updater lets the
 * move go: the same link is clicked again, and this time the listener lets it through, so the
 * router moves exactly as the link says (its address, and anything it carries along).
 *
 * The link can be gone by then: React Router runs a link's own onClick even when the default is
 * stopped, and some of those close what holds the link (the install card). Then the move is made
 * with the router's navigate (`move`), to the same address without what the link carried. Never
 * with a full page load: that would skip the updater's last safety check, and a reload right
 * after it would cancel it.
 *
 * Only a plain tap on a link to a screen of this app counts. Left alone: other buttons, a key
 * held down (new tab, new window), a link that opens elsewhere (target), a download, another
 * site, and a link to a part of the screen already on show.
 */

/** The app path a plain tap on `event` moves to, and the link tapped, or null. */
export function inAppTap(
  event: MouseEvent,
  here: Pick<Location, "origin" | "pathname" | "search">,
): { link: HTMLAnchorElement; target: string } | null {
  if (event.defaultPrevented || event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const start = event.target;
  if (!(start instanceof Element)) return null;
  const link = start.closest("a");
  if (!link?.hasAttribute("href")) return null;
  if (link.hasAttribute("download")) return null;
  const opensIn = link.getAttribute("target");
  if (opensIn !== null && opensIn !== "" && opensIn !== "_self") return null;
  let url: URL;
  try {
    url = new URL(link.href);
  } catch {
    return null;
  }
  if (url.origin !== here.origin) return null;
  // Same screen (a #part of it, or the very same address): no screen change to hold.
  if (url.pathname === here.pathname && url.search === here.search) return null;
  return { link, target: url.pathname + url.search + url.hash };
}

/**
 * Starts hearing taps. `hold` answers whether the updater holds this one; if it does, it calls
 * `go` later to make the move. `move` makes a move with the router when the link is gone (or
 * does nothing when no router is there). Answers a function that stops hearing them.
 *
 * A held tap is replayed, so the link's own onClick runs twice. Today the only in-app link with
 * an onClick is InstallCard's onClose, which is safe to run twice (ADR 0025, "Reopen if"). A new
 * link with an onClick that must run once needs a guard of its own.
 */
export function watchTaps(
  doc: Document,
  here: () => Pick<Location, "origin" | "pathname" | "search">,
  hold: (target: string, go: () => void) => boolean,
  move: (target: string) => void,
): () => void {
  /** The link being clicked again by `go`: that click is let through. */
  let lettingThrough: HTMLAnchorElement | null = null;

  function onClick(event: MouseEvent) {
    if (lettingThrough !== null && event.target === lettingThrough) return;
    const tap = inAppTap(event, here());
    if (tap === null) return;
    const { link, target } = tap;
    const go = () => {
      if (!link.isConnected) {
        // The link left the screen while the tap waited (its own onClick closed what held it).
        move(target);
        return;
      }
      lettingThrough = link;
      try {
        link.click();
      } finally {
        lettingThrough = null;
      }
    };
    if (hold(target, go)) event.preventDefault();
  }

  doc.addEventListener("click", onClick, true);
  return () => {
    doc.removeEventListener("click", onClick, true);
  };
}
