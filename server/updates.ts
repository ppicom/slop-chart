import type { RequestHandler, Response } from "express";
import type { Pool, PoolClient } from "pg";
import { z } from "zod";
import { requireMember } from "./game.ts";

// One Postgres subscription per process, shared by all currently open streams.
// Events contain no scores or user data. Clients refetch through the member-only API.
export function teamUpdates(pool: Pool) {
  const streams = new Map<Response, string>();
  let listener: PoolClient | undefined;
  let connecting = false;

  function disconnect() {
    const db = listener;
    listener = undefined;
    db?.release(true);
  }

  function close() {
    disconnect();
    for (const res of streams.keys()) res.end();
    streams.clear();
  }

  async function connect() {
    if (listener || connecting) return;
    connecting = true;
    try {
      const db = await pool.connect();
      listener = db;
      db.on("error", () => {
        if (listener === db) close();
      });
      db.on("notification", ({ payload }) => {
        for (const [res, team] of streams) {
          if (team === payload && !res.writableEnded) res.write("data: refresh\n\n");
        }
      });
      await db.query("LISTEN slop_changes");
      if (!streams.size) disconnect();
      // Cover changes between the initial HTTP request and LISTEN.
      for (const res of streams.keys()) res.write("data: refresh\n\n");
    } catch {
      console.warn("Live updates unavailable. Clients will retry or poll.");
      close();
    } finally {
      connecting = false;
    }
  }

  const subscribe: RequestHandler = async (req, res) => {
    const teamId = z.uuid().parse(req.params.teamId);
    await requireMember(pool, teamId, res.locals.userId);
    if (res.destroyed) return;
    res.set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    });
    res.write("retry: 4000\n\n");
    streams.set(res, teamId);
    // Expiring the stream periodically rechecks the session on reconnect.
    const expiry = setTimeout(() => res.end(), 10 * 60_000);
    const keepAlive = setInterval(() => res.write(": ping\n\n"), 25_000);
    res.on("close", () => {
      clearTimeout(expiry);
      clearInterval(keepAlive);
      streams.delete(res);
      if (!streams.size && !connecting) disconnect();
    });
    if (listener && !connecting) res.write("data: refresh\n\n");
    else await connect();
  };
  return { subscribe, close };
}
