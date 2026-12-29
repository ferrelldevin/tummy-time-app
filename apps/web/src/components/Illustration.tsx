import { useState, type ReactNode } from "react";
import { media } from "../media";
import { scenePhotos } from "./scenePhotos";

/**
 * Scene pictures. Most scenes show a sample photo for now (scenePhotos.ts, ADR 0020); the
 * drawings below are the rest, and stand in whenever a photo cannot be loaded.
 *
 * Drawings made for this app (flat shapes, no photos). PLACEHOLDERS: they show the idea of a
 * scene, not a technique. A clinician checks every drawing that shows a baby's position before
 * the real app uses it, and the client may replace them with their own art.
 *
 * `tone` picks one of three skin tones, so the families shown are not all the same.
 * Colors come from the --color-ill-* tokens and the soft tints (design/tokens.css).
 *
 * House rules, so every scene looks like one set (docs/design/README.md, "Illustrations"):
 * - Flat fills, no outlines. Strokes only for small features (hair, eyes, mouth, "z" marks),
 *   round-capped, in --color-ill-hair, 2 to 2.5 units wide (4 for a hair tuft).
 * - One soft tint per scene for the background, and the same halo of window light behind the
 *   top right of every scene (Backdrop below).
 * - Light details (moon, sparkles, mattress) use --color-ill-light, which dims at night.
 * - Cut-out shapes (the moon) are one path. Never paint the background tint over a shape to
 *   hide part of it: the window light would show the cover as a dark patch.
 * - Faces get a touch of blush (--color-ill-blush). No other decoration.
 */
export type Scene =
  | "welcome"
  | "mat"
  | "chest"
  | "calm"
  | "path"
  | "idea"
  | "lap"
  | "crib"
  | "tubes"
  | "mat-asleep"
  | "chest-asleep"
  | "guide";

/** Builds SVG path data from a template with numbers in it. */
function svg(parts: TemplateStringsArray, ...values: number[]): string {
  return parts.reduce(
    (out, part, i) => out + part + (i < values.length ? String(values[i]) : ""),
    "",
  );
}

const skins = ["var(--color-ill-skin-1)", "var(--color-ill-skin-2)", "var(--color-ill-skin-3)"];

function skin(tone: number, shift = 0): string {
  return skins[(tone + shift) % skins.length] ?? "var(--color-ill-skin-2)";
}

