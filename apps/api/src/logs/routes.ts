import type { FastifyInstance } from "fastify";
import {
  LOG_EDIT_IF_MATCH,
  LOG_PAGE_SIZE,
  isAllowedStartTime,
  logEntrySchema,
  logParamsSchema,
  logsPageSchema,
  logsQuerySchema,
  putLogBodySchema,
  type LogEntry,
} from "@tummy/shared";
import type { Clock } from "../auth/clock.js";
import { defineAccountRoute, type GuardDeps } from "../auth/guard.js";
import type { LogWriteResult, TummyLog } from "../db/account-scope.js";
import { currentCaregiver } from "../caregivers/routes.js";
import { ApiError } from "../http/api-rules.js";

/**
 * The tummy time log and its sync (Block 6, ADR 0005, ADR 0009).
 *
 * - PUT /api/logs/:id creates an entry, replaces it, or brings a deleted one back ("undo").
 *   The phone makes the ID. Answers the stored entry.
 * - PUT /api/logs/:id with `If-Match: *` is an edit (ADR 0016): it changes the entry only if this
 *   account has it and it is not deleted, and otherwise answers 412 and changes nothing. It never
 *   creates an entry and never brings a deleted one back, so an edit cannot undo a delete made on
 *   another phone. Any other If-Match value also answers 412: the server hands out no entity
 *   tags, so no other value can ever match (RFC 9110, section 13.1.1).
 * - DELETE /api/logs/:id marks the entry deleted. Answers the stored entry. Deleting an entry
 *   that is already deleted answers the same entry again and changes nothing.
 * - GET /api/logs?since=<rev> answers every entry changed after that rev, deleted ones included,
 *   in rev order, at most LOG_PAGE_SIZE at a time.
 *
 * An ID that does not exist for this account answers 404 on DELETE, and is never in a GET.
 * An ID that belongs to ANOTHER account answers exactly the same way on DELETE and GET, 404 on
 * PUT, and 412 on an edit, the same as an ID nobody has; that entry is never read or changed
 * (threat model #8).
 *
 * Each entry can say which baby it was for (ADR 0026). A baby ID that is not one of this
 * family's babies (deleted, or another family's) is stored as no baby: the time is kept, and the
 * answer is the same either way, so it says nothing about another family.
 *
 * A new entry is tagged with the caregiver using this phone, if they have said who they are
 * (ADR 0015). The phone cannot set or change that tag.
 *
 * Every route is a defineAccountRoute(): no session, no access (401), and the handler reaches
 * rows only through `account`, which always filters by the signed-in account.
 */

export interface LogRouteDeps extends GuardDeps {
  clock: Clock;
}

function toWire(row: TummyLog): LogEntry {
  return {
    id: row.id,
    startedAt: row.startedAt.toISOString(),
    durationSeconds: row.durationSeconds,
    rev: row.rev,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    caregiverId: row.caregiverId,
    babyId: row.babyId,
  };
}

function answer(result: LogWriteResult): LogEntry {
  switch (result.outcome) {
    case "written":
    case "unchanged":
      return toWire(result.entry);
    case "not_found":
      throw new ApiError(404, "not_found");
    case "not_live":
      throw new ApiError(412, "precondition_failed");
    case "no_account":
      // The account was deleted while this request was on its way. Its sessions are gone too.
      throw new ApiError(401, "unauthorized");
  }
}

export function registerLogRoutes(app: FastifyInstance, deps: LogRouteDeps): void {
  const guard = { db: deps.db, sessions: deps.sessions };

  defineAccountRoute(app, guard, {
    method: "PUT",
    url: "/api/logs/:id",
    params: logParamsSchema,
    body: putLogBodySchema,
    response: logEntrySchema,
    handler: async ({ params, body, account, session, request }) => {
      const now = deps.clock.now();
      const startedAt = new Date(body.startedAt);
      // Not more than a few minutes ahead (phone clocks drift) and not before a year ago.
      if (!isAllowedStartTime(startedAt, now)) {
        throw new ApiError(400, "bad_request");
      }
      const ifMatch = request.headers["if-match"];
      if (ifMatch !== undefined) {
        // An edit (ADR 0016). Only "*" can match: this server hands out no entity tags.
        if (ifMatch.trim() !== LOG_EDIT_IF_MATCH) {
          throw new ApiError(412, "precondition_failed");
        }
        return answer(
          await account.logs.edit(
            {
              id: params.id,
              startedAt,
              durationSeconds: body.durationSeconds,
              babyId: body.babyId,
            },
            now,
          ),
        );
      }
      return answer(
        await account.logs.put(
          {
            id: params.id,
            startedAt,
            durationSeconds: body.durationSeconds,
            // Which baby (ADR 0026): missing leaves it, null clears it, another family's is none.
            babyId: body.babyId,
            // Who logged it comes from the session, never from the phone, and is kept only when
            // the entry is new: an edit or undo by someone else leaves it as it was (ADR 0015).
            caregiverId: (await currentCaregiver(account, session))?.id ?? null,
          },
          now,
        ),
      );
    },
  });

  defineAccountRoute(app, guard, {
    method: "DELETE",
    url: "/api/logs/:id",
    params: logParamsSchema,
    response: logEntrySchema,
    handler: async ({ params, account }) =>
      answer(await account.logs.markDeleted(params.id, deps.clock.now())),
  });

  defineAccountRoute(app, guard, {
    method: "GET",
    url: "/api/logs",
    querystring: logsQuerySchema,
    response: logsPageSchema,
    handler: async ({ query, account }) => {
      const changes = await account.logs.changesSince(query.since ?? 0, LOG_PAGE_SIZE);
      return {
        entries: changes.entries.map(toWire),
        latestRev: changes.latestRev,
        more: changes.more,
      };
    },
  });
}
