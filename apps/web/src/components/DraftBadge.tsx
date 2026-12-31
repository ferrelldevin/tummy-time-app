import { useEffect, useId, useRef, useState } from "react";
import type { RefObject } from "react";
import type { Lesson } from "@tummy/shared";
import { useLocation } from "react-router";
import { en } from "../strings/en";
import { Icon } from "./Icon";
import { Link } from "./Link";

/** True when the build was made with SITE_BANNER=test. Anything else means the real site. */
export function isTestSite(value: string): boolean {
  return value === "test";
}

/** True while any lesson is still a draft (`status: placeholder`, not yet signed off). */
export function hasDraftLessons(lessons: readonly Lesson[]): boolean {
  return lessons.some((lesson) => lesson.status === "placeholder");
}

/**
 * The small "Draft" badge at the foot of Home, Lessons and each lesson screen. Tapping it opens a
 * popover with the full words: "Test site. Sample data." on a test site (build setting SITE_BANNER=test,
 * build plan Block 8), "Draft. Not yet reviewed by a clinician." while any lesson is a draft, and
 * links to About this app and Add to home screen. With neither, it draws nothing, so the real site
 * with signed-off lessons shows no badge at all.
 *
 * It replaces the notice that sat in the body of Home and About (and, before that, a strip on every
 * screen). Devin asked for it on 15 Dec 2026: keep the words, take up less room. Each draft lesson
 * still shows the small "Draft" tag on its card and on every lesson screen, and When to call, the
 * crying coach and the other safety screens keep their own draft label; this badge does not
 * replace those.
 *
 * A disclosure button with a non-modal popover (the WAI-ARIA disclosure pattern, with the panel as
 * a labelled dialog): aria-expanded and aria-controls on the button; focus moves into the panel when
 * it opens and back to the button when Escape, the close button or the badge closes it; a tap
 * outside closes it, leaves focus to the link, button or field the tap landed on, and otherwise
 * (a tap on plain page, or a touch that becomes a scroll) puts it back on the button without
 * scrolling. The panel is only in the page while open, so its words are never found twice on a
 * screen that shows the draft label itself.
 *
 * This file loads with the lesson files (pages/ContentRoutes.tsx), not with the first screen; the
 * screens draw it through DraftBadgeSlot.tsx (Home) or directly (Lessons, lesson screens).
 * `testSite` exists so tests can try both states without rebuilding.
 */
/**
 * What a tap is meant to focus: a link, button, field (or the label of one), or anything in the Tab
 * order. Anything else is plain page: text, a picture, or the scrolling area the tap landed in
 * (.app-scroll, which Chrome makes focusable because it scrolls), or a heading that takes focus only
 * from code (tabindex -1).
 */
const CONTROL =
  'a[href], button, input, select, textarea, summary, label, [contenteditable=""], [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

/**
 * After a tap outside closed the popover that held focus: once the tap's click comes, if the tap
 * landed on plain page (its target is not in a CONTROL), put focus on the badge.
 *
 * - It decides from the tap's target, not from where focus ended up: Safari does not focus a link or
 *   button that is tapped, so focus there would look like "plain page" and the badge would take it
 *   from the link the person meant.
 * - `preventScroll`: the header does not stick, so a plain focus() would scroll .app-scroll back to
 *   the top when the person had scrolled down before tapping.
 * - A cancel (pointercancel: the finger moved, so the tap became a scroll) is not a tap on anything,
 *   so nothing else wants focus, and the popover took focus with it when it closed: without this,
 *   focus would be left on <body>. It puts focus on the badge at once (preventScroll, so the scroll
 *   is not pulled back up to the header) and stops waiting. Focus can be set here: a scroll brings
 *   no focus change of its own after the finger lifts.
 * - A phone fires the focus change of a tap after the finger lifts, later than pointerdown, so focus
 *   cannot be set at pointerdown: the tap would take it away again. If no click comes (a mouse
 *   dragged off and let go), the next press or key starts something new, and this gives up without
 *   moving focus.
 */
