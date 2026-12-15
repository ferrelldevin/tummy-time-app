import { InstallIcon } from "./InstallIcons";
import type { InstallIconName } from "./InstallIcons";

/** One step: what to do, an optional short "how to spot it", and a picture of the button. */
export interface InstallStep {
  readonly do: string;
  readonly hint: string;
  /** A drawn button (Share, the menu dots). */
  readonly icon?: InstallIconName;
  /** A button that is only a word on the phone ("Add", "Install"): drawn as that word. */
  readonly key?: string;
}

/**
 * Numbered steps with a small picture of the button to look for. Used by the Add to your home
 * screen page. The number is drawn by CSS (like a lesson's steps), and the list is a real <ol>,
 * so a screen reader says "1 of 3". The pictures are decorative: the words name each button.
 */
export function InstallSteps({ steps }: { steps: readonly InstallStep[] }) {
  return (
    <ol className="install-steps" role="list">
      {steps.map((step) => (
        <li key={step.do} className="install-steps__item">
          <span className="install-steps__visual" aria-hidden="true">
            {step.icon ? (
              <InstallIcon name={step.icon} size={28} />
            ) : (
              <span className="install-key">{step.key}</span>
            )}
          </span>
          <span className="install-steps__text">
            <span className="install-steps__do">{step.do}</span>
            {step.hint ? (
              <>
                {" "}
                <span className="install-steps__hint">{step.hint}</span>
              </>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
