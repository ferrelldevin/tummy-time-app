import { useEffect } from "react";
import { useLocation } from "react-router";
import { demoScreenShown } from "./updates";

/**
 * DEMO BUILD ONLY. Mounted inside the demo's MemoryRouter (main.tsx). Tells the version check
 * which screen is on show, so a reload it makes can reopen that screen instead of Home. Draws
 * nothing.
 */
export function DemoScreenWatch(): null {
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    demoScreenShown(`${pathname}${search}${hash}`);
  }, [pathname, search, hash]);
  return null;
}
