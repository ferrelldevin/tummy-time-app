import { waitFor } from "@testing-library/react";
import { expect } from "vitest";

/**
 * Waits until the screen's sync line says this phone's copy of the log has been read. "Saved"
 * no longer shows on a screen where nothing was saved, so tests wait for this mark instead.
 */
export async function syncReady(): Promise<void> {
  await waitFor(() => {
    expect(document.querySelector('.sync-status[data-ready="true"]')).not.toBeNull();
  });
}
