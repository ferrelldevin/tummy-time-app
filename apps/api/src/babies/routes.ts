import type { FastifyInstance } from "fastify";
import {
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
 * - PUT /api/babies/:id: add a baby (the phone makes the ID) or change its icon or color. Anyone
 *   in the family. 409 icon_taken when another showing baby has that icon; 400 too_many_babies
 *   past the limits.
 * - POST /api/babies/:id/hide and /show: "Stop showing this baby" and "Show again". The times
 *   stay. The family's manager only: the owner, or anyone in a family with no owner.
 * - DELETE /api/babies/:id: the baby and its tummy times, for good. Manager only. Each time is
 *   marked deleted with a new rev first, so every phone hears of it.
 *
 * Another family's baby ID answers exactly like an ID nobody has (404), and is never read or
 * changed (threat model #8). Every route is a defineAccountRoute(): rows only through `account`.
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
    handler: async ({ params, body, account }) =>
      answer(await account.babies.put(params.id, { icon: body.icon, color: body.color })),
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
