import { Page } from "../components/Page";
import { en } from "../strings/en";
import InstallGuide from "./InstallGuide";

/**
 * Everything the app shows about adding it to the home screen, in one file that loads only when
 * needed: the card on Home (InstallPrompt.tsx), once the person has done something during this
 * visit, and the Add to your home screen page. None of it is in the app's first load (the 150 KB
 * budget).
 *
 * One file rather than two on purpose: the build groups shared code by which files use it, and
 * two small install files that use the catalog and buttons but not the page frame made it split
 * that shared code into extra pieces, which cost more on first load than this whole file.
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
