import { useEffect, useState } from "react";
import { en } from "../strings/en";
import { Icon } from "./Icon";

/**
 * The "lesson done" moment (the design studio's pick): a short bar that slides up from the bottom
 * and goes away by itself. The done note on the page says the same, and focus moves to that note,
 * so a screen reader hears it once; this bar is hidden from screen readers.
 * With reduced motion it appears without sliding (styles.css).
 */
export function DoneToast() {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => {
      setShown(false);
    }, 3500);
    return () => {
      window.clearTimeout(t);
    };
  }, []);
  if (!shown) return null;
  return (
    <div className="done-toast" aria-hidden="true">
      <span className="done-toast__icon">
        <Icon name="check" size={20} />
      </span>
      {en.lessons.doneToast}
    </div>
  );
}
