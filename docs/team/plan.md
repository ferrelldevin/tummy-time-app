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

The goal now is the whole application, built the way the client wants, with a backend that can move to an ODU server smoothly. Research, the IRB and sign-offs come later and do not stop the build (Devin's direction). Made-up sample data only, as always.

| Step | What gets built | Owner | Issue | State |
|---|---|---|---|---|
| 1 | Land the stacked pull requests into `main` | Devin approves | none | Done |
| 2 | Look and feel pass: storybook style, home screen, setup questions moved off Lesson 1, photo slots, logo options | Mohamed leads, Devin reviews | #22 | Mostly done (studio design, Home order, five-tab bar, Draft badge are in `main`). Left: logo, a side-by-side check against the design picks, and a check that every get-started question has left Lesson 1 |
| 3 | Timer doubles as a plain session log | Claude builds, Devin reviews | #23 | Done |
| 4 | Demo lesson path following the client's lesson map | Claude builds, Devin on content | #24 | Done |
| 5 | Reliability fixes: the live check racing preview uploads, and the sign-in race (#110) | Claude builds, Devin reviews | #110 | Next |
| 6 | The timer opens once the first lesson is finished (the client's ask, Devin's pick) | Claude builds, Devin reviews | to open | Next |
| 7 | ODU-ready backend: a running test site with the real server, built so the move to campus is a copy, not a rewrite (see below) | Claude builds, Devin picks the provider | #28, #29 | Next |
| 8 | Finish Block 11 (sign-up and pathways) and Block 13 (activities and crying coach) against their cards | Split, Devin and Mohamed | #25, #26 | Partly built: owner sign-in and family code (ADR 0014), caregivers (ADR 0015), crying coach screen |
| 9 | The rest of the client's lesson map as placeholder lessons, plus photo and video slots | Claude builds, Devin on content | #34 | As the client's material arrives |
| 10 | Block 15 study module, built switched off | Claude builds, second-model review | #27 | Later, once the research side is settled |

Owed checks by a person: VoiceOver and TalkBack on real phones (#20), and a new-student setup test from the README alone (#21).

## Moving the backend to ODU later

Default, until ODU says otherwise: the lab's server works the way the lab's past projects did, a Linux machine where we run our own containers and our own PostgreSQL. A better way wins if we find or are offered one.

- The same Docker Compose files run on a laptop, the test site and the campus server ([ADR 0007](../adr/0007-hosting.md)). Every server setting comes from environment variables; nothing is tied to one host.
- If containers are not allowed: a plain Node service with the same environment variables (ADR 0007's fallback), written once the answer is known.
- If ODU allows only MySQL: the schema and migrations are rewritten ([ADR 0008](../adr/0008-postgresql-and-database-users.md)). Known cost, not paid in advance.
- The move itself: back up the test site's sample database, run `infra/deploy.sh` on the campus server, restore, check, then delete the test site.

## Later, and not blocking the build

| Item | Blocks | Does not block | Issue |
|---|---|---|---|
| Clinical sign-off | Lesson or warning-sign wording reaching a real family | Building every screen on labeled placeholder text | #31 |
| IRB approval plus a written OK on where data lives | Turning the study switch on; any real participant data | Building the whole app with sample data | #32 |
| ODU server approval | Going live on campus | Building, the demo, the test site | #29 |

Sign-in (#33): Devin chose an owner sign-in plus the shared family code (ADR 0014); the client still confirms it.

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
