import { isBabyColor, type BabyRead } from "@tummy/shared";
import { en } from "../strings/en";
import { BABY_ICON_PATHS } from "./icons";

/** The word for a baby's icon ("Fox"), or a plain word for an icon this app does not know yet. */
export function babyWord(baby: Pick<BabyRead, "icon">): string {
  return en.babies.iconWords[baby.icon] ?? en.babies.unknownIcon;
}

/**
 * A baby's picture: the icon drawn in the baby's color on a soft circle of the same color. It is
 * decorative (aria-hidden): every place that shows one also gives the icon's word, in sight or
 * for screen readers, so neither the color nor the drawing is the only clue.
 *
 * An icon or color word from a newer app on another phone draws a neutral dot on the sage circle
 * instead of failing, so the times still show.
 */
export function BabyAvatar({
  baby,
  size = 36,
}: {
  baby: Pick<BabyRead, "icon" | "color">;
  size?: number;
}) {
  const color = isBabyColor(baby.color) ? baby.color : "sage";
  const paths = BABY_ICON_PATHS[baby.icon];
  const inner = Math.round(size * 0.62);
  return (
    <span
      className={`baby-avatar baby-avatar--${color}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
      data-icon={paths ? baby.icon : "unknown"}
    >
      <svg viewBox="0 0 24 24" width={inner} height={inner} focusable="false">
        {paths ? (
          paths.map((p, i) => (
            <path
              key={i}
              d={p.d}
              fill="currentColor"
              {...(p.evenOdd ? { fillRule: "evenodd" } : {})}
            />
          ))
        ) : (
          <circle cx="12" cy="12" r="6" fill="currentColor" />
        )}
      </svg>
    </span>
  );
}
