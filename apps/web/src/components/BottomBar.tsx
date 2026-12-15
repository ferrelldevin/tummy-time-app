import { useEffect, useRef } from "react";
import { NavLink } from "react-router";
import { en } from "../strings/en";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";

const items: readonly {
  to: string;
  label: string;
  end: boolean;
  className: string;
  icon: IconName;
}[] = [
  { to: "/", label: en.nav.home, end: true, className: "bar-item", icon: "home" },
  { to: "/lessons", label: en.nav.lessons, end: false, className: "bar-item", icon: "book" },
  { to: "/log", label: en.nav.log, end: false, className: "bar-item", icon: "log" },
  {
    to: "/when-to-call",
    label: en.nav.whenToCall,
    end: false,
    className: "bar-item bar-item--call",
    icon: "phone",
  },
];

/**
 * Four stops, on every screen, in a floating pill (the design studio's pick). "When to call" is
 * always one tap away, in the urgent red that nothing else uses.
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
            <NavLink to={item.to} end={item.end} className={item.className}>
              {({ isActive }) => (
                <>
                  {/* The screen you are on gets the filled drawing, as well as the pill and weight. */}
                  <Icon name={item.icon} filled={isActive} />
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
