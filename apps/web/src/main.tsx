import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, MemoryRouter } from "react-router";
import { App } from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./design/tokens.css";
import "./styles.css";
import { trackInputModality } from "./input-modality";
import { listenForInstall } from "./install/install-prompt";
import { DemoScreenWatch } from "./update/DemoScreenWatch";
import { demoStartEntries, startDemoUpdates, startUpdates } from "./update/updates";

async function start() {
  // The browser's own "install" offer ("beforeinstallprompt") can come very early, and is sent
  // only once, so listen before anything waits (the demo below awaits its pretend API). It is
  // kept for the Add to your home screen page and the card on Home.
  listenForInstall();
  // The focus ring for keyboard use only, also in Safari (src/input-modality.ts).
  trackInputModality();
  const root = document.getElementById("root");
  if (!root) {
    throw new Error("Missing #root element in index.html");
  }
  // Demo build only (DEMO=1, see vite.config.ts): the pretend in-browser API, and screens kept
  // in memory instead of the address bar, so the page runs inside any host's frame, including a
  // claude.ai Artifact. In every other build __DEMO__ is false, so Vite drops this import and
  // the demo code is not in the bundle.
  if (__DEMO__) {
    const { installDemoServer } = await import("./demo/demo-server");
    installDemoServer();
  }
  // The demo reopens the screen the person was on after its own update reload, once
  // (src/update/updates.ts); otherwise it opens Home as before.
  const routed = __DEMO__ ? (
    <MemoryRouter initialEntries={demoStartEntries()}>
      <DemoScreenWatch />
      <App />
    </MemoryRouter>
  ) : (
    <BrowserRouter>
      <App />
    </BrowserRouter>
  );
  createRoot(root).render(
    <StrictMode>
      <ErrorBoundary>{routed}</ErrorBoundary>
    </StrictMode>,
  );

  // Offline (Block 7): the service worker and update checks. The demo has no worker, so it only
  // looks for a newer published demo when it starts or comes back to the front. The install
  // offer is listened for at the top of start().
  if (__DEMO__) startDemoUpdates();
  else startUpdates();
  // Research visit events (Block 10). The demo records nothing, so it does not start them.
  if (!__DEMO__) {
    void import("./study/visits").then(({ startStudyVisits }) => {
      startStudyVisits();
    });
  }
}

void start();
