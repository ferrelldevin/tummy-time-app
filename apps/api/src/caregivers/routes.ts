import type { FastifyInstance } from "fastify";
import {
  addCaregiverBodySchema,
  caregiverParamsSchema,
  caregiverResponseSchema,
  caregiversResponseSchema,
  type Caregiver,
} from "@tummy/shared";
import type { Clock } from "../auth/clock.js";
import { defineAccountRoute, type GuardDeps } from "../auth/guard.js";
import type { AccountScope, CaregiverRow } from "../db/account-scope.js";
import type { ActiveSession } from "../auth/sessions.js";
import { ApiError } from "../http/api-rules.js";

/**
 * Who is using the family's phones (ADR 0015).
 *
 * - GET /api/caregivers lists the family's caregivers: first name or nickname, who they are to
 *   the baby, whether they are the owner, and whether they finished the basics. Every signed-in
 *   member of the family may read it, so a helper can find their own name.
 * - POST /api/caregivers adds the person using this phone ("I'm new here") and ties this
 *   session to them. An owner gets one row only.
 * - POST /api/caregivers/:id/choose ties a family-code phone to a caregiver who used the code
 *   before ("That's me"). Never the owner's row, and never from an owner's session.
 * - POST /api/caregivers/me/basics-done marks that the person using this phone finished the
 *   short start.
 *
 * The server alone decides which caregiver a session belongs to. The phone never sends a
 * caregiver ID with a log entry: the logs route tags a new entry from the session (ADR 0015).
 * Nothing here compares caregivers or reads their tummy times. Research use waits on the IRB.
 */

export type CaregiverRouteDeps = GuardDeps & { clock: Clock };

export function toWireCaregiver(row: CaregiverRow): Caregiver {
  return {
    id: row.id,
    name: row.displayName,
    relationship: row.relationship,
    isOwner: row.loginId !== null,
    basicsDone: row.basicsDoneAt !== null,
  };
}

/** The caregiver using this session, or null if they have not picked or added themselves. */
export async function currentCaregiver(
  account: AccountScope,
  session: ActiveSession,
): Promise<CaregiverRow | null> {
  return (await account.caregivers.current(session)) ?? null;
}

export function registerCaregiverRoutes(app: FastifyInstance, deps: CaregiverRouteDeps): void {
  const guard = { db: deps.db, sessions: deps.sessions };

  defineAccountRoute(app, guard, {
    method: "GET",
    url: "/api/caregivers",
    response: caregiversResponseSchema,
    handler: async ({ account }) => ({
      caregivers: (await account.caregivers.list()).map(toWireCaregiver),
    }),
  });

  defineAccountRoute(app, guard, {
    method: "POST",
    url: "/api/caregivers",
    body: addCaregiverBodySchema,
    response: caregiverResponseSchema,
    handler: async ({ body, account, session }) => {
      const result = await account.caregivers.add(session, {
        displayName: body.name,
        relationship: body.relationship,
      });
      switch (result.outcome) {
        case "added":
          return toWireCaregiver(result.caregiver);
        case "too_many":
          throw new ApiError(400, "too_many_caregivers");
        case "already_chosen":
          throw new ApiError(400, "bad_request");
      }
    },
  });

  defineAccountRoute(app, guard, {
    method: "POST",
    url: "/api/caregivers/:id/choose",
    params: caregiverParamsSchema,
    response: caregiverResponseSchema,
    handler: async ({ params, account, session }) => {
      if (session.loginId !== null) {
        // The owner is always themselves.
        throw new ApiError(403, "forbidden");
      }
      const row = await account.caregivers.choose(session, params.id);
      if (!row) {
        // Not one of this family's helpers: the same answer for another family's ID.
        throw new ApiError(404, "not_found");
      }
      return toWireCaregiver(row);
    },
  });

  defineAccountRoute(app, guard, {
    method: "POST",
    url: "/api/caregivers/me/basics-done",
    response: caregiverResponseSchema,
    handler: async ({ account, session }) => {
      const me = await currentCaregiver(account, session);
      if (!me) {
        // Say who you are first.
        throw new ApiError(400, "bad_request");
      }
      const row = await account.caregivers.markBasicsDone(me.id, deps.clock.now());
      if (!row) throw new ApiError(404, "not_found");
      return toWireCaregiver(row);
    },
  });
}