function refocusAfterTap(button: RefObject<HTMLButtonElement | null>) {
  const stop = () => {
    document.removeEventListener("click", settle, true);
    document.removeEventListener("pointercancel", scrolled, true);
    document.removeEventListener("pointerdown", stop, true);
    document.removeEventListener("keydown", stop, true);
  };
  const refocus = () => button.current?.focus({ preventScroll: true });
  function settle(event: MouseEvent) {
    stop();
    const target = event.target instanceof Element ? event.target : null;
    if (!target?.closest(CONTROL)) refocus();
  }
  function scrolled() {
    stop();
    refocus();
  }
  document.addEventListener("click", settle, true);
  document.addEventListener("pointercancel", scrolled, true);
  // Added while this pointerdown is past its capture phase, so only the next one calls it.
  document.addEventListener("pointerdown", stop, true);
  document.addEventListener("keydown", stop, true);
}

export function DraftBadge({
  testSite = isTestSite(__SITE_BANNER__),
  draft,
}: {
  testSite?: boolean;
  draft: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const { key } = useLocation();
  const firstKey = useRef(key);

  // A link in the popover opens another screen: close it there.
  useEffect(() => {
    if (key !== firstKey.current) {
      firstKey.current = key;
      setOpen(false);
    }
  }, [key]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
    const close = (returnFocus: boolean) => {
      setOpen(false);
      if (returnFocus) buttonRef.current?.focus();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close(true);
      }
    };
    // A tap or click anywhere else closes it. A tap on a link, button or field is left to do what it
    // does. A tap on plain page would leave focus on <body> or on the page's scrolling area, so
    // when focus was in the popover it goes back to the badge (refocusAfterTap).
    const onPointer = (event: PointerEvent) => {
      if (wrapRef.current?.contains(event.target as Node)) return;
      const focusWasInside = panelRef.current?.contains(document.activeElement) ?? false;
      close(false);
      if (focusWasInside) refocusAfterTap(buttonRef);
    };
    // Tabbing out of the popover closes it too, so it never sits open behind what has focus.
    const onFocus = (event: FocusEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("focusin", onFocus);
    };
  }, [open]);

  if (!testSite && !draft) return null;
  const t = en.draftBadge;
  const label = draft ? t.label : t.testLabel;

  return (
    <div className="draft-badge-wrap" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="draft-badge"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        // Only while open: the panel is not in the page when closed.
        aria-controls={open ? panelId : undefined}
        onClick={() => {
          // Closing from the badge itself puts focus on it, also in Safari, which does not focus a
          // button on a tap.
          if (open) buttonRef.current?.focus();
          setOpen(!open);
        }}
      >
        <Icon name="info" size={20} />
        <span className="draft-badge__word">{draft ? t.word : t.testWord}</span>
      </button>
      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          className="draft-popover"
          role="dialog"
          aria-label={label}
          tabIndex={-1}
        >
          {/* First in reading order, drawn in the top corner. A screen reader user on a phone has
              no Escape key, so the popover has its own close button. */}
          <button
            type="button"
            className="draft-popover__close"
            aria-label={t.close}
            onClick={() => {
              setOpen(false);
              buttonRef.current?.focus();
            }}
          >
            <Icon name="close" size={20} />
          </button>
          <div className="draft-popover__text">
            {testSite ? <p>{en.testSiteBanner}</p> : null}
            {draft ? <p>{en.draftLabel}</p> : null}
          </div>
          <ul className="draft-popover__links" role="list">
            <li>
              <Link to="/about">{en.about.link}</Link>
            </li>
            <li>
              <Link to="/add-to-home-screen">{en.home.addToHomeScreen}</Link>
            </li>
          </ul>
        </div>
      ) : null}
    </div>
  );
}
