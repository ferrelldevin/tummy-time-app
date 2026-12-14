import { Icon } from "./Icon";

/** One radio or checkbox drawn as a large card: the whole card is the tap target. */
export function Choice({
  type,
  name,
  label,
  checked,
  onChange,
}: {
  type: "radio" | "checkbox";
  name: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={checked ? "choice choice--on" : "choice"}>
      <input
        className="choice__input"
        type={type}
        name={name}
        checked={checked}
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
