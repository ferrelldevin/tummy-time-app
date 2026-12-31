import type { FastifyInstance } from "fastify";
import {
  LOG_EDIT_IF_MATCH,
  babiesResponseSchema,
  babyDeletedResponseSchema,
  babyParamsSchema,
  babySchema,
  putBabyBodySchema,
  type Baby,
} from "@tummy/shared";
import type { Clock } from "../auth/clock.js";
import { defineAccountRoute, type GuardDeps } from "../auth/guard.js";
import type { BabyRow, BabyWriteResult } from "../db/account-scope.js";
import { ApiError } from "../http/api-rules.js";

/**
 * Baby profiles (ADR 0026): an icon and a color per baby, no name.
 *
 * - GET /api/babies: every baby in the family, hidden ones too, in the order they were added.
 * - PUT /api/babies/:id: add a baby (the phone makes the ID), or change it. Anyone in the
 *   family. 409 icon_taken when another showing baby has that icon; 400 too_many_babies past
 *   the limits. With `If-Match: *` it only changes a baby the family has, and answers 412
 *   otherwise, so a change sent late can never bring back a deleted baby (as ADR 0016 for times).
 * - POST /api/babies/:id/hide and /show: "Stop showing this baby" and "Show again". The times
 *   stay. The family's manager only: the owner, or anyone in a family with no owner.
 * - DELETE /api/babies/:id: the baby and its tummy times, for good. Manager only. Each time is
 *   marked deleted with a new rev first, so every phone hears of it.
 *
 * Another family's baby ID is never read or changed (threat model #8). Hide, show, delete and a
 * change with If-Match answer it exactly like an ID nobody has. A plain PUT answers 404 where a
 * fresh ID would add a baby, as the log PUT does; IDs are random, and nothing else is shown.
 * Every route is a defineAccountRoute(): rows only through `account`.
 */

export interface BabyRouteDeps extends GuardDeps {
  clock: Clock;
}

export function toWireBaby(row: BabyRow): Baby {
  return {
    id: row.id,
    icon: row.icon,
    color: row.color,
    hidden: row.hiddenAt !== null,
    createdAt: row.createdAt.toISOString(),
  };
}

function answer(result: BabyWriteResult): Baby {
  switch (result.outcome) {
    case "written":
      return toWireBaby(result.baby);
    case "not_found":
      throw new ApiError(404, "not_found");
    case "too_many":
      throw new ApiError(400, "too_many_babies");
    case "icon_taken":
      throw new ApiError(409, "icon_taken");
    case "no_account":
      throw new ApiError(401, "unauthorized");
  }
}

export function registerBabyRoutes(app: FastifyInstance, deps: BabyRouteDeps): void {
  const guard = { db: deps.db, sessions: deps.sessions };

  /** Hiding and deleting are the family's manager's: the owner, or anyone with no owner. */
  async function managerOnly(session: Parameters<typeof deps.sessions.role>[0]): Promise<void> {
    if ((await deps.sessions.role(session)) === "helper") {
      throw new ApiError(403, "forbidden");
    }
  }

  defineAccountRoute(app, guard, {
    method: "GET",
    url: "/api/babies",
    response: babiesResponseSchema,
    handler: async ({ account }) => ({
      babies: (await account.babies.list()).map(toWireBaby),
    }),
  });

  defineAccountRoute(app, guard, {
    method: "PUT",
    url: "/api/babies/:id",
    params: babyParamsSchema,
    body: putBabyBodySchema,
    response: babySchema,
    handler: async ({ params, body, account, request }) => {
      const values = { icon: body.icon, color: body.color };
      const ifMatch = request.headers["if-match"];
      if (ifMatch === undefined) return answer(await account.babies.put(params.id, values));
      // A change only. Only "*" can match: this server hands out no entity tags.
      if (ifMatch.trim() !== LOG_EDIT_IF_MATCH) throw new ApiError(412, "precondition_failed");
      const result = await account.babies.edit(params.id, values);
      if (result.outcome === "not_found") throw new ApiError(412, "precondition_failed");
      return answer(result);
    },
  });

  for (const [action, hidden] of [
    ["hide", true],
    ["show", false],
  ] as const) {
    defineAccountRoute(app, guard, {
      method: "POST",
      url: `/api/babies/:id/${action}`,
      params: babyParamsSchema,
      response: babySchema,
      handler: async ({ params, account, session }) => {
        await managerOnly(session);
        return answer(await account.babies.setHidden(params.id, hidden, deps.clock.now()));
      },
    });
  }

  defineAccountRoute(app, guard, {
    method: "DELETE",
    url: "/api/babies/:id",
    params: babyParamsSchema,
    response: babyDeletedResponseSchema,
    handler: async ({ params, account, session }) => {
      await managerOnly(session);
      const result = await account.babies.remove(params.id, deps.clock.now());
      if (result === "not_found") throw new ApiError(404, "not_found");
      if (result === "no_account") throw new ApiError(401, "unauthorized");
      return { deleted: true as const };
    },
  });
}
