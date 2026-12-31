import { screen } from "@testing-library/react";
import { en } from "../strings/en";

/**
 * The header's "Worried?" link, the one-tap way to When to call on every screen (Dec 30, in place
 * of the bottom bar's When to call tab). Its name starts with the word that is seen, then the
 * screen it opens, for screen readers.
 */
export function worriedLink(): HTMLAnchorElement {
  const header = screen.getByRole("banner");
  const link = Array.from(header.querySelectorAll("a")).find((a) =>
    a.textContent.startsWith(en.header.worried),
  );
  if (!link) throw new Error("no Worried? link in the header");
  return link;
}
