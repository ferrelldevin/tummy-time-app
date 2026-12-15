import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router";
import { usePlan } from "../plan/store";
import { install, useCanInstall, useInstalledNow } from "./install-prompt";
import { canAddByHandOnIos, hasUsedTheApp, isStandalone, promptKind, promptMemory } from "./rules";

// The card's drawing loads only when it is first shown (InstallCard.tsx).
const InstallCard = lazy(() => import("./InstallCard"));

const TIMER = "/start-tummy-time";

type Phase = "offer" | "later" | "closed";

/**
 * "Add TeleTummy to your home screen": one small card on Home, just above the tab bar, once the
 * person has used the app a little (install/rules.ts). Never on the first screen of a first
 * visit, never when the app is already on the home screen, and gone for the rest of the visit
 * after "Not now".
 *
 * - Chrome and Edge (Android, computers): Install opens the browser's own install question, so
 *   adding the app is one more tap. If the person says no there, or picks Not now, the card
 *   points to the steps page.
 * - iPhone and iPad: a page cannot install itself there, so the card shows the taps to make.
 * - Any other browser, or Chrome before it offers (the demo has no service worker, so Chrome may
 *   never offer there): no card. The Add to your home screen page still has the steps.
 *
 * Mounted once in App.tsx. It is not a modal: it takes no focus when it appears, so a person
 * reading Home is not pulled away. A screen reader hears it once (a polite status region), the
 * Tab key reaches it after the tab bar, and Escape closes it. Focus that was inside it goes to
 * the main area when it closes, never to the top of the page.
 */
export function InstallPrompt() {
  const { pathname } = useLocation();
  const plan = usePlan();
  const canInstall = useCanInstall();
  const installedNow = useInstalledNow();
  const dismissed = useSyncExternalStore(promptMemory.subscribe, promptMemory.dismissed);
  const openedTimer = useSyncExternalStore(promptMemory.subscribe, promptMemory.openedTimer);
  const [phase, setPhase] = useState<Phase>("offer");
  const [busy, setBusy] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const focusLater = useRef(false);
  const onHome = pathname === "/";

  useEffect(() => {
    if (pathname === TIMER) promptMemory.sawTimer();
  }, [pathname]);

  // Leaving Home with the "No problem" card open closes it for good.
  useEffect(() => {
    if (!onHome && phase === "later") setPhase("closed");
  }, [onHome, phase]);

  const kind =
    phase === "closed"
      ? null
      : promptKind({
          onHome,
          standalone: isStandalone(window),
          installedNow,
          dismissed,
          used: hasUsedTheApp(
            { answeredGettingStarted: plan.profile !== null, lessonsDone: plan.done.length },
            openedTimer,
          ),
          canInstall,
          iosByHand: canAddByHandOnIos(navigator),
        });
  // "later" outlives the browser's offer (it was used), so it does not wait on `kind`.
  const later = phase === "later" && onHome && !installedNow;
  // While the browser's question is open the offer is already used; keep the card as it was.
  const shown = later ? "later" : busy ? "install" : kind;

  const focusWasInside = () => card.current?.contains(document.activeElement) ?? false;

  /** Closes the card for the rest of the visit. */
  const close = () => {
    const inside = focusWasInside();
    promptMemory.dismiss();
    setPhase("closed");
    if (inside) document.getElementById("main")?.focus();
  };

  /** "Not now", or no in the browser's question: the card turns into a pointer to the steps. */
  const showLater = () => {
    focusLater.current = focusWasInside();
    promptMemory.dismiss();
    setPhase("later");
  };

  const onInstall = async () => {
    setBusy(true);
    const outcome = await install();
    setBusy(false);
    if (outcome === "dismissed") showLater();
    else close();
  };

  return (
    <div className="install-slot" role="status">
      {shown ? (
        <Suspense fallback={null}>
          <InstallCard
            shown={shown}
            busy={busy}
            cardRef={card}
            focusLater={focusLater}
            onInstall={() => void onInstall()}
            onNotNow={showLater}
            onClose={close}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
