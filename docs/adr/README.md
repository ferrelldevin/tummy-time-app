# Architecture decision records (ADRs)

One short page per decision that would be expensive to change later. Format after Michael Nygard: context, decision, options not taken, consequences, and what would reopen it.

**Status words:** Proposed (recommended, waiting on approval), Accepted, Superseded by NNNN.

Records 0001 to 0009 are still **Proposed**: Professor Gupta approves the platform, Devin the rest. A record that said it is accepted when its pull request merges is marked Accepted once that pull request is in `main`. Number 0021 is claimed twice by open pull requests: #94 (`0021-visual-gate.md`) and #100 (`0021-visual-review-with-argos.md`). Whichever merges second takes the next free number (0023) before it merges.

| # | Decision | Status |
|---|---|---|
| [0001](0001-stack.md) | Stack: TypeScript end to end, React PWA, Fastify API, SQL database | Proposed |
| [0002](0002-repo-layout.md) | One repo with workspaces | Proposed |
| [0003](0003-sign-in-seam.md) | Sign-in behind a seam; family code + PIN as the default | Proposed |
| [0004](0004-sessions.md) | Server-side sessions in a cookie | Proposed |
| [0005](0005-sync.md) | Sync: server is truth, last write to arrive wins | Proposed |
| [0006](0006-content-as-files.md) | Lessons and the safety card are files, not code | Proposed |
| [0007](0007-hosting.md) | Hosting: containers, temporary staging, then ODU | Proposed |
| [0008](0008-postgresql-and-database-users.md) | PostgreSQL, two database users, database required at start-up | Proposed |
| [0009](0009-rev-order-per-account.md) | One account's log writes are committed in rev order (account lock) | Proposed |
| [0010](0010-client-demo-build.md) | A client demo build with a pretend API in the browser | Accepted |
| [0011](0011-guided-lessons.md) | Guided lessons, one screen at a time | Accepted |
| [0012](0012-research-event-spine.md) | One research event spine, built early and switched off | Proposed |
| [0013](0013-lesson-order.md) | Lesson order: a gate, a choice, and what opens next | Accepted |
| [0014](0014-accounts-and-family-code.md) | An owner sign-in for the family, and the family code for everyone else | Accepted |
| [0015](0015-caregivers-in-a-shared-family.md) | Who is using the family code, and who logged each tummy time | Accepted |
| [0016](0016-edit-only-changes-a-live-entry.md) | An edit (`If-Match: *`) only changes an entry that is still there | Proposed |
| [0017](0017-short-screens-and-planned-lessons.md) | Short lesson screens, a photo field, and planned lessons that do not block | Accepted for the demo (planned-lesson rule inferred) |
| [0018](0018-confirm-before-changing-ways-in.md) | Confirm it is the owner before changing the family's ways in | Accepted |
| [0019](0019-sign-offs-for-word-list-words.md) | Sign-offs for words that live in the word list | Accepted |
| [0020](0020-sample-scene-photos.md) | Sample photos for the everyday scenes, with the drawings kept as the fallback | Accepted for the demo |
| [0022](0022-one-first-load-file.md) | The app's first load is one JavaScript file | Accepted |

To add one: copy the newest file, give it the next number, and add a row here. Never edit an Accepted record's decision; write a new one that supersedes it.
