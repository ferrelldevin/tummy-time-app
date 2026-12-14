import { Component, type ReactNode } from "react";
import { en } from "../strings/en";

/**
 * The last safety net: if a screen throws while drawing, or its code fails to load (for example
 * an old copy of the app asking for a file that a newer version replaced), show a calm message
 * and a Reload button instead of a blank white page. Nothing is logged or sent anywhere.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="crash-screen stack" id="main">
        <h1>{en.states.errorTitle}</h1>
        <p>{en.states.crashBody}</p>
        <button
          type="button"
          className="btn btn--primary btn--block"
          onClick={() => {
            window.location.reload();
          }}
        >
          {en.states.reload}
        </button>
      </main>
    );
  }
}
