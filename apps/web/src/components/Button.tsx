import type { ButtonHTMLAttributes, MouseEvent, Ref } from "react";

/**
 * "danger": a soft red, for an act that removes something (Delete for good). Soft on purpose: the
 * easy choice beside it (Keep) is the filled one, so the red is never the button that draws the eye.
 */
export type ButtonVariant = "primary" | "secondary" | "danger";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  block?: boolean;
  large?: boolean;
  /** Lets a screen move focus to this button (for example to Undo after a delete). */
  ref?: Ref<HTMLButtonElement> | undefined;
  /**
   * Waiting for something (saving, signing in). The button stays focusable and is marked
   * aria-disabled, and a press does nothing. Never use native `disabled` for this: a disabled
   * button drops keyboard and screen reader focus to the top of the page (WCAG 2.4.3).
   */
  busy?: boolean | undefined;
}

/** A real <button>. Defaults to type="button" so it never submits a form by accident. */
export function Button({
  variant = "primary",
  block = false,
  large = false,
  type = "button",
  className,
  busy = false,
  onClick,
  ...rest
}: ButtonProps) {
  const classes = ["btn", `btn--${variant}`, block ? "btn--block" : "", large ? "btn--large" : ""]
    .concat(className ?? "")
    .filter(Boolean)
    .join(" ");
  const press = (event: MouseEvent<HTMLButtonElement>) => {
    if (busy) {
      // Also stops a submit button from sending its form again.
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };
  return (
    <button
      type={type}
      className={classes}
      {...rest}
      {...(busy ? { "aria-disabled": true } : {})}
      onClick={press}
    />
  );
}
