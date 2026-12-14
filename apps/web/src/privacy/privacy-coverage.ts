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
  study_participants: null,
  study_events: null,
};

/** The same check for the phone: each storage place in the data map's phone tables. */
export const PHONE_PLACES: Readonly<Record<string, readonly Phone[] | null>> = {
  Cookie: ["signedIn"],
  "Cookie `__Host-tummy_oidc`": null, // only during a Google or Microsoft sign-in, then gone
  IndexedDB: ["copy"],
  "Cache storage": null, // the app's own files, no family data
  "localStorage `tummy-plan`": ["answers", "progress"],
  "IndexedDB `tummy-study`": null, // research only, switched off
  "localStorage `tummy-demo-server`": null, // demo build only
};
