# 0015: Who is using the family code, and who logged each tummy time

Status: Proposed (Dec 14, 2026). Devin OK'd storing a first name or nickname on the server on 14 Dec 2026; accepted when this pull request merges. Builds on ADR 0014.

## Context
- ADR 0014 lets an owner share the family code and PIN with helpers: a grandparent, a sitter, the other parent. Every code session looks the same to the server, so the family log cannot say who did which tummy time.
- On 14 Dec 2026 Devin asked for more around sharing: when someone uses the code for the first time, tell them it is a shared family account with limited rights and ask who they are to the baby; give that person a short start (the safety basics, how to log); tag each tummy time with who did it; let the owner see who logged what and open any entry; and later, use that to give each caregiver better tips.
- The data map said "Names of caregivers on the server: not stored" and "Names or sign-ins for helpers: not stored". This record changes both, so the data map changes in the same pull request.
- The client asked that no personal information be collected. A first name is personal information, so this keeps it to the least that does the job.
- Comparing caregivers ("what works for Nana and not for the sitter") would be research on people. No study data before the IRB rules.

## Decision

### One caregiver row per person using the family
- A new table, `caregivers`: an ID, the family, a **first name or nickname** (1 to 40 characters, as typed), **who they are to the baby** (one fixed choice), when they finished the basics, and when the row was made. Nothing else: no last name, no contact details, no age.
- A family can have at most **20 helper caregivers**. The owner's own row does not count toward that limit. Adding a 21st helper is refused.
- Who they are to the baby uses the same six choices as the study's consent screen (`relationshipChoices`: mother, father, other parent, grandparent, other family, other caregiver), so the two can never drift apart. On screen: Mom, Dad, Other parent, Grandparent, Other family, Sitter or other caregiver.
- The owner has a row too, tied to their sign-in (`caregivers.login_id`), so the owner is asked once, not on every phone.
- A family-code session points at its caregiver (`sessions.caregiver_id`). Each phone is asked once; a new code or PIN signs helpers out, and they pick themselves again.
- **When a phone adds an owner** (ADR 0014, a family that had none), the caregiver that phone had picked becomes the owner's row. Every other phone that had picked that same person is asked "Who is using this phone?" again, because a code session can never be the owner's row.

### First use of the code
- A signed-in session with no caregiver yet gets one screen before the log: "Who is using this phone?"
- A helper (code session in a family with an owner) first reads: this is a shared family account; you can log tummy time and read the lessons; only the family's owner can change the code, the PIN or the account.
- They can pick themselves from the family's caregivers (someone who used the code on another phone before), or add themselves with a first name or nickname and who they are to the baby. A code session can never pick the owner's row.

### A short start for a new caregiver
- Two screens after "Who is using this phone?": **The basics** (the safety basics from the style guide, word for word, with the draft label, and links to the Safe setup lesson, the crying lesson and When to call) and **How to log** (start the timer, stop, it saves with your name; forgot the timer? add a time).
- "Skip for now" is there: nobody should be blocked from starting tummy time. The log shows a "Finish the basics" link until they do, and the owner's view shows who has.

### Each tummy time says who logged it
- `tummy_logs.caregiver_id`. **The server sets it from the session when the entry is first saved, never from what the phone sends**, and an edit or an undo never changes it. Entries saved before this change, or by a session that had not picked yet, have none and show no name.
- The log shows the name on each entry. Every family member sees names on the shared log.

### The owner's view: "Who is logging"
- For the owner, and for everyone in a family with no owner (they all hold the code equally). Not for helpers.
- Who has finished the basics follows the same rule: the owner (or anyone, in a family with no owner) sees it for everyone; a helper phone sees only its own caregiver's "basics done" fact.
- One line per caregiver: name, who they are to the baby, whether they finished the basics, how many tummy times this week, and the last one. Below, the family's tummy times with who logged each, filterable by caregiver; any entry opens on its own screen (who, when, how long).
- This reads the family's own log on the phone. No new server data.

### Tips for each caregiver: a hook only
- `tipsFor(caregiver)` in the web app answers nothing for now, and the owner's view has an empty place for it. Better tips need a rule written with the client's clinicians.
- **No comparing caregivers.** The view shows each person's own times; it never ranks people, scores them, or says one person's tummy time "works better".

### Research waits for the IRB
- Using caregiver tags for research (who succeeds with tummy time, who does not, linking a caregiver to a study participant, exporting logs by caregiver) is **off until the IRB rules**. The study tables do not change; `caregivers` is never joined to `study_participants`. Block 15 decides, with the IRB, whether consent links the two.

## Alternatives considered
- **Names on the phone only.** Rejected: the owner's phone could never show who logged an entry made on the sitter's phone.
- **A sign-in for each helper.** Rejected: Devin wanted the code so a helper never manages a sign-in.
- **Role only, no name.** Rejected: two grandparents or two sitters would look the same.
- **Free text for "who are you".** Rejected: people type things we should not store. Fixed choices only.
- **Make the basics required.** Rejected: a caregiver with a crying baby needs the timer now. The owner sees who has not finished.

## Consequences
- Good: the owner knows who is doing tummy time and who still needs the basics; every new person gets the same start; tags exist for better tips later.
- Cost: a first name now sits on the server. Mitigations: the screen asks for a first name or nickname; 40 characters at most; deleted with the family; never in logs or study tables; the data map and threat model (7i, 7j) list it.
- A helper could pick someone else's name. Accepted: everyone with the code is trusted with the family log already; a code session cannot pick the owner.
- Not built yet: removing or renaming one caregiver. Until it is, a caregiver's name stays on the server until the whole family is deleted (the data map says so). When it is built, entries keep their tag on a rename, and removing a caregiver sets their entries' tag to empty.

## Reopen if
- Someone asks for one caregiver's name to be removed, or a name needs correcting: build "remove or rename one caregiver" (owner only).
- A family needs more than 20 helpers.
- The IRB rules on using caregiver tags for research (Block 15).
