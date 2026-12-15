import { Page } from "../components/Page";
import { en } from "../strings/en";
import InstallGuide from "./InstallGuide";

/**
 * Everything the app shows about adding it to the home screen, in one file that loads only when
 * needed: the card on Home (InstallPrompt.tsx), once the person has done something during this
 * visit, and the Add to your home screen page. None of it is in the app's first load (the 150 KB
 * budget).
 *
 * One file for both: they share the steps, icons and rules, and a person who sees the card often
 * opens the page next. (Whatever later files there are, the first load stays one file: ADR 0022.)
 */
export { default as InstallPrompt } from "./InstallPrompt";

/** The Add to your home screen page (pages/AddToHomeScreen.tsx). */
export function InstallGuidePage() {
  return (
    <Page title={en.install.title}>
      <InstallGuide />
    </Page>
  );
}
