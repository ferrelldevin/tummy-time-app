import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router";
import { en } from "../strings/en";
import InstallCard from "./InstallCard";
import { install, useCanInstall, useInstalledNow } from "./install-offer";
import { installSlot } from "./slot";
import {
  canAddByHandOnIos,
  isIosInApp,
  isStandalone,
  platformOf,
  promptKind,
  promptMemory,
} from "./rules";

const t = en.install.prompt;

type Phase = "offer" | "later" | "closed";

/**
 * "Add TeleTummy to your home screen": one card on Home, in the page under Your lessons, so it
 * covers nothing (Devin, Dec 31: floating above the tab bar it covered Start lesson). This logic
 * stays mounted in App.tsx and draws the card into Home's spot for it (slot.ts). Loaded only
 * once the first lesson is done (install/moment.ts and InstallPromptWhenReady.tsx). Not now,
 * Close and Escape end it for the visit: after Not now, Close, Escape, or leaving Home while it
 * shows, it is gone until the app is opened again. Never when the app is already on the home
 * screen.
 *
 * - Chrome and Edge (Android, computers): Install opens the browser's own install question, so
 *   adding the app is one more tap. If the person says no there, or picks Not now, the card
 *   points to the steps page. On a computer it says "your computer", not "home screen".
 * - iPhone and iPad: a page cannot install itself there, so the card shows the taps to make.
 *   Inside another app's built-in browser it shows how to open the page in Safari first.
 * - Any other browser, or Chrome before it offers (the demo has no service worker, so Chrome may
 *   never offer there): no card. The Add to your home screen page still has the steps.
 *
 * It takes no focus when it appears, so a person reading Home is not pulled away. When it is
 * simply part of Home as Home opens, nothing is said: it is in the page like any other card. Only
 * when it appears on a Home that is already open (Chrome offering late) does a hidden status line
 * outside the card say so, once (the card itself is not a live region, so a change inside it is
 * not read twice). The Tab key reaches it in page order, after Your lessons, and Escape closes
 * it. Focus that was inside it goes to the Your lessons heading just above, never to the top.
 */
export default function InstallPrompt() {
  const { pathname } = useLocation();
  const canInstall = useCanInstall();
  const installedNow = useInstalledNow();
  const dismissed = useSyncExternalStore(promptMemory.subscribe, promptMemory.dismissed);
  const slot = useSyncExternalStore(installSlot.subscribe, installSlot.get);
  const [phase, setPhase] = useState<Phase>("offer");
  const [busy, setBusy] = useState(false);
  // The hidden status line's words. Set once when the card appears (and on "No problem" only
  // when focus did not move there), so each change is said once.
  const [said, setSaid] = useState("");
  const card = useRef<HTMLElement>(null);
  const focusLater = useRef(false);
  const wasShown = useRef(false);
  const onHome = pathname === "/";
  const device = platformOf(navigator);

  const kind =
    phase === "closed"
      ? null
      : promptKind({
          onHome,
          standalone: isStandalone(window),
          installedNow,
          dismissed,
          // This file only loads once the first lesson is done.
          didSomething: true,
          canInstall,
          iosByHand: canAddByHandOnIos(navigator),
          iosInApp: isIosInApp(navigator),
        });
  // "later" outlives the browser's offer (it was used), so it does not wait on `kind`.
  const later = phase === "later" && onHome && !installedNow;
  // While the browser's question is open the offer is already used; keep the card as it was.
  // Drawn only where Home has its spot for it.
  const shown = slot ? (later ? "later" : busy ? "install" : kind) : null;

  // Did the card just appear on a Home that was already open without it? Only then is it said.
  const before = useRef<{ slot: HTMLElement | null; shown: boolean } | null>(null);
  const appearedInPlace =
    shown !== null &&
    slot !== null &&
    before.current !== null &&
    before.current.slot === slot &&
    !before.current.shown;

  // Said once, after the empty status line is already on the page, so screen readers hear it.
  useEffect(() => {
    if (!shown || wasShown.current) return;
    wasShown.current = true;
    if (!appearedInPlace) return;
    const title = device === "computer" && shown === "install" ? t.computerTitle : t.title;
    setSaid(`${t.announce} ${title}`);
  }, [shown, device, appearedInPlace]);
  // After the effect above, so it compares with the render before.
  useEffect(() => {
    before.current = { slot, shown: shown !== null };
  });

  const focusWasInside = () => card.current?.contains(document.activeElement) ?? false;

  /** Closes the card for the rest of the visit. */
  const close = () => {
    const inside = focusWasInside();
    promptMemory.dismiss();
    setPhase("closed");
    if (inside) focusNearby();
  };

  /** The Your lessons heading just above the card; the main area if it is not there. */
  const focusNearby = () => {
    const heading = slot?.previousElementSibling?.querySelector<HTMLElement>("h2");
    if (!heading) {
      document.getElementById("main")?.focus();
      return;
    }
    if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
    heading.focus();
  };

  /** "Not now", or no in the browser's question: the card turns into a pointer to the steps. */
  const showLater = () => {
    const inside = focusWasInside();
    // Focus moves to the "No problem" heading, which a screen reader reads; the status line
    // says it only when focus is not there to do so.
    focusLater.current = inside;
    if (!inside) setSaid(t.laterTitle);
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
    <>
      <p className="visually-hidden install-status" role="status" data-install-status="">
        {said}
      </p>
      {shown && slot
        ? createPortal(
            <InstallCard
              shown={shown}
              device={device}
              busy={busy}
              cardRef={card}
              focusLater={focusLater}
              onInstall={() => void onInstall()}
              onNotNow={showLater}
              onClose={close}
            />,
            slot,
          )
        : null}
    </>
  );
}
