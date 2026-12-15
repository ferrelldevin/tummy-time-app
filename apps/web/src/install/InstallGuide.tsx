import { useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Button } from "../components/Button";
import { InstallIcon } from "./InstallIcons";
import { InstallSteps } from "./InstallSteps";
import { install, useCanInstall } from "./install-offer";
import { isStandalone, platformOf } from "./rules";
import type { Platform } from "./rules";
import { en } from "../strings/en";

const t = en.install;
const PLATFORMS: readonly Platform[] = ["iphone", "android", "computer"];
const PANEL = {
  iphone: { lead: t.iphoneLead, steps: t.iphoneSteps, done: t.iphoneDone },
  android: { lead: t.androidLead, steps: t.androidSteps, done: t.androidDone },
  computer: { lead: t.computerLead, steps: t.computerSteps, done: t.computerDone },
} as const;

/** The tab the arrow keys, Home and End move to, or null for any other key. */
function nextTab(key: string, at: number): number | null {
  const last = PLATFORMS.length - 1;
  if (key === "ArrowRight") return at === last ? 0 : at + 1;
  if (key === "ArrowLeft") return at === 0 ? last : at - 1;
  if (key === "Home") return 0;
  if (key === "End") return last;
  return null;
}

/**
 * The body of the Add to your home screen page (pages/AddToHomeScreen.tsx): one tab per kind of
 * device, opening on the person's own, with numbered steps and a small picture of each button to
 * look for. Loaded with InstallScreens.tsx when the page is opened, so it costs nothing on the
 * app's first load (the 150 KB budget). The app's offline copy still holds it.
 *
 * The tabs follow the WAI-ARIA tabs pattern: one Tab stop for the row, the arrow keys (and Home,
 * End) move between tabs and show each one at once, then Tab goes into the open panel.
 *
 * CHECK BY HAND: a person must follow these steps on a real iPhone (Safari), a real Android
 * phone (Chrome) and a computer (Chrome or Edge) and fix the words if the menus have changed.
 * The steps name the buttons ("the Share button", "Add to Home Screen"), not where they sit on
 * the screen, so small menu changes do not make them wrong.
 */
export default function InstallGuide() {
  const canInstall = useCanInstall();
  const [open, setOpen] = useState<Platform>(() => platformOf(navigator));
  const tabs = useRef<Partial<Record<Platform, HTMLButtonElement | null>>>({});
  const base = useId();
  const tabId = (p: Platform) => `${base}-tab-${p}`;
  const panelId = (p: Platform) => `${base}-panel-${p}`;

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = nextTab(event.key, PLATFORMS.indexOf(open));
    if (next === null) return;
    event.preventDefault();
    const platform = PLATFORMS[next] ?? open;
    setOpen(platform);
    tabs.current[platform]?.focus();
  };

  return (
    <div className="install-guide">
      <p className="lead">{t.intro}</p>
      {isStandalone(window) ? (
        <p className="install-guide__added">
          <InstallIcon name="done" />
          {t.alreadyAdded}
        </p>
      ) : null}
      {canInstall ? (
        <div className="install-guide__offer">
          <p>{t.canInstall}</p>
          <Button onClick={() => void install()}>{t.installButton}</Button>
        </div>
      ) : null}
      <div className="install-tabs" role="tablist" aria-label={t.tabsLabel}>
        {PLATFORMS.map((p) => (
          <button
            key={p}
            ref={(el) => {
              tabs.current[p] = el;
            }}
            type="button"
            role="tab"
            id={tabId(p)}
            className="install-tabs__tab"
            aria-selected={open === p}
            aria-controls={panelId(p)}
            tabIndex={open === p ? 0 : -1}
            onClick={() => {
              setOpen(p);
            }}
            onKeyDown={onKeyDown}
          >
            {t.tabs[p]}
          </button>
        ))}
      </div>
      {PLATFORMS.map((p) => (
        <div
          key={p}
          role="tabpanel"
          id={panelId(p)}
          aria-labelledby={tabId(p)}
          tabIndex={0}
          hidden={open !== p}
          className="install-panel"
        >
          <p className="install-panel__lead">{PANEL[p].lead}</p>
          {p === "iphone" ? <p className="install-panel__note">{t.iphoneInApp}</p> : null}
          <InstallSteps steps={PANEL[p].steps} />
          <p className="install-panel__done">
            <InstallIcon name="done" />
            {PANEL[p].done}
          </p>
          {p === "computer" ? <p className="install-panel__note">{t.computerMac}</p> : null}
        </div>
      ))}
      <p className="install-guide__offline">{t.offline}</p>
    </div>
  );
}
