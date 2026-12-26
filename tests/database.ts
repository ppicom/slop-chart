import { Pool } from "pg";
import { randomUUID, randomBytes } from "node:crypto";

export async function testDatabase() {
  // Tests never run migrations against application tables.
  const connectionString =
    process.env.TEST_DATABASE_URL || "postgres://slop:slop@127.0.0.1:5441/slop_chart";
  const schema = "test_" + randomUUID().replaceAll("-", "");
  const admin = new Pool({ connectionString });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const newPool = () => new Pool({ connectionString, options: `-c search_path=${schema}` });
  const pool = newPool();
  process.env.BETTER_AUTH_SECRET = randomBytes(48).toString("base64url");
  for (const key of [
    "RESEND_API_KEY",
    "SMTP_URL",
    "MAIL_FROM",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "APPLE_CLIENT_ID",
    "APPLE_TEAM_ID",
    "APPLE_KEY_ID",
    "APPLE_PRIVATE_KEY",
  ]) {
    delete process.env[key];
  }
  return {
    pool,
    newPool,
    async close() {
      await pool.end();
      await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
      await admin.end();
    },
  };
}
