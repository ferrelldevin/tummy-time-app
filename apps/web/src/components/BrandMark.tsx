/**
 * The app's mark: "First lift", a baby on their tummy with their head up, on a mat. Devin picked
 * it from the design studio's logo shortlist, for now. Drawn on a 64-unit grid (the studio's)
 * and placed on a 40-unit tile, inside the circle a maskable icon keeps, so the same drawing scales up
 * to the app icon (public/icons/icon.svg is this tile at 12.8 times, in the day colors).
 *
 * The other shortlisted mark, "Embrace", is kept below as BrandMarkEmbrace and shown on the
 * style guide page, so the choice can change in one place. Not the client's logo: none exists
 * yet. The name next to the mark comes from the string catalog (en.appName).
 */
import type { ReactNode } from "react";

/** The 64-unit drawing of "First lift". p is the main color, a the mat's accent. */
function FirstLift({ p, a }: { p: string; a: string }) {
  return (
    <>
      {/* The mat: a rounded bar. */}
      <rect x="6.5" y="49.5" width="51" height="5" rx="2.5" fill={a} />
      {/* The body, then the lifted head. */}
      <path d="M9 46c0-6 6-10 14-10h9c6 0 10 3 12 10z" fill={p} />
      <circle cx="45" cy="25" r="9" fill={p} />
    </>
  );
}

/** Half a heart wraps a small head: the second mark on the studio shortlist. */
function Embrace({ p, a }: { p: string; a: string }) {
  return (
    <>
      <path
        d="M32 23c3-7 9-11 15-11 8 0 13 6 13 13 0 13-15 22-28 31-6-4-12-8-17-13"
        fill="none"
        stroke={p}
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="21" r="9" fill={a} />
    </>
  );
}

/**
 * The tile: the action color, rounded, with the 64-unit drawing at half size. Each mark passes the
 * shift that puts its own art in the middle of the tile (First lift at 4, 2.4; Embrace at 2.4, 3).
 */
function Tile({ children, at = "4 2.4" }: { children: ReactNode; at?: string }) {
  return (
    <svg className="brand__mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <rect width="40" height="40" rx="11" fill="var(--color-primary)" />
      <g transform={`translate(${at}) scale(0.5)`}>{children}</g>
    </svg>
  );
}

export function BrandMark() {
  return (
    <Tile>
      <FirstLift p="var(--color-on-primary)" a="var(--color-brand-accent)" />
    </Tile>
  );
}

export function BrandMarkEmbrace() {
  return (
    <Tile at="2.4 3">
      <Embrace p="var(--color-on-primary)" a="var(--color-brand-accent)" />
    </Tile>
  );
}
