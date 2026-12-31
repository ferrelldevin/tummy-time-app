import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { appSettings, makeAccount, rawPool, removeAccounts } from "./helpers.js";

/**
 * Baby profiles in the database (ADR 0026). These hold even if a route's own checks were skipped.
 * Made-up rows only.
 */
describe("babies table", () => {
  const pool = rawPool(appSettings());
  const made: string[] = [];
  afterAll(async () => {
    await removeAccounts(pool, made);
    await pool.end();
  });

  async function state(statement: string, params: unknown[]): Promise<string> {
    try {
      await pool.query(statement, params);
      return "ok";
    } catch (error) {
      return (error as { code?: string }).code ?? "unknown";
    }
  }
  const CHECK = "23514";
  const FOREIGN_KEY = "23503";
  const UNIQUE = "23505";

  const addBaby = "INSERT INTO babies (id, account_id, icon, color) VALUES ($1, $2, $3, $4)";
  const addTime =
    "INSERT INTO tummy_logs (id, account_id, started_at, duration_seconds, baby_id) VALUES ($1, $2, now(), 60, $3)";

  async function family(): Promise<string> {
    const account = await makeAccount(pool);
    made.push(account);
    return account;
  }

  it("takes only the listed icon and color words, so a name cannot be stored there", async () => {
    const account = await family();
    expect(await state(addBaby, [randomUUID(), account, "olivia", "sage"])).toBe(CHECK);
    expect(await state(addBaby, [randomUUID(), account, "fox", "rose"])).toBe(CHECK);
    expect(await state(addBaby, [randomUUID(), account, "Fox", "sage"])).toBe(CHECK);
    expect(await state(addBaby, [randomUUID(), account, "fox", "sage"])).toBe("ok");
  });

  it("uses an icon once among a family's showing babies; hiding a baby frees its icon", async () => {
    const account = await family();
    const other = await family();
    const first = randomUUID();
    expect(await state(addBaby, [first, account, "whale", "sun"])).toBe("ok");
    expect(await state(addBaby, [randomUUID(), account, "whale", "teal"])).toBe(UNIQUE);
    // Another family may use the same icon.
    expect(await state(addBaby, [randomUUID(), other, "whale", "sun"])).toBe("ok");
    await pool.query("UPDATE babies SET hidden_at = now() WHERE id = $1", [first]);
    expect(await state(addBaby, [randomUUID(), account, "whale", "teal"])).toBe("ok");
  });

  it("a tummy time can point only at a baby of its own family", async () => {
    const mine = await family();
    const theirs = await family();
    const theirBaby = randomUUID();
    await pool.query(addBaby, [theirBaby, theirs, "cat", "lilac"]);
    expect(await state(addTime, [randomUUID(), mine, theirBaby])).toBe(FOREIGN_KEY);
    expect(await state(addTime, [randomUUID(), theirs, theirBaby])).toBe("ok");
    // Times saved before baby profiles have no baby.
    expect(await state(addTime, [randomUUID(), mine, null])).toBe("ok");
  });

  it("a baby with times, even deleted ones, cannot be deleted until each is marked and cleared", async () => {
    const account = await family();
    const baby = randomUUID();
    const time = randomUUID();
    await pool.query(addBaby, [baby, account, "frog", "clay"]);
    await pool.query(addTime, [time, account, baby]);
    const deleteBaby = "DELETE FROM babies WHERE id = $1";
    expect(await state(deleteBaby, [baby])).toBe(FOREIGN_KEY);
    // A deleted time stays as a marked row (so offline phones hear of it) and still holds the baby.
    await pool.query(
      "UPDATE tummy_logs SET deleted_at = now(), rev = nextval('tummy_logs_rev_seq') WHERE id = $1",
      [time],
    );
    expect(await state(deleteBaby, [baby])).toBe(FOREIGN_KEY);
    // The route's way: mark deleted and clear baby_id with a new rev, then delete the baby.
    await pool.query(
      "UPDATE tummy_logs SET baby_id = NULL, rev = nextval('tummy_logs_rev_seq') WHERE id = $1",
      [time],
    );
    expect(await state(deleteBaby, [baby])).toBe("ok");
    const { rows } = await pool.query<{ deleted: boolean }>(
      "SELECT deleted_at IS NOT NULL AS deleted FROM tummy_logs WHERE id = $1",
      [time],
    );
    expect(rows[0]?.deleted).toBe(true);
  });

  it("deleting a family removes its babies and their times", async () => {
    const account = await makeAccount(pool);
    const baby = randomUUID();
    await pool.query(addBaby, [baby, account, "penguin", "sky"]);
    await pool.query(addTime, [randomUUID(), account, baby]);
    await pool.query("DELETE FROM accounts WHERE id = $1", [account]);
    const babies = await pool.query("SELECT 1 FROM babies WHERE account_id = $1", [account]);
    const times = await pool.query("SELECT 1 FROM tummy_logs WHERE account_id = $1", [account]);
    expect(babies.rowCount).toBe(0);
    expect(times.rowCount).toBe(0);
  });
});
