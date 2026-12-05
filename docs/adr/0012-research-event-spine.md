# 0012: One research event spine, built early and switched off

Status: Proposed (4 Dec 2026). Data map shapes approved by Devin on 4 Dec 2026. Built in Block 10 (walkthrough chapter 11); batches are 25 events, to stay under the API's 16 KB body limit.

## Context
- The client's vision document (2 Dec 2026) calls research infrastructure "the most essential" part of the prototype ("We think"): pseudonymous caregiver IDs, consent tracking, time-stamped events, editable assessments, content versions, CSV export, privacy controls.
- She wants to judge effectiveness in later studies "without rebuilding the system". Events added after the screens are built get missed or named differently screen by screen.
- Nothing may be collected for a study before the IRB rules (CLAUDE.md).
- The app works offline, so events can be recorded long before they reach the server.

## Decision
- One event function that every screen calls, with a fixed list of event names and values (the Data dictionary tab of the trace Sheet; shapes in `docs/data-map.md`, "Research events: approved, not built").
- A study switch, off by default. While it is off the function records nothing, anywhere. A test fails the build if anything is written while it is off. It turns on only with a recorded IRB approval.
- Events queue in an offline outbox on the phone with a random ID, the phone's time and the lesson's content version; the server adds its own time and ignores a repeated ID.
- A caregiver ID inside the family account, so two caregivers on one family code are told apart.
- Values are fixed choices or numbers. Never free text, names, exact dates, device IDs or network addresses.

## Alternatives considered
- **Build it with the study module (old plan).** Cheaper now, but every screen would be revisited and early pilot use would leave no comparable record.
- **A third-party analytics service.** Ruled out: CLAUDE.md bans trackers, and study data must stay on ODU's server.
- **Server logs as the record.** They hold no content version, miss offline use, and would tempt us to keep network addresses.

## Consequences
- Block 10 comes before Blocks 11 to 13, which then emit events from their first version.
- The data map test checks the tables once they are built; until then they sit in the "approved, not built" section.
- The IRB application can describe exactly what is recorded, from one list.
- Retention, withdrawal and account deletion for study data stay open for Block 15 and the IRB.
- Picture-sort answers name the picture by position (`picture-3`), not by screen. A lesson with two sort screens is checked loosely (the larger of the two limits) and its answers cannot be told apart by screen. No lesson has two today; if one does, add the screen to `check_answer` first.
