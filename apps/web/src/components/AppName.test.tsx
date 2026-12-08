import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { en } from "../strings/en";
import { AppName } from "./AppName";

describe("AppName", () => {
  it("shows the client's name for the app", () => {
    expect(en.appName).toBe("TeleTummy");
  });

  it("can wrap between Tele and Tummy, and reads as one plain word", () => {
    const { container } = render(
      <span>
        <AppName />
      </span>,
    );
    const span = container.querySelector("span");
    expect(span?.textContent).toBe("TeleTummy");
    expect(span?.innerHTML).toBe("Tele<wbr>Tummy");
  });
});
