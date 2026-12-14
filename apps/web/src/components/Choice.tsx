import type { Ref } from "react";
import { Icon } from "./Icon";

/**
 * One radio or checkbox drawn as a large card: the whole card is the tap target. A form with a
 * problem passes describedBy (the error's id) to every choice, so the focused input names the
 * error itself: phone screen readers often skip a fieldset's description.
 */
export function Choice({
  type,
  name,
  label,
  checked,
  onChange,
  describedBy,
  ref,
}: {
  type: "radio" | "checkbox";
  name: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  describedBy?: string;
  ref?: Ref<HTMLInputElement>;
}) {
  return (
    <label className={checked ? "choice choice--on" : "choice"}>
      <input
        ref={ref}
        className="choice__input"
        type={type}
        name={name}
        checked={checked}
        {...(describedBy ? { "aria-describedby": describedBy } : {})}
        onChange={(e) => {
          onChange(e.target.checked);
        }}
      />
      <span className="choice__box" aria-hidden="true">
        <Icon name="check" size={18} />
      </span>
      <span className="choice__label">{label}</span>
    </label>
  );
}
