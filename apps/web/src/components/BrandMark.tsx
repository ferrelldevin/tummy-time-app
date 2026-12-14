/**
 * The app's mark: a baby on their tummy, lifting their head, under a crescent moon. Tummy time,
 * and the calm of the nursery at night, in four shapes. Drawn on a 40-unit grid with the art
 * inside the middle 60% (8 to 32), so the same drawing scales up to the app icon
 * (public/icons/icon.svg is this mark at 12.8 times, in the day colors).
 *
 * A stand-in until the client sends their logo (the brief lists a logo among what the client
 * owes). To swap it, change this file and icon.svg; the name next to it comes from the string
 * catalog (en.appName), so a new name changes in one place.
 */
export function BrandMark() {
  return (
    <svg className="brand__mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <rect width="40" height="40" rx="11" fill="var(--color-primary)" />
      {/* The moon: a peach disc with a tile-colored disc over it. */}
      <circle cx="13.5" cy="13" r="3.6" fill="var(--color-ill-mat)" />
      <circle cx="15.1" cy="11.8" r="3.2" fill="var(--color-primary)" />
      {/* The mat, the body, the forearms, and the lifted head (its tile-colored edge keeps it
          apart from the body). */}
      <rect x="8.5" y="27" width="23" height="2.4" rx="1.2" fill="var(--color-bg)" />
      <path d="M10.4 27a7.6 5.2 0 0 1 15.2 0Z" fill="var(--color-on-primary)" />
      <ellipse cx="25.6" cy="26.2" rx="2.6" ry="1.2" fill="var(--color-on-primary)" />
      <circle
        cx="26.2"
        cy="21"
        r="3.9"
        fill="var(--color-on-primary)"
        stroke="var(--color-primary)"
        strokeWidth="1.2"
        paintOrder="stroke"
      />
    </svg>
  );
}
