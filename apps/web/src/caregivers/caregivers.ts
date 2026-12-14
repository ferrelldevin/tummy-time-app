import { useEffect, useState } from "react";
import {
  caregiverResponseSchema,
  caregiversResponseSchema,
  type Caregiver,
  type CaregiverListItem,
  type CaregiverRelationship,
} from "@tummy/shared";
import { apiCall, type ApiResult } from "../api";
import { fill } from "../log/format";
import { en } from "../strings/en";

/**
 * Who is using the family's phones (ADR 0015): the calls to the API and the words for them.
 * Names live on the server and in memory here. Nothing about a caregiver is written to
 * localStorage or IndexedDB; a log entry holds only the caregiver's ID.
 */

const t = en.caregivers;

export function relationshipText(relationship: CaregiverRelationship): string {
  return t.relationships[relationship];
}

/** "Nana (Grandparent)". */
export function nameWithRelationship(caregiver: Pick<Caregiver, "name" | "relationship">): string {
  return fill(t.nameWithRelationship, {
    name: caregiver.name,
    relationship: relationshipText(caregiver.relationship),
  });
}

export function listCaregivers(): Promise<ApiResult<{ caregivers: CaregiverListItem[] }>> {
  return apiCall("/api/caregivers", caregiversResponseSchema);
}

export function addMe(name: string, relationship: CaregiverRelationship) {
  return apiCall("/api/caregivers", caregiverResponseSchema, {
    method: "POST",
    body: { name, relationship },
  });
}

export function chooseMe(id: string) {
  return apiCall(`/api/caregivers/${encodeURIComponent(id)}/choose`, caregiverResponseSchema, {
    method: "POST",
  });
}

export function markBasicsDone() {
  return apiCall("/api/caregivers/me/basics-done", caregiverResponseSchema, { method: "POST" });
}

export type CaregiverList =
  | { state: "loading" }
  | { state: "failed"; offline: boolean }
  | { state: "ready"; caregivers: CaregiverListItem[]; byId: Map<string, CaregiverListItem> };

/** The family's caregivers, asked once when the screen opens. */
export function useCaregivers(): CaregiverList {
  const [list, setList] = useState<CaregiverList>({ state: "loading" });
  useEffect(() => {
    let live = true;
    void listCaregivers().then((result) => {
      if (!live) return;
      setList(
        result.ok
          ? {
              state: "ready",
              caregivers: result.data.caregivers,
              byId: new Map(result.data.caregivers.map((c) => [c.id, c])),
            }
          : { state: "failed", offline: result.error === "network" },
      );
    });
    return () => {
      live = false;
    };
  }, []);
  return list;
}

/** The name to show for an entry's caregiver ID: theirs, or "Someone" when not known. */
export function loggedByName(list: CaregiverList, caregiverId: string | null | undefined): string {
  if (caregiverId == null || list.state !== "ready") return t.someone;
  return list.byId.get(caregiverId)?.name ?? t.someone;
}

/**
 * Tips that fit one caregiver (ADR 0015). A hook for later: it gives nothing yet. When tips are
 * written, they come from the content team and a clinician, and depend only on this caregiver's
 * own role and logs. They never compare one caregiver with another.
 */
export const tipsFor: (caregiver: Caregiver | null) => readonly string[] = () => [];
