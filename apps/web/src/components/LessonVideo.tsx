import type { Scene } from "./Illustration";
import { Icon } from "./Icon";
import { Illustration } from "./Illustration";
import { en } from "../strings/en";

/** Lesson files keep media paths from the site root. The demo build serves from a folder. */
export function media(path: string): string {
  return `${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}`;
}

export interface LessonVideoProps {
  videoUrl?: string | undefined;
  captionsUrl?: string | undefined;
  transcript?: string | undefined;
  videoPlanned?: string | undefined;
  /** The drawing on the empty slot, until the client records the video. */
  scene: Scene;
  tone: number;
  /** id for the heading, so the section is labelled by it. */
  headingId: string;
  /** The video was played or the transcript opened. Records a research event (Block 10). */
  onMedia?: (action: "play" | "transcript") => void;
}

/**
 * A lesson's video with captions and a transcript, never autoplaying. Until the client records
 * it, an empty slot says what the video will show. Shared by the scrolling lesson page and the
 * guided lesson player, so both follow the same captions rule.
 */
export function LessonVideo({
  videoUrl,
  captionsUrl,
  transcript,
  videoPlanned,
  scene,
  tone,
  headingId,
  onMedia,
}: LessonVideoProps) {
  if (videoUrl && captionsUrl) {
    return (
      <section className="stack" aria-labelledby={headingId}>
        <h2 id={headingId}>{en.lessons.video}</h2>
        {/* playsInline: on an iPhone the video plays in the lesson, under its heading and next to
            the transcript, instead of jumping to full screen the moment it starts. */}
        <video
          className="lesson-video"
          controls
          playsInline
          preload="metadata"
          src={media(videoUrl)}
          onPlay={() => onMedia?.("play")}
        >
          <track
            kind="captions"
            src={media(captionsUrl)}
            srcLang="en"
            label={en.lessons.captionsLabel}
            default
          />
        </video>
        {transcript ? (
          <details
            className="transcript"
            onToggle={(e) => {
              if (e.currentTarget.open) onMedia?.("transcript");
            }}
          >
            <summary>{en.lessons.transcript}</summary>
            <p>{transcript}</p>
          </details>
        ) : null}
      </section>
    );
  }
  if (!videoPlanned) return null;
  return (
    <section className="video-slot" aria-labelledby={headingId}>
      <div className="video-slot__poster" aria-hidden="true">
        <Illustration scene={scene} tone={tone} />
        <span className="video-slot__play">
          <Icon name="play" size={28} />
        </span>
      </div>
      <div className="video-slot__text">
        <h2 id={headingId}>{en.lessons.videoSoon}</h2>
        <p>
          <strong>{en.lessons.videoPlannedLabel}</strong> {videoPlanned}
        </p>
        <p className="fine-print">
          {en.lessons.videoSoonBody} {en.lessons.captionsSoon}
        </p>
      </div>
    </section>
  );
}
