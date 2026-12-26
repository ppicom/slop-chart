import { readdir, readFile } from "node:fs/promises";
import type { Pool, PoolClient } from "pg";
import type { BetterAuthOptions } from "better-auth";
import { getMigrations } from "better-auth/db/migration";

export async function transaction<T>(pool: Pool, action: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const result = await action(db);
    await db.query("COMMIT");
    return result;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}

export async function migrate(pool: Pool, auth: BetterAuthOptions) {
  const dir = new URL("./migrations/", import.meta.url);
  await transaction(pool, async (db) => {
    // Serializes migration checks across replicas, including Better Auth's DDL.
    await db.query("SELECT pg_advisory_xact_lock(717310310)");
    const authSchema = await getMigrations(auth);
    await authSchema.runMigrations();
    await db.query("CREATE TABLE IF NOT EXISTS slop_migrations (filename text PRIMARY KEY)");
    const { rows } = await db.query("SELECT filename FROM slop_migrations");
    for (const filename of (await readdir(dir)).sort()) {
      if (!filename.endsWith(".sql") || rows.some((row) => row.filename === filename)) continue;
      await db.query(await readFile(new URL(filename, dir), "utf8"));
      await db.query("INSERT INTO slop_migrations (filename) VALUES ($1)", [filename]);
    }
  });
}
