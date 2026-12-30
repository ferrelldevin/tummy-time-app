/**
 * Text for the development-only style guide page. It lives in its own file so the production
 * build never includes it. Not caregiver text, so it is not scored for reading level.
 */
export const styleguideText = {
  title: "Style guide (development only)",
  intro: "Every base component and standard state, for checking by eye and by keyboard.",
  colors: "Colors",
  type: "Type scale",
  buttons: "Buttons and links",
  primary: "Primary button",
  secondary: "Secondary button",
  disabled: "Disabled button",
  linkExample: "A link to Home",
  field: "Text field",
  fieldLabel: "Example label",
  fieldHint: "Example hint text.",
  fieldErrorLabel: "Example label with an error",
  fieldError: "Example error message.",
  card: "Card",
  cardTitle: "Example card",
  cardBody: "Example card text.",
  alerts: "Alerts",
  alertInfo: "Example note.",
  alertSuccess: "Example done message.",
  alertError: "Example problem message.",
  alertsNote:
    "Quiet notices: a soft tint, a small icon and a bold word for the kind. No coloured side stripe. As wide as the words, up to the column.",
  alertLong:
    "Example of a longer note that wraps onto a second line, to check the icon stays on the first line and the panel stops at the column.",
  emergency: "The one loud place",
  emergencyNote:
    "Only the When to call card looks like this: the soft red tint, a thin red edge and the red mark.",
  emergencyExample: "Example of the one urgent line.",
  keyPoint: "A lesson's key point",
  keyPointExample: "Example of a lesson's first line, its key point.",
  spinner: "Spinner",
  states: "Standard states",
  dialog: "Dialog",
  openDialog: "Open dialog",
  dialogTitle: "Example dialog",
  dialogBody: "Example dialog text. Press Escape or the close button to leave.",
  skipLinkNote: "The skip link is the first stop when you press Tab on any page.",
  colorGroups: {
    surfaces: "Surfaces",
    tints: "Soft tints",
    text: "Text",
    actions: "Actions and the urgent red",
    lines: "Lines and focus",
    drawing: "Drawing colors",
  },
  typeDisplay: "Headings: Nunito, heavy weight",
  typeBody: "Body: Nunito, every word a caregiver reads or taps",
  typeSample: "Every minute counts",
  typeBodySample: "Fussing is normal at first. Take it one step at a time.",
  shape: "Radius and elevation",
  radius: "Radius",
  elevation: "Elevation",
  brand: "Brand mark",
  brandNote:
    "First lift, redrawn, for sizes over 32 px. The browser tab uses a heavier small cut. It looks the same by day and night. Not the client's logo. The name comes from the string catalog.",
  brandAlt: "Embrace, the other mark from the studio's shortlist",
  illustrations: "Illustrations",
  illustrationsNote:
    "Placeholders. Flat fills, no outlines, three skin tones, the same window light in every scene.",
  photoSlot: "Photo slot",
  photoSlotNote:
    "Shows the drawing until the client sends a photo, and again if a photo fails to load.",
} as const;
