import { en } from "../strings/en";

type Saved = keyof typeof en.privacy.saved;
type Phone = keyof typeof en.privacy.phone;

/**
 * Which line of the "Your privacy" page tells families about each server table in
 * docs/data-map.md. A test reads the table headings from the data map and fails if this list
 * and the map drift apart, so a new table cannot ship without a line on the privacy page.
 * `null` means the table only fills while research is switched on; the "Research" section
 * covers it.
 */
export const SERVER_TABLES: Readonly<Record<string, readonly Saved[] | null>> = {
  accounts: ["code"],
  sessions: ["phones"],
  tummy_logs: ["log"],
  audit_events: ["security"],
  logins: ["email"],
  login_identities: ["provider"],
  password_resets: ["reset"],
  caregivers: ["people"],
  babies: ["babies"],
  study_participants: null,
  study_events: null,
};

/**
 * The same check for the phone, one entry per row of the data map's phone tables, in the map's
 * order. A place can have more than one row (`tummy-plan` has two), so a new row under an
 * existing place still fails the test until it gets an entry here.
 *
 * Out of scope for both lists: a new field inside a table or row that is already listed. Whoever
 * adds a field to docs/data-map.md checks the page's line for that table by hand.
 */
export const PHONE_ROWS: readonly (readonly [where: string, covers: readonly Phone[] | null])[] = [
  ["Cookie", ["signedIn"]],
  ["Cookie `__Host-tummy_oidc`", null], // only during a Google or Microsoft sign-in, then gone
  ["IndexedDB", ["copy"]],
  ["Cache storage", null], // the app's own files, no family data
  ["sessionStorage `tummy-demo-update`", null], // demo build only: build file names and a screen
  ["localStorage `tummy-plan`", ["answers", "progress", "picked"]],
  // The optional display name for the caregiver. Not built yet. A baby never gets a name
  // (ADR 0026), so `never.names` ("Your baby's name") stays true.
  ["localStorage `tummy-plan`", null],
  ["IndexedDB `tummy-study`", null], // research only, switched off
  ["localStorage `tummy-demo-server`", null], // demo build only
];
