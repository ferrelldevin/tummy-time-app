import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { en } from "../strings/en";
import { Button } from "./Button";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  closeLabel?: string;
  /**
   * Called when the close button itself is pressed, before onClose. Escape does not call it, so a
   * screen can tell "close and don't ask again" apart from an Escape that only puts it off.
   */
  onCloseButton?: () => void;
  /**
   * Asked as the dialog closes: false leaves focus where it is (a link in the dialog moved to
   * another screen, whose heading takes focus). Focus goes back to the opener by default.
   */
  shouldRestoreFocus?: () => boolean;
  /** "sheet": rises from the bottom of a phone screen, for a short list of choices. */
  variant?: "dialog" | "sheet";
  /**
   * A dialog that asks before something that cannot be undone: its own button for that act, in
   * the soft red, side by side with the close button. The close button (Keep) is then the filled,
   * easy choice, first in the row, and takes focus when the dialog opens.
   */
  confirm?: { label: string; onConfirm: () => void; busy?: boolean };
}

/**
 * A modal dialog built on the browser's <dialog> element. showModal() makes the rest of the page
 * inert, traps Tab inside, and closes on Escape. We also remember the opener and give focus back.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  closeLabel = en.dialog.close,
  onCloseButton,
  variant = "dialog",
  shouldRestoreFocus,
  confirm,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      opener.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // The browser fires "close" for Escape, for dialog.close(), and for form method=dialog.
  const handleClose = () => {
    if (shouldRestoreFocus?.() ?? true) opener.current?.focus();
    opener.current = null;
    onClose();
  };

  return (
    <dialog
      ref={ref}
      className={variant === "sheet" ? "dialog dialog--sheet" : "dialog"}
      aria-labelledby={titleId}
      // The body is read with the title, even though focus starts on the first button.
      aria-describedby={bodyId}
      onClose={handleClose}
    >
      <h2 id={titleId}>{title}</h2>
      <div id={bodyId} className="stack">
        {children}
      </div>
      <div className={confirm ? "dialog__actions dialog__actions--pair" : "dialog__actions"}>
        <Button
          variant={confirm ? "primary" : "secondary"}
          onClick={() => {
            onCloseButton?.();
            ref.current?.close();
          }}
        >
          {closeLabel}
        </Button>
        {confirm ? (
          <Button variant="danger" busy={confirm.busy} onClick={confirm.onConfirm}>
            {confirm.label}
          </Button>
        ) : null}
      </div>
    </dialog>
  );
}
