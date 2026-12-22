# Team plan: what we are building next and how we track it

The short version of the current plan, for everyone on the team. The live status of each item is on the team board, not here. This page changes only when the plan changes.

## Where things live

| What | Where | Who can see it |
|---|---|---|
| Live status of every task | [TeleTummy Team Board](https://github.com/users/ferrelldevin/projects/1) (GitHub Projects) | Devin and invited teammates |
| Code, issues, pull requests | This repo | Public |
| Live demo with sample data | [GitHub Pages](https://ferrelldevin.github.io/tummy-time-app/) | Public |
| Block-by-block build plan | [docs/build-plan.md](../build-plan.md) | Public |
| How each block was built | [docs/walkthrough/](../walkthrough/README.md) | Public |

## How we use the board

- Every piece of work is one card. Code work is an issue in this repo. People tasks (emails, approvals, meeting asks) are draft cards that stay private to the board.
- Status: **Todo**, **In Progress**, **Waiting** (blocked on someone outside the team), **Done**.
- Fill in **Owner**, **Area** and **Blocked by** on every card. **Plan step** is the step number in the build order below.
- A pull request that says `Closes #N` in its description moves issue #N to Done when it merges. New issues and pull requests in this repo land on the board by themselves.
- Two views: **Board** (columns by status) and **By owner** (who has what).

## Build order

None of these steps waits on the IRB, the ODU server or the client's sign-in confirmation. Steps 1, 3 and 4 are done; the rest are in order.

| Step | What gets built | Owner | Issue | State |
|---|---|---|---|---|
| 1 | Land the stacked pull requests into `main` | Devin approves | none | Done |
| 2 | Look and feel pass: storybook style, home screen, setup questions moved off Lesson 1, photo slots, logo options | Mohamed leads, Devin reviews | #22 | Mostly done (studio design, Home order, five-tab bar, Draft badge are in `main`). Left: logo, a side-by-side check against the design picks, and a check that every get-started question has left Lesson 1 |
| 3 | Timer doubles as a plain session log: add a session by hand, minutes and sessions a day, history | Claude builds, Devin reviews | #23 | Done |
| 4 | Demo lesson path following the client's lesson map: her lesson numbers, "all of" locks, unwritten lessons shown as Coming soon | Claude builds, Devin on content | #24 | Done |
| 4a | The timer opens once the first lesson is finished (the client's ask, Devin's pick); before that, Start tummy time says which lesson opens it | Claude builds, Devin reviews | to open | Next |
| 5 | Block 11 sign-up and pathways; Block 13 activities and crying coach | Split to agree between Devin and Mohamed | #25, #26 | Partly built: owner sign-in and family code (ADR 0014), caregivers (ADR 0015), crying coach screen. Left: check what remains against the Block 11 and Block 13 cards in `docs/build-plan.md` |
| 6 | Block 15 study module, built switched off: consent, survey engine fed by config, CSV export | Claude builds, reviewed by a second model | #27 | Not started |
| 7 | A place to run it: off-campus test site with sample data now, ODU server later | Devin picks the provider | #28 | The public demo runs in the browser with no server. A test site with the real server is not chosen yet |

Owed checks by a person: VoiceOver and TalkBack on real phones (#20), and a new-student setup test from the README alone (#21).

## What truly blocks (and what does not)

| Gate | Blocks | Does not block | Issue |
|---|---|---|---|
| Clinical sign-off | Any lesson or warning-sign wording reaching a real family | Building every screen on labeled placeholder text | #31 |
| IRB approval plus written OK on where data lives | Turning the study switch on; any real participant data | Building consent, surveys, events and export, switched off | #32 |
| ODU server | Going live on campus | Building, the demo, an off-campus test site | #29 |

Two answers have a deadline even though the code is cheap to change:

- **Sign-in method** (#33): Devin chose an owner sign-in (email and password, or Google or Microsoft) plus the shared family code (ADR 0014); the email is kept only as a keyed hash. The client still has to confirm it, and it must be settled before the IRB application is filed.
- **Database** (#30): if ODU allows only MySQL, the schema and migrations get rewritten. Cheap to ask now, costly later.

## Open answers we build around

We do not wait for an answer that is cheap to change. We build on a default and keep the swap in one place.

| Open answer | Default we build on | Where the swap happens |
|---|---|---|
| Sign-in method | Owner sign-in plus the family code and PIN ([ADR 0014](../adr/0014-accounts-and-family-code.md)); email reset is off until there is a mail service | `AuthProvider` interface ([ADR 0003](../adr/0003-sign-in-seam.md)) and the `sendMessage` seam |
| Study on or off | Off | `STUDY_ENABLED` plus a recorded IRB approval ID |
| Lesson list and order | The client's lesson map (first-round review version) | Lesson files in `content/` |
| Lesson wording | Labeled placeholder text | Lesson files, with approver name and date |
| Photos and video | Placeholders | Image files and a `videoUrl` per lesson (#34) |
| Spanish | English only | Text catalog |
| Hosting shape | Docker Compose | `infra/` |

## Rules that hold

- Made-up sample data only. No real participant data or personal information in this repo, its issues, the board or any AI chat.
- Every lesson and warning sign is a placeholder until the client's clinician signs it by name and date.
- Consent and survey screens ship switched off.
- Least data: no names, birth dates or emails stored with study data.
- Devin approves every merge to `main`.

---

Drafted with AI assistance (Claude) from the team's internal plan; reviewed and owned by the team.
