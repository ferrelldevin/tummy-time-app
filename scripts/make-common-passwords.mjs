// Makes apps/api/src/auth/common-passwords.ts, the list of common long passwords that the API
// refuses (ADR 0014). Run by hand when the list should change:
//
//   node scripts/make-common-passwords.mjs <path to Pwdb_top-1000000.txt>
//
// The source is SecLists, Passwords/Common-Credentials/Pwdb_top-1000000.txt (MIT License,
// Copyright (c) 2018 Daniel Miessler). Download it yourself; it is not kept in this repo.
import { readFileSync, writeFileSync } from "node:fs";

const [source] = process.argv.slice(2);
if (!source) {
  console.error("Usage: node scripts/make-common-passwords.mjs <path to Pwdb_top-1000000.txt>");
  process.exit(1);
}

const kept = [];
const seen = new Set();
for (const line of readFileSync(source, "utf8").split(/\r?\n/u)) {
  const word = line.normalize("NFC").toLowerCase();
  const length = [...word].length;
  if (length < 15 || length > 128) continue;
  // Printable characters only: no control characters, no line separators.
  if (/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(word)) continue;
  // Leave out anything that looks like an address, and anything awkward to quote.
  if (/[@"\\`]|:\/\/|www\./u.test(word)) continue;
  // Hex strings are leaked hashes, not passwords anyone types.
  if (/^[0-9a-f*]{16,}$/u.test(word)) continue;
  if (seen.has(word)) continue;
  seen.add(word);
  kept.push(word);
}

const header = `/**
 * Common passwords of 15 characters or more, lower-cased, one per line (ADR 0014).
 *
 * Made by scripts/make-common-passwords.mjs from SecLists, Passwords/Common-Credentials/
 * Pwdb_top-1000000.txt (MIT License, Copyright (c) 2018 Daniel Miessler; see CREDITS.md):
 * every entry of 15 to 128 characters, lower-cased, with entries that hold an "@", an address,
 * a quote, a backslash or only hex digits left out. Shorter entries are not needed: the app
 * refuses every password under 15 characters anyway.
 *
 * Generated file: do not edit by hand.
 */
`;
writeFileSync(
  new URL("../apps/api/src/auth/common-passwords.ts", import.meta.url),
  `${header}export const COMMON_LONG_PASSWORDS =\n  ${JSON.stringify(kept.join("\n"))};\n`,
);
console.log(`Kept ${String(kept.length)} passwords.`);
