import { useEffect, useRef } from "react";
import { NavLink } from "react-router";
import { en } from "../strings/en";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";

const items: readonly {
  to: string;
  label: string;
  end: boolean;
  icon: IconName;
  /** "When to call" carries its phone in a small red chip, the one mark of the urgent red. */
  urgent?: boolean;
}[] = [
  { to: "/", label: en.nav.home, end: true, icon: "home" },
  { to: "/lessons", label: en.nav.lessons, end: false, icon: "book" },
  // The timer sits in the middle, as in the design studio's bar.
  { to: "/start-tummy-time", label: en.nav.timer, end: false, icon: "timer" },
  { to: "/log", label: en.nav.log, end: false, icon: "log" },
  { to: "/when-to-call", label: en.nav.whenToCall, end: false, icon: "phone", urgent: true },
];

/**
 * Five stops, on every screen, in a floating pill (the design studio's bar), with the timer in the
 * middle. The studio's fifth tab is "Family"; here it is "When to call", which the build plan keeps
 * one tap from every screen (Block 3, step 4). The family settings stay on the Account screen.
 * Every tab looks the same: icon over a muted word, and the screen you are on gets the tinted pill.
 * "When to call" differs only by its small red icon chip, so it stands out without unbalancing
 * the bar.
 */
export function BottomBar() {
  // The bar's height changes when a label wraps (narrow phones, larger text) and on short screens.
  // It is shared as --bar-height so the "Lesson done" bar can sit just above it, never on it.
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
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={item.urgent ? "bar-item bar-item--call" : "bar-item"}
            >
              {({ isActive }) => (
                <>
                  {/* The screen you are on gets the filled drawing, as well as the pill. */}
                  <span className="bar-item__icon">
                    <Icon name={item.icon} size={item.urgent ? 18 : 24} filled={isActive} />
                  </span>
                  <span className="bar-item__label">{item.label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
