/**
 * Which consented caregiver is using this phone (Block 10, ADR 0012).
 *
 * Always null until Block 15 builds consent: there a caregiver taps who they are (from the
 * relationship list), the server makes their study_participants row, and this answers its ID.
 * While it answers null, recordEvent() records nothing and asks the server nothing.
 */
export function currentParticipantId(): string | null {
  return null;
}
