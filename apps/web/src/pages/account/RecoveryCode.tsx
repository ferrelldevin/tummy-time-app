import { useState } from "react";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Page } from "../../components/Page";
import { en } from "../../strings/en";

const t = en.account.recoveryCode;

/** "ABCD-EFGH-..." to "A B C D, E F G H, ...": read one character at a time by a screen reader. */
function spelledOut(code: string): string {
  return code
    .split("-")
    .map((group) => group.split("").join(" "))
    .join(", ");
}

/**
 * The recovery code (ADR 0025), large for the eye, with each group of four kept whole so a line
 * never breaks inside one, and one character at a time for a screen reader.
 */
export function RecoveryCodeDisplay({ code }: { code: string }) {
  return (
    <Card>
      <p className="family-code recovery-code" aria-hidden="true" data-testid="recovery-code">
        {code.split("-").map((group, i) => (
          <span key={i} className="recovery-code__group">
            {group}
          </span>
        ))}
      </p>
      <p className="visually-hidden">
        {t.spelledOut} {spelledOut(code)}
      </p>
    </Card>
  );
}

/**
 * Copies the code, with dashes, so it can go into a password app or a note. Never stored: the
 * code lives only in the memory of the screen that shows it.
 */
export function CopyCodeButton({ code }: { code: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <>
      <Button
        variant="secondary"
        block
        onClick={() => {
          // Some browsers and in-app web views have no clipboard at all.
          const clipboard = navigator.clipboard as Clipboard | undefined;
          if (!clipboard) {
            setState("failed");
            return;
          }
          clipboard.writeText(code).then(
            () => {
              setState("copied");
            },
            () => {
              setState("failed");
            },
          );
        }}
      >
        {t.copy}
      </Button>
      <p role="status" className="fine-print">
        {state === "copied" ? t.copied : state === "failed" ? t.copyFailed : ""}
      </p>
    </>
  );
}

/**
 * Shown once, right after the family code at sign-up, and after "Make a new recovery code". The
 * code is gone when this screen closes or the page reloads; only its keyed hash is on the server.
 */
export function YourRecoveryCode({
  code,
  onDone,
  doneLabel = t.done,
}: {
  code: string;
  onDone: () => void;
  doneLabel?: string;
}) {
  return (
    <Page title={t.title} focusHeading>
      <p>{t.lead}</p>
      <RecoveryCodeDisplay code={code} />
      <CopyCodeButton code={code} />
      <p>
        <strong>{t.saveIt}</strong>
      </p>
      <p>{t.private}</p>
      <p>{t.once}</p>
      <Button block large onClick={onDone}>
        {doneLabel}
      </Button>
    </Page>
  );
}
