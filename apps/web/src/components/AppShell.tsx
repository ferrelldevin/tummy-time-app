import { AppName } from "./AppName";
import { useEffect, useRef } from "react";
import { Link as RouterLink, Outlet, useLocation } from "react-router";
import { useSession } from "../session";
import { en } from "../strings/en";
import { Link } from "./Link";
import { useOnline } from "../useOnline";
import { BottomBar } from "./BottomBar";
import { BrandMark } from "./BrandMark";
import { NavigatedContext } from "./Page";
import { SiteBanner } from "./SiteBanner";
import { SkipLink } from "./SkipLink";
import { OfflineNotice } from "./StateViews";
import { UpdateNotice } from "../update/UpdateNotice";
import { screenChanged } from "../update/updates";

/**
 * The frame around every screen: skip link, header, main area with the update and offline
 * notices, bottom bar.
 */
export function AppShell() {
  const { key } = useLocation();
  const firstKey = useRef(key);
  const navigated = useRef(false);
  // Set during render so it is correct before any Page effect runs. Safe to repeat.
  if (key !== firstKey.current) {
    navigated.current = true;
  }
  const online = useOnline();
  const { status } = useSession();

  // Moving to another screen is one of the safe moments to apply a waiting update (src/update/).
  useEffect(() => {
    if (key !== firstKey.current) screenChanged();
  }, [key]);

  return (
    <NavigatedContext.Provider value={navigated}>
      <div className="app-shell">
        <SkipLink targetId="main" />
        <SiteBanner />
        {/* The one scrolling area. The bottom bar sits below it, never on top of it, so no
            control can end up partly hidden under the bar (WCAG 2.4.11, 2.5.8). */}
        <div className="app-scroll">
          <header className="app-header">
            <RouterLink to="/" className="brand">
              <BrandMark />
              <span className="brand__name">
                <AppName />
              </span>
            </RouterLink>
            {status === "signedIn" ? (
              <Link to="/account" className="app-header__link">
                {en.account.headerAccount}
              </Link>
            ) : (
              <Link to="/sign-in" className="app-header__link">
                {en.account.headerSignIn}
              </Link>
            )}
          </header>
          <main id="main" className="app-main" tabIndex={-1}>
            <UpdateNotice />
            {/* An empty polite live region that is always here. A live region that arrives with
                its text already in it is skipped by VoiceOver, so the notice is put inside this
                one when the connection drops, and is announced. */}
            <div className="offline-slot" role="status">
              {online ? null : <OfflineNotice live={false} />}
            </div>
            <Outlet />
          </main>
        </div>
        <BottomBar />
      </div>
    </NavigatedContext.Provider>
  );
}
