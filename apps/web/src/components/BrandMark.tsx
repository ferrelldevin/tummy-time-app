/**
 * The app's mark: "First lift", redrawn. A baby on their tummy with their head up, on a mat.
 * Devin picked this drawing from three compared options. Drawn on a 64-unit grid; the app icon
 * (public/icons/icon.svg) is the same drawing, and BrandMark.test.tsx keeps the two the same.
 *
 * This is the full drawing, for sizes over 32 px. The browser tab uses the heavier small cut in
 * public/icons/favicon.svg. The logo keeps its own colors by day and night (--color-logo-*).
 *
 * "Embrace", the other mark from the design studio's shortlist, is kept below and shown on the
 * style guide page. The first version of First lift is in docs/design/logo-archive. Not the
 * client's logo: none exists yet. The name next to the mark comes from the string catalog
 * (en.appName).
 */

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

export function BrandMark() {
  return (
    <svg className="brand__mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="15" fill="var(--color-logo-tile)" />
      {/* The mat, then the baby in one shape: foot, body, lifted head, arm. */}
      <rect x="7" y="48" width="50" height="8" rx="4" fill="var(--color-logo-mat)" />
      <path
        d="M10.59 45.3A4.14 4.14 0 1 1 12.7 37.6C14.11 38.17 14.99 37.2 16.05 35.36C18.51 31.04 21.68 28.93 26.08 28.93C29.42 28.93 31.89 30.34 35.58 29.11A10.74 10.74 0 1 1 46.85 34.74C47.2 36.85 48.26 37.91 50.19 38.35L53.45 39.14A3.12 3.12 0 0 1 52.83 45.3Z"
        fill="var(--color-logo-figure)"
      />
    </svg>
  );
}

/** The tile is the action color; the drawing sits on it at half size, shifted to its middle. */
export function BrandMarkEmbrace() {
  return (
    <svg className="brand__mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <rect width="40" height="40" rx="11" fill="var(--color-primary)" />
      <g transform="translate(2.4 3) scale(0.5)">
        <Embrace p="var(--color-on-primary)" a="var(--color-brand-accent)" />
      </g>
    </svg>
  );
}
