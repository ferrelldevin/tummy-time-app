import { en } from "../strings/en";

export interface SkipLinkProps {
  /** The id of the element to jump to. It must exist on the page. */
  targetId: string;
  label?: string;
}

/**
 * First stop for keyboard users. Hidden until focused.
 *
 * A plain "#main" link would add an entry to the browser history (one more Back press on an
 * Android phone to leave the screen) and the router would count it as a new screen. So the click
 * only moves focus to the target. The href stays for a browser running no script.
 */
export function SkipLink({ targetId, label = en.skipLink }: SkipLinkProps) {
  return (
    <a
      className="skip-link"
      href={`#${targetId}`}
      onClick={(event) => {
        const target = document.getElementById(targetId);
        if (!target) return;
        event.preventDefault();
        // Focus needs a tabindex on an element that is not a control (AppShell's main has one).
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus();
      }}
    >
      {label}
    </a>
  );
}
