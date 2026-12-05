import {
  STUDY_BATCH_SIZE,
  studyEventBodySchema,
  studyEventWireSchema,
  studyEventsResultSchema,
  studyStatusSchema,
  type StudyEventBody,
} from "@tummy/shared";
import { apiCall } from "../api";
import { indexedDbOutbox, type StudyOutbox } from "./outbox";
import { currentParticipantId } from "./participant";

/**
 * recordEvent(): the one way a screen records a research event (Block 10, ADR 0012).
 *
 * It records NOTHING, anywhere, unless all three hold:
 * 1. this is not the demo build;
 * 2. a caregiver on this phone has consented (Block 15; until then there is never one);
 * 3. the server says the study is on (GET /api/study/status), which needs a recorded IRB approval.
 * The checks run in that order, so with no consent there is not even a status request.
 *
 * When all three hold, the event is checked against the shared list, given a random ID, the
 * phone's time and the participant, and queued in the outbox. The outbox sends in batches and
 * retries with growing waits while offline, like the log.
 *
 * Screens call it and forget it: it never throws, never waits, and never changes a screen.
 */

export interface RecorderDeps {
  isDemo: boolean;
  participantId(): string | null;
  studyEnabled(): Promise<boolean>;
  send(events: unknown[]): Promise<"ok" | "off" | "bad" | "signed-out" | "retry">;
  outbox: StudyOutbox;
  now(): Date;
  newId(): string;
  /** Waits this long before trying again. */
  schedule(run: () => void, ms: number): void;
}

/** The study status is asked once per visit and kept in memory only. */
let statusThisVisit: Promise<boolean> | null = null;

const productionDeps: RecorderDeps = {
  isDemo: __DEMO__,
  participantId: currentParticipantId,
  studyEnabled() {
    statusThisVisit ??= apiCall("/api/study/status", studyStatusSchema).then((r) =>
      r.ok ? r.data.enabled : false,
    );
    return statusThisVisit;
  },
  async send(events) {
    const result = await apiCall("/api/study/events", studyEventsResultSchema, {
      method: "POST",
      body: { events },
    });
    if (result.ok) return "ok";
    switch (result.error) {
      case "not_found":
        return "off";
      case "bad_request":
        return "bad";
      case "unauthorized":
        return "signed-out";
      default:
        return "retry";
    }
  },
  outbox: indexedDbOutbox(),
  now: () => new Date(),
  newId: () => crypto.randomUUID(),
  schedule(run, ms) {
    setTimeout(run, ms);
  },
};

let deps: RecorderDeps = productionDeps;
let sending = false;
let failures = 0;
/** After a failed send, no new send before this time (ms), so taps do not bypass the wait. */
let nextAttemptAt = 0;

const MAX_WAIT_MS = 5 * 60 * 1000;

/** Records one event, or does nothing (see the rules above). Never throws, never waits. */
export function recordEvent(body: StudyEventBody, at?: Date): void {
  if (deps.isDemo) return;
  const participantId = deps.participantId();
  if (participantId === null) return;
  void (async () => {
    try {
      if (!(await deps.studyEnabled())) return;
      const checked = studyEventBodySchema.safeParse(body);
      if (!checked.success) return;
      const wire = studyEventWireSchema.parse({
        ...checked.data,
        id: deps.newId(),
        participantId,
        phoneTime: (at ?? deps.now()).toISOString(),
      });
      await deps.outbox.add(wire);
      sendSoon();
    } catch {
      // Research data must never break a caregiver's screen. A lost event is a gap, not a crash.
    }
  })();
}

/** Sends what is queued, a batch at a time, until the outbox is empty or a send must wait. */
export async function sendQueued(force = false): Promise<void> {
  if (sending) return;
  if (!force && deps.now().getTime() < nextAttemptAt) return;
  sending = true;
  try {
    for (;;) {
      const batch = await deps.outbox.peek(STUDY_BATCH_SIZE);
      if (batch.length === 0) {
        failures = 0;
        nextAttemptAt = 0;
        return;
      }
      const outcome = await deps.send(batch);
      if (outcome === "ok" || outcome === "bad") {
        // "bad" means the server refused the batch's shape: sending it again would fail again.
        await deps.outbox.remove(batch.map((e) => e.id));
        failures = 0;
        continue;
      }
      if (outcome === "off") {
        // The study was switched off: nothing queued may be sent, so none of it is kept.
        statusThisVisit = Promise.resolve(false);
        await deps.outbox.wipe();
        return;
      }
      if (outcome === "signed-out") return;
      failures += 1;
      const wait = Math.min(MAX_WAIT_MS, 1000 * 2 ** Math.min(failures, 9));
      nextAttemptAt = deps.now().getTime() + wait;
      deps.schedule(sendAfterWait, wait);
      return;
    }
  } catch {
    // The outbox could not be read; try again on the next event or visit.
  } finally {
    sending = false;
  }
}

function sendSoon(): void {
  void sendQueued();
}

/** The wait is over, or the phone is back online: try now, whatever the wait said. */
function sendAfterWait(): void {
  void sendQueued(true);
}

/** Deletes everything queued on this phone. Called with the log's wipe (sign-out, deletion). */
export async function wipeStudyData(): Promise<void> {
  statusThisVisit = null;
  if (deps.isDemo) return;
  try {
    await deps.outbox.wipe();
  } catch {
    // Nothing was there to delete.
  }
}

/** A new visit asks the server again whether the study is on. */
export function forgetStudyStatus(): void {
  statusThisVisit = null;
}

/** Tests only: swap the parts recordEvent uses, and put them back. */
export function setRecorderDepsForTest(next: Partial<RecorderDeps> | null): void {
  deps = next === null ? productionDeps : { ...productionDeps, ...next };
  statusThisVisit = null;
  sending = false;
  failures = 0;
  nextAttemptAt = 0;
}

/**
 * Sends anything left from an earlier visit, now and whenever the phone comes back online.
 * Does nothing, and adds no listener, unless a caregiver here has consented.
 */
export function resumeStudySending(target: Pick<Window, "addEventListener"> = window): void {
  if (deps.isDemo || deps.participantId() === null) return;
  target.addEventListener("online", sendAfterWait);
  sendSoon();
}
