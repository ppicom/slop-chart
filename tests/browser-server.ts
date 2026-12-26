import { createApp } from "../server/app.ts";
import { testDatabase } from "./database.ts";

const db = await testDatabase();
const app = await createApp(db.pool, "http://127.0.0.1:3181");
const server = app.listen(3181, "127.0.0.1");
const shutdown = () => {
  app.locals.stopStreams();
  server.close(async () => {
    await db.close();
    process.exit();
  });
};
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
