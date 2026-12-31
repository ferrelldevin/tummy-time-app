import { useEffect, useRef } from "react";
import { Link as RouterLink, useLocation } from "react-router";
import { useTimerOpen } from "../plan/timer-lock";
import { en } from "../strings/en";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";

interface Tab {
  to: string;
  label: string;
  icon: IconName;
  /** The paths that count as this tab's screens, for the "you are here" mark. */
  owns: (path: string) => boolean;
}

const under = (base: string) => (path: string) => path === base || path.startsWith(`${base}/`);

const tabs: readonly Tab[] = [
  { to: "/", label: en.nav.home, icon: "home", owns: (path) => path === "/" },
  // The timer sits in the middle. The log lives inside it (Dec 30 call), so the log's screens
  // keep the Timer tab marked.
  {
    to: "/start-tummy-time",
    label: en.nav.timer,
    icon: "timer",
    owns: (path) => under("/start-tummy-time")(path) || under("/log")(path),
  },
  { to: "/lessons", label: en.nav.lessons, icon: "book", owns: under("/lessons") },
];

/**
 * Three stops, on every screen, in a floating pill: Home, Timer, Lessons, all the same size
 * (Devin's pick, Dec 30). When to call is one tap away from every screen through "Worried?" in
 * the header (AppShell), so it no longer needs a tab. Every tab looks the same: icon over a word,
 * and the screen you are on gets the tinted pill and the filled icon. Until the first lesson is
 * done, the Timer tab carries a small lock and says so to screen readers (ADR 0024).
 */
export function BottomBar() {
  const { pathname } = useLocation();
  const timerOpen = useTimerOpen();
  // The bar's height changes when a label wraps (narrow phones, larger text) and on short screens.
  // It is shared as --bar-height for anything that must sit just above it, never on it. Nothing
  // does today: the install card and the Lesson done bar moved into the page and under the header.
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      root.style.setProperty("--bar-height", `${String(el.getBoundingClientRect().height)}px`);
    });
    observer.observe(el, { box: "border-box" });
    return () => {
      observer.disconnect();
      root.style.removeProperty("--bar-height");
    };
  }, []);
  return (
    <nav ref={bar} className="bottom-bar" aria-label={en.nav.label}>
      <ul>
        {tabs.map((tab) => {
          const here = tab.owns(pathname);
          const locked = tab.to === "/start-tummy-time" && !timerOpen;
          return (
            <li key={tab.to}>
              <RouterLink
                to={tab.to}
                className={locked ? "bar-item bar-item--locked" : "bar-item"}
                aria-current={here ? "page" : undefined}
                // The tab keeps the short name "Timer" (what voice control users say); the lock
                // is its description, read after it.
                aria-describedby={locked ? "timer-tab-lock" : undefined}
              >
                <span
                  className={locked ? "bar-item__icon bar-item__icon--locked" : "bar-item__icon"}
                >
                  <Icon name={tab.icon} size={24} filled={here} />
                  {locked ? (
                    <span className="bar-item__lock" aria-hidden="true">
                      <Icon name="lock" size={12} filled />
                    </span>
                  ) : null}
                </span>
                <span className="bar-item__label">{tab.label}</span>
              </RouterLink>
              {/* Outside the link, so it is the tab's description and not part of its name. Hidden,
                  so a screen reader stepping through the page does not read it a second time;
                  aria-describedby still reads hidden text. */}
              {locked ? (
                <span id="timer-tab-lock" hidden>
                  {en.nav.timerLocked}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
