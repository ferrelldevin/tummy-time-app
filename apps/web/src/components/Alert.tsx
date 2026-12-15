/*! @license Phosphor Icons (https://github.com/phosphor-icons/core), version 2.1.1. MIT License,
 * Copyright (c) 2023 Phosphor Icons. The three icon paths below are copied from it; the full
 * notice ships with the app at /licenses/phosphor-icons-MIT.txt and is credited in CREDITS.md. */
import type { ReactNode } from "react";
import { en } from "../strings/en";

export type AlertKind = "info" | "success" | "error";

export interface AlertProps {
  /** What the message is: a note, a done message or a problem. Each kind has its own word. */
  kind?: AlertKind;
  children: ReactNode;
  /**
   * true (the default): the Alert is its own live region. A problem is a role="alert" and is
   * read right away; a note or a done message is a role="status" and waits for a pause.
   *
   * Pass false in two cases, and the Alert then adds no role of its own:
   * - it is put inside a live region that is always on the page, so a message that appears
   *   later is announced once (a region that arrives with its text already in it is skipped by
   *   VoiceOver, and a role on both would be read twice by some screen readers);
   * - it is part of the screen from the start (the draft note on the privacy notice), so there
   *   is nothing to announce and a status role would only add noise.
   */
  live?: boolean;
}

/**
 * Phosphor regular icons, 256 by 256: info, check-circle and warning-circle. Outline, not
 * filled, so the icon stays a small, quiet mark next to the word.
 */
const icons: Record<AlertKind, string> = {
  info: "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm16-40a8,8,0,0,1-8,8,16,16,0,0,1-16-16V128a8,8,0,0,1,0-16,16,16,0,0,1,16,16v40A8,8,0,0,1,144,176ZM112,84a12,12,0,1,1,12,12A12,12,0,0,1,112,84Z",
  success:
    "M173.66,98.34a8,8,0,0,1,0,11.32l-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35A8,8,0,0,1,173.66,98.34ZM232,128A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128Z",
  error:
    "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm-8-80V80a8,8,0,0,1,16,0v56a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,172Z",
};

/**
 * A quiet inline message: a soft tint, a small icon and a bold word for its kind ("Note",
 * "Done", "Problem"), then the message. No colored side stripe. Meaning comes from the word,
 * never from color alone. As wide as its words, up to the column (styles.css, .alert).
 */
export function Alert({ kind = "info", children, live = true }: AlertProps) {
  const role = kind === "error" ? "alert" : "status";
  return (
    <div className={`alert alert--${kind}`} {...(live ? { role } : {})}>
      <svg className="alert__icon" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
        <path d={icons[kind]} fill="currentColor" />
      </svg>
      <div className="alert__body">
        <p>
          <span className="alert__label">{en.alert[kind]}:</span> {children}
        </p>
      </div>
    </div>
  );
}
