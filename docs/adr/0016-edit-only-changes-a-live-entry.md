# 0016: An edit only changes an entry that is still there

Status: Proposed (Dec 14, 2026). Builds on ADR 0005 (sync) and ADR 0009 (rev order). Found in code review of "Change this time".

## Context
- "Change this time" sends a PUT of the same ID, like a new entry and like Undo. On the server, `PUT /api/logs/:id` creates the entry, replaces it, or brings a deleted one back (that is how Undo works, ADR 0005).
- The phone only knows its own copy. Phone A deletes an entry. Phone B has not pulled yet, and changes the same entry. Phone B sends its outbox before it pulls, so its PUT reaches the server after the delete, and brings the entry back on every phone. The person who deleted it sees it come back.
- Undo must keep bringing a deleted entry back. So the server cannot simply refuse every PUT on a deleted entry.

## Decision
- **The phone marks an edit.** The PUT for an edit carries the standard HTTP header `If-Match: *`, which means "only if this already exists" (RFC 9110, section 13.1.1). A new entry and Undo send no such header, so they work as before.
- **The server honours it.** With `If-Match: *`, `PUT /api/logs/:id` runs one UPDATE filtered by the signed-in account, the ID and "not deleted". It never inserts and never undeletes. It stamps a new rev, like any write, and never changes who logged the entry. If no row matched, it answers **412 Precondition Failed** (`precondition_failed`) and changes nothing.
  - 412 is the status the HTTP standard gives for a condition that is false. It also keeps "your edit lost to a delete" apart from 404, which the phone already reads as "refused, show it as not saved".
  - Another account's ID answers 412 too, exactly like an ID nobody has, so the answer says nothing about it (threat model #8).
  - Any other `If-Match` value also answers 412: this server hands out no entity tags, so nothing else can ever match.
- **The phone stores the mark.** An outbox row for an edit has `ifExists: true`. A row without it (a new entry, Undo, or a row queued by an older build) is sent as a plain PUT. No IndexedDB version change is needed: the outbox already stores whole objects, and a missing mark reads as "plain".
- **An edit of an entry the server has not confirmed stays a plain PUT.** The phone only marks an edit when the entry has a rev from the server. If the entry's first save (or an Undo) is still in the outbox, or on its way, the edit replaces that row and stays plain, so it still creates the entry. An entry whose first save was refused ("not saved") is also sent plain, so changing it saves it.
- **A refused edit removes the entry here.** On a 412 to a marked edit, the phone drops the change and removes the entry from its copy, the same result as pulling the delete. It does not wait for the pull: a pull made while the edit was waiting skips that entry but still moves the "last rev seen" past the delete, so the next pull would never bring it.
- **Two edits from two phones stay last write wins (ADR 0005).** The condition is only "the entry still exists". It does not compare revs, so two phones changing the same live entry still end with whichever change reached the server last. No conflict screen is added.

## Options not taken
- **Compare revs (`If-Match: "<rev>"`).** Would catch two edits at once as well, but then the phone needs a conflict screen and a way to choose. ADR 0005 already accepts losing one of two edits for this kind of data.
- **Refuse every PUT on a deleted entry, and add a separate Undo route.** A bigger change to the API and the phone for the same result.
- **Answer 404.** The phone would mark the entry "not saved" and keep it, a ghost that may never be cleaned up (see the last-rev reason above).

## Consequences
- A delete on one phone now wins over a later edit from another. The person editing sees the entry go at the next send. Nothing tells them why. Accepted: it is the same as seeing a delete from another phone arrive.
- One narrow case stays as before: an edit made while the entry's very first save is on its way is sent plain, so if another phone deletes the entry in that same moment, the edit brings it back. That needs a delete of an entry another phone has only just created.
- The demo's pretend server follows the same rule.

## Reopen if
- Caregivers need to know when their change lost to a delete, or when two changes clashed.
- A route other than the log needs conditional writes; then put the header handling in one shared place.