function Baby({
  x,
  y,
  tone,
  lift = 0,
  asleep = false,
}: {
  x: number;
  y: number;
  tone: number;
  lift?: number;
  asleep?: boolean;
}) {
  // A baby lying on its tummy, facing right. (x, y) is the middle of the body.
  const s = skin(tone);
  return (
    <g>
      <ellipse cx={x - 46} cy={y + 4} rx={15} ry={10} fill="var(--color-ill-cloth)" />
      <ellipse cx={x} cy={y} rx={44} ry={16} fill="var(--color-ill-cloth)" />
      <ellipse cx={x + 40} cy={y + 10} rx={13} ry={5} fill={s} />
      <circle cx={x + 56} cy={y - 10 - lift} r={19} fill={s} />
      <path
        d={svg`M${x + 42} ${y - 22 - lift}q8-10 22-6`}
        stroke="var(--color-ill-hair)"
        strokeWidth={4}
        strokeLinecap="round"
        fill="none"
      />
      {asleep ? (
        <path
          d={svg`M${x + 62} ${y - 12 - lift}q4 3 8 0`}
          stroke="var(--color-ill-hair)"
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <circle cx={x + 66} cy={y - 12 - lift} r={2.2} fill="var(--color-ill-hair)" />
      )}
      <ellipse
        cx={x + 59}
        cy={y - 4 - lift}
        rx={4}
        ry={2.6}
        fill="var(--color-ill-blush)"
        opacity={0.6}
      />
      <path
        d={svg`M${x + 63} ${y - 3 - lift}q4 3 8 0`}
        stroke="var(--color-ill-hair)"
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

function Face({
  cx,
  cy,
  r,
  tone,
  look = "left",
  closed = false,
}: {
  cx: number;
  cy: number;
  r: number;
  tone: number;
  look?: "left" | "right" | "front";
  closed?: boolean;
}) {
  const dx = look === "left" ? -r * 0.35 : look === "right" ? r * 0.35 : 0;
  const eyeY = cy - r * 0.05;
  const gap = r * 0.32;
  return (
    <g>
      <path
        d={svg`M${cx - r} ${cy}a${r} ${r} 0 0 1 ${2 * r} 0v-${r * 0.2}a${r} ${r * 1.05} 0 0 0-${2 * r} 0Z`}
        fill="var(--color-ill-hair)"
      />
      <circle cx={cx} cy={cy} r={r} fill={skin(tone, 1)} />
      <path
        d={svg`M${cx - r * 1.02} ${cy - r * 0.1}a${r * 1.02} ${r * 1.02} 0 0 1 ${2.04 * r} 0c-${r * 0.5}-${r * 0.5}-${r * 1.4}-${r * 0.6}-${2.04 * r} 0Z`}
        fill="var(--color-ill-hair)"
      />
      {closed ? (
        <>
          <path
            d={svg`M${cx + dx - gap - 4} ${eyeY}q4 3 8 0M${cx + dx + gap - 4} ${eyeY}q4 3 8 0`}
            stroke="var(--color-ill-hair)"
            strokeWidth={2.2}
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : (
        <>
          <circle cx={cx + dx - gap} cy={eyeY} r={2.4} fill="var(--color-ill-hair)" />
          <circle cx={cx + dx + gap} cy={eyeY} r={2.4} fill="var(--color-ill-hair)" />
        </>
      )}
      <ellipse
        cx={cx + dx - r * 0.55}
        cy={cy + r * 0.22}
        rx={r * 0.16}
        ry={r * 0.1}
        fill="var(--color-ill-blush)"
        opacity={0.6}
      />
      <ellipse
        cx={cx + dx + r * 0.55}
        cy={cy + r * 0.22}
        rx={r * 0.16}
        ry={r * 0.1}
        fill="var(--color-ill-blush)"
        opacity={0.6}
      />
      <path
        d={svg`M${cx + dx - 6} ${cy + r * 0.4}q6 5 12 0`}
        stroke="var(--color-ill-hair)"
        strokeWidth={2.2}
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

function BabyOnBack({ x, y, tone }: { x: number; y: number; tone: number }) {
  // A baby asleep on its back, head to the left, in a fitted sleep sack: no loose blanket,
  // because safe sleep means nothing loose in the crib. (x, y) is the middle of the body.
  const s = skin(tone);
  return (
    <g>
      <circle cx={x - 52} cy={y - 4} r={19} fill={s} />
      <path
        d={svg`M${x - 64} ${y - 16}q10-10 24-4`}
        stroke="var(--color-ill-hair)"
        strokeWidth={4}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={svg`M${x - 60} ${y - 6}q3 3 6 0M${x - 50} ${y - 6}q3 3 6 0`}
        stroke="var(--color-ill-hair)"
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
      <ellipse cx={x - 46} cy={y + 2} rx={4} ry={2.6} fill="var(--color-ill-blush)" opacity={0.6} />
      <ellipse cx={x} cy={y} rx={42} ry={17} fill="var(--color-ill-cloth)" />
      <ellipse cx={x - 26} cy={y - 12} rx={9} ry={6} fill={s} />
    </g>
  );
}

function Sleep({ x, y }: { x: number; y: number }) {
  // Two small "z" marks: asleep.
  return (
    <path
      d={svg`M${x} ${y}h10l-10 10h10M${x + 16} ${y - 14}h7l-7 7h7`}
      stroke="var(--color-ill-cloth)"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  );
}

function Sparkles({ points }: { points: [number, number][] }) {
  return (
    <g fill="var(--color-ill-light)">
      {points.map(([x, y], i) => (
        <path
          key={i}
          d={svg`M${x} ${y - 6}l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8Z`}
        />
      ))}
    </g>
  );
}

/**
 * A crescent moon drawn as one shape: a disc at (cx, cy) with radius r, less a bite of radius
 * `biteR` centered at (cx + dx, cy + dy). It is a single path (an outer arc of the disc, then an
 * inner arc of the bite), so nothing is painted over it in a background color: the window light
 * and the scene tint show through the bite as they should. The bite must cross the disc's edge.
 */
function Moon({
  cx,
  cy,
  r,
  dx,
  dy,
  biteR,
}: {
  cx: number;
  cy: number;
  r: number;
  dx: number;
  dy: number;
  biteR: number;
}) {
  const d = Math.hypot(dx, dy);
  const theta = Math.atan2(dy, dx); // From the disc's center toward the bite's.
  // Distance from the disc's center to the chord through the two points where the circles meet.
  const a = (d * d + r * r - biteR * biteR) / (2 * d);
  const phi = Math.acos(a / r);
  const round = (n: number) => Math.round(n * 100) / 100;
  const x1 = round(cx + r * Math.cos(theta + phi));
  const y1 = round(cy + r * Math.sin(theta + phi));
  const x2 = round(cx + r * Math.cos(theta - phi));
  const y2 = round(cy + r * Math.sin(theta - phi));
  // Outer arc: the long way round the disc, away from the bite. Inner arc: back along the bite's
  // edge, the short way, turning the other way.
  return (
    <path
      className="illustration__moon"
      d={svg`M${x1} ${y1}A${r} ${r} 0 1 1 ${x2} ${y2}A${biteR} ${biteR} 0 0 0 ${x1} ${y1}Z`}
      fill="var(--color-ill-light)"
    />
  );
}

/** The same window light behind every scene: two soft rings at the top right. */
function Backdrop() {
  return (
    <g fill="var(--color-ill-light)">
      <circle cx={272} cy={40} r={96} opacity={0.22} />
      <circle cx={272} cy={40} r={60} opacity={0.3} />
    </g>
  );
}

const scenes: Record<Scene, { bg: string; draw: (tone: number) => ReactNode }> = {
  welcome: {
    bg: "var(--color-sun-soft)",
    draw: (tone) => (
      <>
        <circle cx={160} cy={210} r={120} fill="var(--color-ill-mat)" opacity={0.35} />
        <path d="M96 200c0-48 28-78 64-78s64 30 64 78Z" fill="var(--color-ill-cloth-2)" />
        <Face cx={160} cy={92} r={30} tone={tone} look="right" />
        <ellipse cx={176} cy={150} rx={36} ry={22} fill="var(--color-ill-cloth)" />
        <circle cx={206} cy={132} r={17} fill={skin(tone, 2)} />
        <path
          d="M118 166c20 18 62 18 92-4"
          stroke={skin(tone, 1)}
          strokeWidth={14}
          strokeLinecap="round"
          fill="none"
        />
        <Sparkles
          points={[
            [60, 50],
            [262, 64],
            [244, 30],
          ]}
        />
      </>
    ),
  },
  mat: {
    bg: "var(--color-teal-soft)",
    draw: (tone) => (
      <>
        <rect x={24} y={150} width={272} height={22} rx={11} fill="var(--color-ill-mat)" />
        <Baby x={126} y={136} tone={tone} lift={6} />
        <rect x={224} y={132} width={70} height={20} rx={10} fill="var(--color-ill-cloth-2)" />
        <Face cx={262} cy={112} r={24} tone={tone} look="left" />
        <Sparkles
          points={[
            [52, 58],
            [96, 34],
            [150, 70],
          ]}
        />
      </>
    ),
  },
  chest: {
    bg: "var(--color-sage-soft)",
    draw: (tone) => (
      <>
        <rect
          x={20}
          y={150}
          width={280}
          height={36}
          rx={18}
          fill="var(--color-ill-mat)"
          opacity={0.7}
        />
        <path d="M40 160 230 110c14-4 26 8 22 22l-6 28H40Z" fill="var(--color-ill-cloth-2)" />
        <Face cx={262} cy={92} r={26} tone={tone} look="left" />
        <g transform="rotate(-14 150 118)">
          <Baby x={140} y={118} tone={tone + 1} lift={2} />
        </g>
        <Sparkles
          points={[
            [50, 50],
            [110, 30],
          ]}
        />
      </>
    ),
  },
  lap: {
    bg: "var(--color-sun-soft)",
    draw: (tone) => (
      <>
        <path d="M30 168h260v18H30Z" fill="var(--color-ill-mat)" opacity={0.6} />
        <rect x={64} y={128} width={200} height={34} rx={17} fill="var(--color-ill-cloth-2)" />
        <Baby x={150} y={114} tone={tone + 2} lift={4} />
        <Face cx={258} cy={70} r={24} tone={tone} look="left" />
        <path
          d="M240 96c-8 14-8 26 0 34"
          stroke="var(--color-ill-cloth-2)"
          strokeWidth={18}
          strokeLinecap="round"
          fill="none"
        />
      </>
    ),
  },
  calm: {
    bg: "var(--color-lilac-soft)",
    draw: (tone) => (
      <>
        <Moon cx={262} cy={52} r={20} dx={10} dy={-6} biteR={18} />
        <path d="M100 200c0-44 26-70 60-70s60 26 60 70Z" fill="var(--color-ill-cloth)" />
        <Face cx={160} cy={98} r={30} tone={tone} look="front" closed />
        <g stroke="var(--color-ill-light)" strokeWidth={4} strokeLinecap="round" fill="none">
          <path d="M40 92q20-14 40 0t40 0" />
          <path d="M200 132q20-14 40 0t40 0" />
        </g>
        <Sparkles
          points={[
            [56, 40],
            [228, 96],
          ]}
        />
      </>
    ),
  },
  path: {
    bg: "var(--color-teal-soft)",
    draw: () => (
      <>
        <path
          d="M30 170c60-10 70-60 130-60s70-50 130-60"
          stroke="var(--color-ill-light)"
          strokeWidth={18}
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M30 170c60-10 70-60 130-60s70-50 130-60"
          stroke="var(--color-ill-cloth)"
          strokeWidth={4}
          strokeDasharray="2 12"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx={58} cy={163} r={12} fill="var(--color-primary)" />
        <circle cx={160} cy={110} r={12} fill="var(--color-ill-mat)" />
        <circle cx={262} cy={58} r={12} fill="var(--color-ill-cloth-2)" />
        <path d="M262 58V20l22 8-22 8" fill="var(--color-ill-mat)" />
        <Sparkles
          points={[
            [110, 50],
            [210, 150],
          ]}
        />
      </>
    ),
  },
  crib: {
    // Safe sleep: on the back, alone, in an empty crib. Bars at the front, a flat mattress.
    bg: "var(--color-lilac-soft)",
    draw: (tone) => (
      <>
        <Moon cx={262} cy={46} r={18} dx={9} dy={-6} biteR={16} />
        <rect x={52} y={142} width={216} height={16} rx={4} fill="var(--color-ill-light)" />
        <BabyOnBack x={170} y={126} tone={tone} />
        <Sleep x={96} y={92} />
        <g fill="var(--color-ill-mat)">
          <rect x={40} y={70} width={10} height={112} rx={5} />
          <rect x={270} y={70} width={10} height={112} rx={5} />
          <rect x={40} y={156} width={240} height={10} rx={5} />
          <rect x={40} y={70} width={240} height={8} rx={4} />
        </g>
        <g fill="var(--color-ill-mat)" opacity={0.55}>
          <rect x={74} y={78} width={5} height={78} rx={2.5} />
          <rect x={110} y={78} width={5} height={78} rx={2.5} />
          <rect x={206} y={78} width={5} height={78} rx={2.5} />
          <rect x={242} y={78} width={5} height={78} rx={2.5} />
        </g>
      </>
    ),
  },
  "mat-asleep": {
    // Not tummy time and not safe sleep: the baby fell asleep on their tummy on the mat.
    bg: "var(--color-teal-soft)",
    draw: (tone) => (
      <>
        <rect x={24} y={150} width={272} height={22} rx={11} fill="var(--color-ill-mat)" />
        <Baby x={140} y={138} tone={tone} asleep />
        <Sleep x={210} y={104} />
      </>
    ),
  },
  "chest-asleep": {
    // Not tummy time and not safe sleep: baby and caregiver both asleep, chest to chest.
    bg: "var(--color-sage-soft)",
    draw: (tone) => (
      <>
        <rect
          x={20}
          y={150}
          width={280}
          height={36}
          rx={18}
          fill="var(--color-ill-mat)"
          opacity={0.7}
        />
        <path d="M40 160 230 110c14-4 26 8 22 22l-6 28H40Z" fill="var(--color-ill-cloth-2)" />
        <Face cx={262} cy={92} r={26} tone={tone} look="left" closed />
        <g transform="rotate(-14 150 118)">
          <Baby x={140} y={118} tone={tone + 1} asleep />
        </g>
        <Sleep x={60} y={70} />
      </>
    ),
  },
  guide: {
    // A friendly turtle guide. A stand-in until the client's own character art arrives.
    // Its own tint: peach by day, the card tone at night (see --color-guide-bg in tokens.css).
    bg: "var(--color-guide-bg)",
    draw: () => (
      <>
        <ellipse cx={160} cy={176} rx={110} ry={14} fill="var(--color-ill-mat)" opacity={0.45} />
        <ellipse cx={108} cy={168} rx={18} ry={11} fill="var(--color-ill-leaf)" />
        <ellipse cx={206} cy={168} rx={18} ry={11} fill="var(--color-ill-leaf)" />
        <path d="M76 160c0-52 38-86 84-86s84 34 84 86Z" fill="var(--color-ill-cloth-2)" />
        <path
          d="M108 160c0-28 22-52 52-52s52 24 52 52M160 74v34M118 96l20 20M202 96l-20 20"
          stroke="var(--color-ill-light)"
          strokeWidth={5}
          strokeLinecap="round"
          fill="none"
          opacity={0.8}
        />
        <rect x={70} y={152} width={180} height={14} rx={7} fill="var(--color-ill-cloth)" />
        <circle cx={262} cy={122} r={30} fill="var(--color-ill-leaf)" />
        <path d="M244 140c6 10 24 14 34 2" fill="var(--color-ill-leaf)" />
        <circle cx={270} cy={114} r={4} fill="var(--color-ill-hair)" />
        <path
          d="M262 132q8 6 16 0"
          stroke="var(--color-ill-hair)"
          strokeWidth={2.5}
          strokeLinecap="round"
          fill="none"
        />
        <Sparkles
          points={[
            [50, 50],
            [92, 30],
            [226, 40],
          ]}
        />
      </>
    ),
  },
  tubes: {
    // Lesson 4e (oxygen or a feeding tube). The fallback for its photo: the mat scene with a thin
    // oxygen tube from below the eye, back along the cheek, behind the head at ear height and away
    // to the left, never across the mouth, around the neck or under the baby. A flat stand-in,
    // not a technique, like every drawing here.
    bg: "var(--color-teal-soft)",
    draw: (tone) => (
      <>
        <rect x={24} y={150} width={272} height={22} rx={11} fill="var(--color-ill-mat)" />
        <Baby x={126} y={136} tone={tone} lift={6} />
        <path
          d="M198 123h-20q-16 0-18-11q-4-16-24-14q-60 4-106 52"
          stroke="var(--color-ill-light)"
          strokeWidth={2.5}
          strokeLinecap="round"
          fill="none"
        />
        <rect x={224} y={132} width={70} height={20} rx={10} fill="var(--color-ill-cloth-2)" />
        <Face cx={262} cy={112} r={24} tone={tone} look="left" />
      </>
    ),
  },
  idea: {
    bg: "var(--color-sun-soft)",
    draw: () => (
      <>
        <circle cx={160} cy={92} r={46} fill="var(--color-ill-light)" />
        <path
          d="M160 62a26 26 0 0 0-14 48v10h28v-10a26 26 0 0 0-14-48Z"
          fill="var(--color-ill-mat)"
        />
        <rect x={148} y={124} width={24} height={8} rx={4} fill="var(--color-ill-cloth)" />
        <g stroke="var(--color-ill-mat)" strokeWidth={4} strokeLinecap="round">
          <path d="M160 26v10M108 92H98M222 92h-10M124 56l-7-7M196 56l7-7" />
        </g>
        <Sparkles
          points={[
            [70, 150],
            [250, 150],
            [60, 40],
          ]}
        />
      </>
    ),
  },
};

export interface IllustrationProps {
  scene: Scene;
  tone?: number;
  /** What the drawing shows, for screen readers. Empty when the words next to it say it all. */
  alt?: string;
  className?: string | undefined;
  /** For a photo: how wide it shows (the img `sizes` attribute). Defaults to the page width. */
  sizes?: string | undefined;
}

/**
 * The picture for a scene: its sample photo where scenePhotos lists one, otherwise its drawing.
 * If the photo cannot be loaded (offline, or the file is gone), the drawing takes its place in
 * the same frame, with the same alt text, so a screen never shows a broken image.
 */
export function Illustration({
  scene,
  tone = 0,
  alt = "",
  className,
  sizes = "(min-width: 40rem) 40rem, 100vw",
}: IllustrationProps) {
  // Which scene's photo failed, not just whether one did, so a new scene gets its own try.
  const [failedScene, setFailedScene] = useState<Scene | null>(null);
  const photo = scenePhotos[scene];
  if (!photo || failedScene === scene) {
    return <Drawing scene={scene} tone={tone} alt={alt} className={className} />;
  }
  const base = media(photo.base);
  return (
    <img
      className={["illustration", "illustration--photo", className].filter(Boolean).join(" ")}
      src={`${base}-960.webp`}
      srcSet={`${base}-480.webp 480w, ${base}-960.webp 960w`}
      sizes={sizes}
      width={960}
      height={644}
      alt={alt}
      loading="lazy"
      decoding="async"
      data-scene={scene}
      onError={() => {
        setFailedScene(scene);
      }}
    />
  );
}

/** The drawing for a scene, always: for the style guide, and where a photo failed to load. */
export function Drawing({ scene, tone = 0, alt = "", className }: IllustrationProps) {
  const s = scenes[scene];
  const labelled = alt.length > 0;
  return (
    <svg
      className={["illustration", className].filter(Boolean).join(" ")}
      viewBox="0 0 320 200"
      preserveAspectRatio="xMidYMid slice"
      {...(labelled ? { role: "img", "aria-label": alt } : { "aria-hidden": true })}
      focusable="false"
    >
      <rect width={320} height={200} fill={s.bg} />
      <Backdrop />
      {s.draw(tone)}
    </svg>
  );
}
