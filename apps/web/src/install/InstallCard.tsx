import { useEffect, useId, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import { BrandMark } from "../components/BrandMark";
import { Button } from "../components/Button";
import { Link } from "../components/Link";
import { en } from "../strings/en";
import { InstallIcon } from "./InstallIcons";
import type { InstallIconName } from "./InstallIcons";
import type { Platform } from "./rules";

const t = en.install.prompt;
const GUIDE = "/add-to-home-screen";
const IPHONE_ICONS: readonly (InstallIconName | null)[] = ["share", "addSquare", null];
const IN_APP_ICONS: readonly InstallIconName[] = ["menu", "safari"];

export interface InstallCardProps {
  shown: "install" | "iphone" | "openInSafari" | "later";
  /** On a computer the card says "your computer", not "home screen". */
  device: Platform;
  busy: boolean;
  /** The card's box, for InstallPrompt to tell whether focus is inside it. */
  cardRef: RefObject<HTMLElement | null>;
  /** Set by InstallPrompt when the "No problem" card should take focus once it is drawn. */
  focusLater: RefObject<boolean>;
  onInstall: () => void;
  onNotNow: () => void;
  onClose: () => void;
}

/**
 * The card itself, drawn only when InstallPrompt decides to show it. Loaded with InstallPrompt,
 * only once the person has done something this visit, so it costs nothing on the first load of
 * the app (the 150 KB budget).
 */
export default function InstallCard({
  shown,
  device,
  busy,
  cardRef,
  focusLater,
  onInstall,
  onNotNow,
  onClose,
}: InstallCardProps) {
  const titleId = useId();
  const laterHeading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (shown === "later" && focusLater.current) {
      focusLater.current = false;
      laterHeading.current?.focus();
    }
  }, [shown, focusLater]);

  // Room at the end of the page, so the card never covers the last thing on Home, and a control
  // that gets focus scrolls clear of it (WCAG 2.4.11).
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const root = document.documentElement;
    const measure = () => {
      root.style.setProperty("--install-card-space", `${String(el.offsetHeight)}px`);
    };
    measure();
    root.dataset.installCard = "";
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      delete root.dataset.installCard;
      root.style.removeProperty("--install-card-space");
    };
  }, [cardRef]);

  // Escape anywhere inside the card closes it. A native listener: the card is a landmark, not a
  // control, so a React onKeyDown on it would make it look like a click target.
  const escape = useRef(onClose);
  useEffect(() => {
    escape.current = busy ? () => undefined : onClose;
  });
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      escape.current();
    };
    el.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("keydown", onKey);
    };
  }, [cardRef]);

  return (
    // An <aside> (a "complementary" landmark), named by its title: a tip beside the page, which
    // screen reader users can find in the landmarks list. It sits outside <main>, so it must be
    // a landmark itself (axe "region": all content inside landmarks).
    <aside ref={cardRef} className="install-card" aria-labelledby={titleId}>
      {shown === "later" ? (
        <>
          <h2 ref={laterHeading} id={titleId} tabIndex={-1} className="install-card__title">
            {t.laterTitle}
          </h2>
          <p>{t.laterBody}</p>
          <div className="install-card__actions">
            <Link appearance="primary" to={GUIDE} onClick={onClose}>
              {t.howTo}
            </Link>
            <Button variant="secondary" onClick={onClose}>
              {t.close}
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="install-card__head">
            <span className="install-card__mark">
              <BrandMark />
            </span>
            <h2 id={titleId} className="install-card__title">
              {device === "computer" && shown === "install" ? t.computerTitle : t.title}
            </h2>
          </div>
          {shown === "install" ? (
            <>
              <p>{device === "computer" ? t.computerBody : t.body}</p>
              <div className="install-card__actions">
                <Button onClick={onInstall} busy={busy}>
                  {t.install}
                </Button>
                <Button variant="secondary" onClick={onNotNow} busy={busy}>
                  {t.notNow}
                </Button>
              </div>
            </>
          ) : shown === "openInSafari" ? (
            <>
              <p>{t.inAppBody}</p>
              <ol className="install-card__steps" role="list">
                {t.inAppSteps.map((step, i) => (
                  <li key={step}>
                    <span className="install-card__step-visual" aria-hidden="true">
                      <InstallIcon name={IN_APP_ICONS[i] ?? "menu"} size={22} />
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <div className="install-card__actions">
                <Link appearance="secondary" to={GUIDE} onClick={onClose}>
                  {t.allSteps}
                </Link>
                <Button variant="secondary" onClick={onClose}>
                  {t.notNow}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p>{t.iphoneBody}</p>
              <ol className="install-card__steps" role="list">
                {t.iphoneSteps.map((step, i) => {
                  const icon = IPHONE_ICONS[i];
                  return (
                    <li key={step}>
                      <span className="install-card__step-visual" aria-hidden="true">
                        {icon ? (
                          <InstallIcon name={icon} size={22} />
                        ) : (
                          <span className="install-key">{en.install.iphoneSteps[2].key}</span>
                        )}
                      </span>
                      <span>{step}</span>
                    </li>
                  );
                })}
              </ol>
              <div className="install-card__actions">
                <Link appearance="secondary" to={GUIDE} onClick={onClose}>
                  {t.allSteps}
                </Link>
                <Button variant="secondary" onClick={onClose}>
                  {t.notNow}
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </aside>
  );
}
