import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useSubmitOnce } from "./useSubmitOnce";

afterEach(cleanup);

/** A form whose submit work waits until the test lets it finish. */
function Form({ work }: { work: () => Promise<void> }) {
  const submitOnce = useSubmitOnce();
  return (
    <form
      aria-label="Test form"
      onSubmit={(e) => {
        submitOnce(e, work);
      }}
    >
      <button type="submit">Send</button>
    </form>
  );
}

function deferred() {
  let resolve: () => void = () => undefined;
  let reject: (e: Error) => void = () => undefined;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useSubmitOnce", () => {
  it("drops a second submit while the first is still working, then allows the next one", async () => {
    let pending = deferred();
    const work = vi.fn(() => pending.promise);
    render(<Form work={work} />);
    const form = screen.getByRole("form", { name: "Test form" });

    // Two submits back to back, as a fast double Enter fires them, before React re-renders.
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(work).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve();
      await pending.promise;
    });
    pending = deferred();
    fireEvent.submit(form);
    expect(work).toHaveBeenCalledTimes(2);
  });

  it("is free again after the work fails", async () => {
    const first = deferred();
    const work = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue(undefined);
    // The hook does not hide a failure: it surfaces as an unhandled rejection, as it did when
    // forms called `void submit(e)`. Forms catch their own errors; here it is expected.
    const onUnhandled = () => undefined;
    process.on("unhandledRejection", onUnhandled);
    try {
      render(<Form work={work as () => Promise<void>} />);
      const form = screen.getByRole("form", { name: "Test form" });
      fireEvent.submit(form);
      await act(async () => {
        first.reject(new Error("made-up failure"));
        await first.promise.catch(() => undefined);
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      fireEvent.submit(form);
      expect(work).toHaveBeenCalledTimes(2);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("always stops the browser's own form submit, the dropped one included", () => {
    const pending = deferred();
    render(<Form work={() => pending.promise} />);
    const form = screen.getByRole("form", { name: "Test form" });
    // fireEvent returns false when the handler called preventDefault.
    expect(fireEvent.submit(form)).toBe(false);
    expect(fireEvent.submit(form)).toBe(false);
  });
});
