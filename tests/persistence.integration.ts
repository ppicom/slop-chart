import http from "node:http";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { createApp } from "../server/app.ts";
import { testDatabase } from "./database.ts";

async function instance(pool: Pool) {
  const server = http.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const origin = "http://127.0.0.1:" + address.port;
  const app = await createApp(pool, origin);
  server.on("request", app);
  return {
    stop: async () => {
      app.locals.stopStreams();
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
    request(path: string, cookie = "", body?: object) {
      return fetch(origin + "/api" + path, {
        method: body ? "POST" : "GET",
        headers: { origin, cookie, "x-slop-chart": "1", "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(6000),
      });
    },
  };
}

test("replicas see committed updates and a fresh app restores the session and score", async (t) => {
  const db = await testDatabase();
  const replicaPool = db.newPool();
  const first = await instance(db.pool);
  const second = await instance(replicaPool);
  const apps = [first, second];
  t.after(async () => {
    await Promise.all(apps.map((app) => app.stop()));
    await replicaPool.end();
    await db.close();
  });
  const register = async (name: string) => {
    const res = await first.request("/auth/sign-up/email", "", {
      name,
      email: name + "@example.test",
      password: "a-fixture-password",
    });
    assert.equal(res.status, 200);
    return res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
  };
  const cookie = await register("Owner");
  const other = await register("Member");
  const { id } = await (
    await first.request("/teams", cookie, {
      name: "Continuity",
      penance: "Bring doughnuts",
      timeZone: "UTC",
      cadence: "weekly",
      topCount: 1,
      days: 7,
    })
  ).json();
  const path = "/teams/" + id;
  const { code } = await (await first.request(path + "/invites", cookie, {})).json();
  const accepted = await second.request("/invites/" + code + "/join", other, {});
  assert.equal(accepted.status, 200);
  const stream = await first.request(path + "/events", cookie);
  assert.match(stream.headers.get("content-type")!, /event-stream/);
  const reader = stream.body!.pipeThrough(new TextDecoderStream()).getReader();
  async function nextChange() {
    let event = "";
    while (!event.includes("data: refresh")) {
      const chunk = await reader.read();
      assert.equal(chunk.done, false);
      event += chunk.value;
    }
  }
  await nextChange();
  const targetId = (await (await first.request("/session", cookie)).json()).user.id;
  const add = await second.request(path + "/flags", other, {
    round: 1,
    id: randomUUID(),
    targetId,
    category: "Other",
    note: "Unexpected wallpaper",
  });
  assert.equal(add.status, 200);
  await nextChange();
  await reader.cancel();
  await Promise.all(apps.map((app) => app.stop()));
  apps.length = 0;
  const restored = await instance(db.pool);
  apps.push(restored);
  const board = await restored.request(path, cookie);
  assert.equal(board.status, 200);
  const { standings, latest } = await board.json();
  assert.equal(standings.length, 2);
  assert.equal(standings[0].points, 1);
  assert.equal(latest[0].note, "Unexpected wallpaper");
});
