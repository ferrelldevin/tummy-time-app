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
 * once the first lesson is done (install/moment.ts and InstallPromptWhenReady.tsx). It shows at
 * most once a visit: after Not now, Close, Escape, or leaving Home while it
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
 * It takes no focus when it appears, so a person reading Home is not pulled away. A screen reader
 * hears one short line when it appears, from a hidden status line outside the card (the card
 * itself is not a live region, so a change inside it is not read twice). The Tab key reaches it
 * in page order, after Your lessons, and Escape closes it. Focus that was inside it goes to
 * the main area when it closes, never to the top of the page.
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

  // Said once, after the empty status line is already on the page, so screen readers hear it.
  useEffect(() => {
    if (!shown || wasShown.current) return;
    wasShown.current = true;
    const title = device === "computer" && shown === "install" ? t.computerTitle : t.title;
    setSaid(`${t.announce} ${title}`);
  }, [shown, device]);

  // At most once a visit: leaving Home after the card has shown ends it for the visit.
  useEffect(() => {
    if (onHome || !wasShown.current || phase === "closed") return;
    promptMemory.dismiss();
    setPhase("closed");
  }, [onHome, phase]);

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
