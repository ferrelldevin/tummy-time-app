import { createContext, useContext, useEffect, useRef } from "react";
import type { ReactNode, RefObject } from "react";
import { en } from "../strings/en";

/** False until the person has gone to another screen. We do not move focus on the first load. */
export const NavigatedContext = createContext<RefObject<boolean>>({ current: false });

export interface PageProps {
  /** The visible h1. Also the start of the browser tab title. */
  title: string;
  /** A short line above the title, such as a step number. */
  eyebrow?: string;
  /**
   * Keep the h1 for screen readers only. For Home, where the header already shows the app's name
   * and a second, visible "TeleTummy" only repeated it. The h1 still names the screen, sets the
   * tab title and takes focus after a navigation, as on every other screen. With keyboard focus it
   * is drawn, ring and all, so a keyboard user can see where focus is (styles.css, Home block).
   */
  titleHidden?: boolean;
  children?: ReactNode;
  /**
   * Move focus to the heading even on first load. For a screen that replaces another without a
   * navigation (the family code after sign-up), so a screen reader still announces it.
   */
  focusHeading?: boolean;
}

/**
 * Every screen is a Page. When it appears after a navigation it sets the tab title and moves
 * focus to the h1, so a screen reader announces the new screen, and starts at the top.
 */
export function Page({
  title,
  eyebrow,
  children,
  focusHeading = false,
  titleHidden = false,
}: PageProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const navigated = useContext(NavigatedContext);

  useEffect(() => {
    document.title = title === en.appName ? en.appName : `${title} | ${en.appName}`;
    if (navigated.current || focusHeading) {
      // A new screen starts at the top. The page scrolls inside .app-scroll, not the window, so
      // the browser does not do this by itself: without it, a screen opened from far down the
      // last one opened part way down, with its header out of sight.
      const scroller = heading.current?.closest(".app-scroll");
      if (navigated.current && scroller) scroller.scrollTop = 0;
      heading.current?.focus({ preventScroll: navigated.current });
    }
  }, [title, navigated, focusHeading]);

  return (
    <div className="stack page">
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <h1
        ref={heading}
        tabIndex={-1}
        className={titleHidden ? "page-heading visually-hidden" : "page-heading"}
      >
        {title}
      </h1>
      {children}
    </div>
  );
}
