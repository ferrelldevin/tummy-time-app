import { useEffect, useLayoutEffect, useState } from "react";
import { en } from "../strings/en";
import { Icon } from "./Icon";

/**
 * The "lesson done" moment (the design studio's pick): a short bar that slides down from under the
 * app header and goes away by itself. The done note on the page says the same, and focus moves to that note,
 * so a screen reader hears it once; this bar is hidden from screen readers.
 * With reduced motion it appears without sliding (styles.css).
 *
 * It sits just under the app header, where the lesson's last step has only its step dots and title.
 * At the bottom it covered the "Next lesson" button for its 3.5 seconds (Dec 31 WebKit walk, iPhone
 * SE). The header can wrap onto two lines at large text, so its real bottom edge is measured. The
 * header scrolls with the page, so the bar never goes above the top of the scrolling area (below
 * the status bar and notch, which .app-shell keeps clear), and it is measured again as the page
 * scrolls, for example when focus moves to the done note.
 */
export function DoneToast() {
  const [shown, setShown] = useState(true);
  const [top, setTop] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const header = document.querySelector(".app-header");
    if (!header) return;
    const scroller = header.closest(".app-scroll");
    let frame = 0;
    const measure = () => {
      frame = 0;
      const floor = scroller ? scroller.getBoundingClientRect().top : 0;
      setTop(Math.max(floor, header.getBoundingClientRect().bottom));
    };
    measure();
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    scroller?.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroller?.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  useEffect(() => {
    const t = window.setTimeout(() => {
      setShown(false);
    }, 3500);
    return () => {
      window.clearTimeout(t);
    };
  }, []);
  if (!shown) return null;
  return (
    <div
      className="done-toast"
      aria-hidden="true"
      style={top === undefined ? undefined : { top: `calc(${String(top)}px + var(--space-2))` }}
    >
      <span className="done-toast__icon">
        <Icon name="check" size={20} />
      </span>
      {en.lessons.doneToast}
    </div>
  );
}
