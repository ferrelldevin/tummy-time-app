import {
  babiesResponseReadSchema,
  babyDeletedResponseReadSchema,
  babyReadSchema,
  type BabyRead,
  type BabyColor,
  type BabyIcon,
} from "@tummy/shared";
import { apiCall, type ApiResult } from "../api";
import type { LogSync } from "../log/engine";

/**
 * The calls for babies (ADR 0026). They go straight to the server, not through the log's
 * outbox: adding or changing a baby needs a connection, like "Who is using this phone?", and a
 * screen says so when there is none. After each call that worked, the family's list is read
 * again and handed to the log sync, which keeps it for offline use and pulls any times that
 * changed (deleting a baby deletes its times).
 */

export interface Look {
  icon: BabyIcon;
  color: BabyColor;
}

/** Adds a baby. The phone makes its ID, so sending it twice is harmless. */
export function addBaby(
  look: Look,
  id: string = crypto.randomUUID(),
): Promise<ApiResult<BabyRead>> {
  return apiCall(`/api/babies/${encodeURIComponent(id)}`, babyReadSchema, {
    method: "PUT",
    body: look,
  });
}

/**
 * Changes a baby's icon or color. Sent with If-Match: *, so a baby deleted on another phone is
 * never brought back: that answers precondition_failed.
 */
export function changeBaby(id: string, look: Look): Promise<ApiResult<BabyRead>> {
  return apiCall(`/api/babies/${encodeURIComponent(id)}`, babyReadSchema, {
    method: "PUT",
    body: look,
    ifMatch: "*",
  });
}

/** "Stop showing this baby" (hidden) or "Show again". The family's manager only. */
export function setBabyHidden(id: string, hidden: boolean): Promise<ApiResult<BabyRead>> {
  return apiCall(
    `/api/babies/${encodeURIComponent(id)}/${hidden ? "hide" : "show"}`,
    babyReadSchema,
    { method: "POST" },
  );
}

/** "Delete this baby and their times", for good. The family's manager only. */
export function deleteBaby(id: string): Promise<ApiResult<{ deleted: true }>> {
  return apiCall(`/api/babies/${encodeURIComponent(id)}`, babyDeletedResponseReadSchema, {
    method: "DELETE",
  });
}

/** Reads the list again and gives it to the log sync. Answers the list, or null if it failed. */
export async function reloadBabies(sync: Pick<LogSync, "setBabies">): Promise<BabyRead[] | null> {
  const result = await apiCall("/api/babies", babiesResponseReadSchema);
  if (!result.ok) return null;
  await sync.setBabies(result.data.babies);
  return result.data.babies;
}

/**
 * "Whose are the earlier times?" answered with one baby: each time that still has no baby
 * becomes that baby's, as an ordinary edit, so every phone gets it and it waits in the outbox when
 * offline. The times are read again from the sync's current state, so a time another phone gave
 * a baby meanwhile, or one whose minutes changed, is not overwritten with an old copy. Answers how
 * many were changed.
 */
export async function giveTimesTo(
  sync: Pick<LogSync, "update" | "getState">,
  ids: readonly string[],
  babyId: string,
): Promise<number> {
  let changed = 0;
  for (const id of ids) {
    const now = sync.getState().entries.find((e) => e.id === id);
    if (!now || now.babyId) continue;
    const done = await sync.update(id, {
      startedAt: now.startedAt,
      durationSeconds: now.durationSeconds,
      babyId,
    });
    if (done) changed += 1;
  }
  return changed;
}
