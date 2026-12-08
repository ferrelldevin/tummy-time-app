import { en } from "../strings/en";

/**
 * The app's name as shown on screen. "TeleTummy" is one long word, so at 200% text on a
 * small phone it cannot wrap and pushes the page sideways (WCAG 1.4.4, 1.4.10). A <wbr>
 * gives it the same break point the old two-word name had, between "Tele" and "Tummy".
 * Screen readers and copy-paste still get the plain name; <wbr> adds no text.
 */
export function AppName() {
  const name = en.appName;
  const split = name.indexOf("Tummy");
  if (split <= 0) return <>{name}</>;
  return (
    <>
      {name.slice(0, split)}
      <wbr />
      {name.slice(split)}
    </>
  );
}
