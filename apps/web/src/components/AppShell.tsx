import { AppName } from "./AppName";
import { lazy, Suspense, useEffect, useRef } from "react";
import { Link as RouterLink, Outlet, useLocation } from "react-router";
import { useSession } from "../session";
import { en } from "../strings/en";
import { Icon } from "./Icon";
import { useOnline } from "../useOnline";
import { BottomBar } from "./BottomBar";
import { BrandMark } from "./BrandMark";
import { NavigatedContext } from "./Page";
import { SkipLink } from "./SkipLink";
import { OfflineNotice } from "./StateViews";
import { UpdateNotice } from "../update/UpdateNotice";
import { screenChanged } from "../update/updates";

const HeaderBabyButton = lazy(() =>
  import("../babies/HeaderBabyButton").then((m) => ({ default: m.HeaderBabyButton })),
);

/** Signed in, before the babies have loaded: the filled person, leading to the account. */
function AccountLink({ current }: { current: "page" | undefined }) {
  return (
    <RouterLink
      to="/account"
      className="app-header__account"
      aria-current={current}
      aria-label={en.account.headerAccount}
    >
      <Icon name="user" size={22} filled />
    </RouterLink>
  );
}

/**
 * The frame around every screen: skip link, header (logo, "Worried?", the round account button),
 * main area with the update and offline notices, bottom bar.
 */
export function AppShell() {
  const { key, pathname } = useLocation();
  // The header's two links mark their own screens, as the bar's tabs do (no tab is current there).
  const here = (path: string) =>
    pathname === path || pathname.startsWith(`${path}/`) ? "page" : undefined;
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
            {/* One row with the logo (Devin's pick, Dec 30): "Worried?" in soft red words, one tap
                to When to call from every screen, then the round button, the way into sign-in or
                the account. Signed out it is named "Sign in", signed in "Account". The Draft badge
                moved to Home (and About keeps its section): with three pills the row did not fit
                at 360 wide. */}
            <div className="app-header__end">
              <RouterLink
                to="/when-to-call"
                className="app-header__worried"
                aria-current={here("/when-to-call")}
              >
                {en.header.worried}
                <span className="visually-hidden"> {en.header.worriedHint}</span>
              </RouterLink>
              {status === "signedIn" ? (
                // Signed in: the picked baby's icon, opening "Who is this for?" (Dec 30). Loaded
                // after the first screen with the log's copy of the babies; until then, the
                // filled person, which already leads to the account.
                <Suspense fallback={<AccountLink current={here("/account")} />}>
                  <HeaderBabyButton current={here("/account") === "page"} />
                </Suspense>
              ) : (
                <RouterLink
                  to="/sign-in"
                  className="app-header__account"
                  aria-current={here("/sign-in")}
                  aria-label={en.account.headerSignIn}
                >
                  <Icon name="user" size={22} />
                </RouterLink>
              )}
            </div>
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
