import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { STUDY_BATCH_SIZE, studyEventSchemas, type StudyEventWire } from "@tummy/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { lessonEvents } from "./events";
import { indexedDbOutbox, STUDY_DB_NAME, type StudyOutbox } from "./outbox";
import {
  recordEvent,
  resumeStudySending,
  sendQueued,
  setRecorderDepsForTest,
  wipeStudyData,
  type RecorderDeps,
} from "./recorder";

/** Lets the recorder's fire-and-forget work finish. */
const settle = async () => {
  for (let i = 0; i < 10; i += 1) await new Promise((r) => setTimeout(r, 0));
};

const PARTICIPANT = "1c7f4a3b-6d2e-4f80-9bac-1d2e3f4a5b6c";

function memoryOutbox(): StudyOutbox & { events: StudyEventWire[]; wiped: number } {
  const box = {
    events: [] as StudyEventWire[],
    wiped: 0,
    add(e: StudyEventWire) {
      box.events.push(e);
      return Promise.resolve();
    },
    peek(limit: number) {
      return Promise.resolve(box.events.slice(0, limit));
    },
    remove(ids: string[]) {
      box.events = box.events.filter((e) => !ids.includes(e.id));
      return Promise.resolve();
    },
    wipe() {
      box.events = [];
      box.wiped += 1;
      return Promise.resolve();
    },
  };
  return box;
}

const sample = lessonEvents({ id: "why-tummy-time", version: 2 });

/** Every way a screen records an event. */
function recordOneOfEach() {
  recordEvent({ type: "visit_start", appVersion: "0.0.0" });
  recordEvent({ type: "visit_end" });
  sample.start();
  sample.screen(1);
  sample.answer("picture-1", 1);
  sample.offered();
  sample.choice("later");
  sample.how("okay");
  sample.media("play");
  sample.finish();
  recordEvent({ type: "checkin_result", lessonId: "why-tummy-time", result: "closed" });
  recordEvent({ type: "log_session", durationSeconds: 90 });
  recordEvent({ type: "pathway_chosen", pathways: ["core"] });
}

afterEach(() => {
  setRecorderDepsForTest(null);
  vi.restoreAllMocks();
});

describe("while nobody here has consented (always, until Block 15)", () => {
  it("records nothing, stores nothing and sends nothing", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const openSpy = vi.spyOn(indexedDB, "open");
    recordOneOfEach();
    resumeStudySending({ addEventListener: vi.fn() });
    await settle();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(openSpy).not.toHaveBeenCalled();
    expect((await indexedDB.databases()).map((d) => d.name)).not.toContain(STUDY_DB_NAME);
  });
});

