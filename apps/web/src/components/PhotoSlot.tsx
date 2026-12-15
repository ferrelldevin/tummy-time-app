import { useState, type ReactNode } from "react";
import type { Scene } from "./Illustration";
import { Drawing, Illustration } from "./Illustration";

export interface PhotoSlotProps {
  /** The drawing shown until there is a photo, and if the photo cannot be loaded. */
  scene: Scene;
  tone?: number;
  /**
   * A photo from the client, served from this site. Leave it out to show the drawing. A photo
   * that carries meaning needs alt text; a decorative one gets alt "".
   */
  photo?: { src: string; alt: string } | undefined;
  className?: string;
  /**
   * Shown after the frame only while the photo itself shows, such as a <figcaption> with its
   * credit. Never under the drawing: a credit there would name someone for a picture they did
   * not take.
   */
  caption?: ReactNode;
}

/**
 * A frame for a photo the client will send later. Until then it shows the scene's picture (its
 * sample photo or its drawing, see Illustration). Whenever the client's photo fails to load, it
 * shows the matching drawing in the same frame, so the layout never jumps and a
 * screen never shows a broken image. A drawing standing in for a photo carries the photo's alt
 * text, so a screen reader still hears what the picture means. The frame (shape, corner, inner
 * hairline) is the same either way, so photos and drawings sit together as one set.
 */
export function PhotoSlot({ scene, tone = 0, photo, className, caption }: PhotoSlotProps) {
  // Which photo failed to load, not just whether one did, so a new photo gets its own try.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc !== null && failedSrc === photo?.src;
  const classes = ["photo-slot", className].filter(Boolean).join(" ");
  const showPhoto = photo !== undefined && !failed;
  return (
    <>
      <div className={classes}>
        {showPhoto ? (
          <img
            className="photo-slot__img"
            src={photo.src}
            alt={photo.alt}
            loading="lazy"
            decoding="async"
            onError={() => {
              setFailedSrc(photo.src);
            }}
          />
        ) : photo === undefined ? (
          <Illustration scene={scene} tone={tone} />
        ) : (
          // A photo that cannot be loaded keeps its meaning: the drawing takes its alt text. It
          // is the drawing, never the scene's sample photo, so a failed client photo is not
          // swapped for a different picture of different people.
          <Drawing scene={scene} tone={tone} alt={photo.alt} />
        )}
      </div>
      {showPhoto ? caption : null}
    </>
  );
}
