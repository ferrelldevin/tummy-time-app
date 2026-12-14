import { useState } from "react";
import type { Scene } from "./Illustration";
import { Illustration } from "./Illustration";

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
}

/**
 * A frame for a photo the client will send later. Until then, and whenever the photo fails to
 * load, it shows the matching drawing in the same frame, so the layout never jumps and a
 * screen never shows a broken image. The frame (shape, corner, inner hairline) is the same
 * either way, so photos and drawings sit together as one set.
 */
export function PhotoSlot({ scene, tone = 0, photo, className }: PhotoSlotProps) {
  const [failed, setFailed] = useState(false);
  const classes = ["photo-slot", className].filter(Boolean).join(" ");
  return (
    <div className={classes}>
      {photo && !failed ? (
        <img
          className="photo-slot__img"
          src={photo.src}
          alt={photo.alt}
          loading="lazy"
          decoding="async"
          onError={() => {
            setFailed(true);
          }}
        />
      ) : (
        <Illustration scene={scene} tone={tone} />
      )}
    </div>
  );
}