describe("with consent", () => {
  const on = (over: Partial<RecorderDeps> = {}) => {
    const outbox = memoryOutbox();
    const send = (over.send ?? vi.fn<RecorderDeps["send"]>().mockResolvedValue("ok")) as ReturnType<
      typeof vi.fn<RecorderDeps["send"]>
    >;
    const scheduled: number[] = [];
    let n = 0;
    setRecorderDepsForTest({
      isDemo: false,
      participantId: () => PARTICIPANT,
      studyEnabled: () => Promise.resolve(true),
      outbox,
      now: () => new Date("2026-12-04T15:00:00.000Z"),
      newId: () => `00000000-0000-4000-8000-${String((n += 1)).padStart(12, "0")}`,
      schedule: (_run, ms) => {
        scheduled.push(ms);
      },
      ...over,
      send,
    });
    return { outbox, send, scheduled };
  };

  it("records nothing while the server says the study is off", async () => {
    const { outbox, send } = on({ studyEnabled: () => Promise.resolve(false) });
    recordOneOfEach();
    await settle();
    expect(outbox.events).toEqual([]);
    expect(send).not.toHaveBeenCalled();
  });

  it("records nothing in the demo build", async () => {
    const { outbox } = on({ isDemo: true });
    recordOneOfEach();
    await settle();
    expect(outbox.events).toEqual([]);
  });

  it("queues each event with an ID, the participant and the phone's time, then sends it", async () => {
    const { outbox, send } = on({ send: vi.fn<RecorderDeps["send"]>().mockResolvedValue("retry") });
    recordOneOfEach();
    await settle();
    expect(outbox.events.map((e) => e.type).sort()).toEqual(Object.keys(studyEventSchemas).sort());
    for (const e of outbox.events) {
      expect(e.participantId).toBe(PARTICIPANT);
      expect(e.phoneTime).toBe("2026-12-04T15:00:00.000Z");
      expect(e.id).toMatch(/^00000000-0000-4000-8000-\d{12}$/);
    }
    expect(outbox.events.find((e) => e.type === "check_answer")).toMatchObject({
      itemId: "picture-1",
      choice: "choice-2",
      contentVersion: 2,
    });
    expect(send).toHaveBeenCalled();
  });

  it("drops an event that is not on the list instead of sending it", async () => {
    const { outbox } = on();
    recordEvent({ type: "log_session", durationSeconds: 0 });
    // @ts-expect-error: a name the list does not have
    recordEvent({ type: "baby_name", name: "Emma" });
    await settle();
    expect(outbox.events).toEqual([]);
  });

  it("sends in batches and empties the outbox when the server answers", async () => {
    const { outbox, send } = on();
    for (let i = 0; i < STUDY_BATCH_SIZE * 2 + 3; i += 1) {
      recordEvent({ type: "log_session", durationSeconds: 60 + i });
    }
    await settle();
    await sendQueued();
    expect(outbox.events).toEqual([]);
    for (const call of send.mock.calls)
      expect(call[0].length).toBeLessThanOrEqual(STUDY_BATCH_SIZE);
  });

  it("keeps events while offline, waits longer after each failure, and new taps do not skip the wait", async () => {
    const { outbox, scheduled, send } = on({
      send: vi.fn<RecorderDeps["send"]>().mockResolvedValue("retry"),
    });
    recordEvent({ type: "log_session", durationSeconds: 60 });
    await settle();
    expect(send).toHaveBeenCalledTimes(1);
    // More taps while waiting: queued, not sent.
    recordEvent({ type: "log_session", durationSeconds: 61 });
    recordEvent({ type: "log_session", durationSeconds: 62 });
    await settle();
    expect(send).toHaveBeenCalledTimes(1);
    expect(outbox.events).toHaveLength(3);
    await sendQueued(true);
    await sendQueued(true);
    expect(scheduled).toHaveLength(3);
    expect(scheduled[1]).toBeGreaterThan(scheduled[0] ?? 0);
    expect(scheduled[2]).toBeGreaterThan(scheduled[1] ?? 0);
  });

  it("sends what waited offline once the phone is back online, each event once", async () => {
    let online = false;
    const delivered: string[] = [];
    const send = vi.fn<RecorderDeps["send"]>((events) => {
      if (!online) return Promise.resolve("retry");
      for (const e of events as StudyEventWire[]) delivered.push(e.id);
      return Promise.resolve("ok");
    });
    const { outbox } = on({ send });
    recordEvent({ type: "log_session", durationSeconds: 60 });
    recordEvent({ type: "log_session", durationSeconds: 70 });
    await settle();
    expect(outbox.events).toHaveLength(2);
    const listeners: Record<string, () => void> = {};
    resumeStudySending({
      addEventListener: (name: string, fn: () => void) => {
        listeners[name] = fn;
      },
    } as unknown as Window);
    online = true;
    listeners.online?.();
    await settle();
    expect(outbox.events).toEqual([]);
    expect(new Set(delivered).size).toBe(2);
    expect(delivered).toHaveLength(2);
  });

  it("throws everything away if the server says the study is now off", async () => {
    const { outbox } = on({ send: vi.fn<RecorderDeps["send"]>().mockResolvedValue("off") });
    recordEvent({ type: "log_session", durationSeconds: 60 });
    await settle();
    expect(outbox.events).toEqual([]);
    expect(outbox.wiped).toBeGreaterThan(0);
  });

  it("drops a batch the server refuses as malformed, so it cannot block the rest", async () => {
    const { outbox } = on({ send: vi.fn<RecorderDeps["send"]>().mockResolvedValue("bad") });
    recordEvent({ type: "log_session", durationSeconds: 60 });
    await settle();
    expect(outbox.events).toEqual([]);
  });

  it("never throws into a screen, even when the outbox fails", async () => {
    on({ outbox: { ...memoryOutbox(), add: () => Promise.reject(new Error("full")) } });
    expect(() => {
      recordEvent({ type: "log_session", durationSeconds: 60 });
    }).not.toThrow();
    await settle();
  });
});

describe("the IndexedDB outbox", () => {
  it("is not created until an event is added, and is deleted by a wipe", async () => {
    const box = indexedDbOutbox();
    expect(await box.peek(10)).toEqual([]);
    await box.remove(["x"]);
    expect((await indexedDB.databases()).map((d) => d.name)).not.toContain(STUDY_DB_NAME);
    const e = {
      type: "log_session",
      durationSeconds: 60,
      id: "0b6e3f2a-5c1d-4e7f-8a9b-0c1d2e3f4a5b",
      participantId: PARTICIPANT,
      phoneTime: "2026-12-04T15:00:00.000Z",
    } as const;
    await box.add(e);
    await box.add({ ...e, id: "0b6e3f2a-5c1d-4e7f-8a9b-0c1d2e3f4a5c" });
    await box.add(e);
    expect((await box.peek(10)).map((x) => x.id)).toEqual([
      "0b6e3f2a-5c1d-4e7f-8a9b-0c1d2e3f4a5c",
      e.id,
    ]);
    await box.remove([e.id]);
    expect(await box.peek(10)).toHaveLength(1);
    await box.wipe();
    expect((await indexedDB.databases()).map((d) => d.name)).not.toContain(STUDY_DB_NAME);
  });

  it("wipeStudyData works when there is nothing to wipe", async () => {
    await expect(wipeStudyData()).resolves.toBeUndefined();
  });
});

describe("the event list and the code agree", () => {
  const srcDir = resolve(import.meta.dirname, "..");
  const sources: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) {
        sources.push(readFileSync(path, "utf8"));
      }
    }
  };
  walk(srcDir);
  const all = sources.join("\n");

  it.each(Object.keys(studyEventSchemas))("%s is recorded somewhere in the app", (name) => {
    expect(all).toContain(`type: "${name}"`);
  });
});
