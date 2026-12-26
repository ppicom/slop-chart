import http from "node:http";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server/app.ts";
import { testDatabase } from "./database.ts";
import type { Board, Result, TeamInfo } from "../shared/types.ts";

test("private teams, concurrent flags, expiring invitations, rollover and treats", async (t) => {
  const testDb = await testDatabase();
  t.after(() => testDb.close());
  const server = http.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.close();
  });
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const origin = `http://127.0.0.1:${addr.port}`;
  const app = await createApp(testDb.pool, origin);
  server.on("request", app);

  function client() {
    let cookie = "";
    return async (path: string, method = "GET", body?: unknown, expected = 200) => {
      const response = await fetch(origin + "/api" + path, {
        method,
        headers: { origin, cookie, "content-type": "application/json", "x-slop-chart": "1" },
        body: JSON.stringify(body),
      });
      const cookies = response.headers.getSetCookie();
      if (cookies.length) cookie = cookies.map((s) => s.split(";")[0]).join("; ");
      const data = await response.json();
      assert.equal(
        response.status,
        expected,
        `${method} ${path} got ${response.status} ${data.message ?? ""}`,
      );
      return data;
    };
  }
  const ana = client(),
    bob = client(),
    cam = client(),
    guest = client();
  const account = (name: string) => ({
    name,
    email: name + "@example.test",
    password: "a-long-test-password",
  });
  await guest("/teams", "POST", {}, 401);
  const a = (await ana("/auth/sign-up/email", "POST", account("Ana"))).user.id;
  const b = (await bob("/auth/sign-up/email", "POST", account("Bob"))).user.id;
  const c = (await cam("/auth/sign-up/email", "POST", account("Cam"))).user.id;
  assert.equal((await ana("/session")).user.id, a);
  await ana("/profile", "PATCH", { name: "Annie", avatar: "alien" });
  assert.equal((await ana("/session")).user.avatar, "alien");
  const data = {
    name: "Ink",
    cadence: "custom",
    days: 3,
    timeZone: "UTC",
    topCount: 1,
    penance: "Bring cake",
  };
  const team: TeamInfo = await ana("/teams", "POST", data, 201);
  const root = "/teams/" + team.id;
  const other = await ana("/teams", "POST", { ...data, name: "Tea" }, 201);
  assert.equal((await ana("/session")).teams.length, 2);
  await bob(root, "GET", undefined, 404);
  await bob(root + "/events", "GET", undefined, 404);
  await bob(root + "/history", "GET", undefined, 404);
  await bob(root + "/flags", "GET", undefined, 404);
  await bob(root + "/invites", "POST", undefined, 404);
  await guest(root + "/events", "GET", undefined, 401);
  const external = await fetch(origin + "/api/teams", {
    method: "POST",
    headers: {
      origin: "https://another.example",
      "x-slop-chart": "1",
      "content-type": "application/json",
    },
    body: JSON.stringify(data),
  });
  assert.equal(external.status, 403);
  await ana("/teams", "POST", { ...data, days: 0 }, 400);
  await ana("/teams", "POST", { ...data, timeZone: "No such place" }, 400);
  await ana("/teams", "POST", { ...data, topCount: -2 }, 400);
  const invite = await ana(root + "/invites", "POST");
  const join = "/invites/" + invite.code;
  assert.equal((await guest(join)).name, "Ink");
  await bob(join + "/join", "POST");
  await bob(join + "/join", "POST");
  await bob(root, "PATCH", data, 403);
  const makeFlag = (targetId: string, round = 1) => ({
    id: crypto.randomUUID(),
    round,
    targetId,
    category: "AI code",
    note: "Magic variable.",
  });
  await ana(root + "/flags", "POST", makeFlag(a), 400);
  await ana(root + "/flags", "POST", makeFlag(c), 404);
  await cam(join + "/join", "POST");
  await bob(root + "/invites", "DELETE", undefined, 403);
  await ana(root + "/invites", "DELETE");
  await guest(join, "GET", undefined, 404);
  const expired = await cam(root + "/invites", "POST");
  await testDb.pool.query("UPDATE invites SET expires_at=now()-interval '1 second'");
  await guest("/invites/" + expired.code, "GET", undefined, 404);

  const first = makeFlag(b);
  await ana(root + "/flags", "POST", first);
  await ana(root + "/flags", "POST", first, 409);
  await bob(root + "/flags/" + first.id, "DELETE", undefined, 404);
  await ana(root + "/flags/" + first.id, "DELETE");
  await Promise.all([
    ana(root + "/flags", "POST", makeFlag(b)),
    cam(root + "/flags", "POST", makeFlag(b)),
    bob(root + "/flags", "POST", makeFlag(a)),
  ]);
  const board: Board = await bob(root);
  assert.deepEqual(
    board.standings.map(({ name, points }) => [name, points]),
    [
      ["Bob", 2],
      ["Annie", 1],
      ["Cam", 0],
    ],
  );
  assert.equal(board.latest.length, 3);
  assert.equal((await ana("/teams/" + other.id)).standings[0].points, 0);
  assert.equal((await bob(root + "/flags?player=" + b)).items.length, 2);
  const r1 = root + "/rounds/1";
  await bob(r1 + "/close", "POST", {}, 403);
  await ana(r1 + "/close", "POST");
  await ana(r1 + "/close", "POST", {}, 409);
  await ana(root + "/flags", "POST", makeFlag(c), 409);
  await ana(
    root + "/flags/" + board.latest.find((f) => f.sender.id === a)!.id,
    "DELETE",
    undefined,
    404,
  );
  assert.equal((await ana(root)).round.number, 2);
  assert.equal((await ana(root)).standings[0].points, 0);
  const result: Result = (await bob(root + "/history")).items[0];
  assert.equal(result.standings[0]?.id, b);
  const plan = {
    details: "Coffee time",
    date: new Date(Date.now() + 3600_000).toISOString(),
    url: "https://example.test/meet",
  };
  await cam(r1 + "/plan", "PUT", { plan }, 403);
  await bob(r1 + "/plan", "PUT", { plan: { ...plan, url: "http://example.test/meet" } }, 400);
  await bob(r1 + "/plan", "PUT", { plan: { ...plan, date: "2020-01-01T10:00:00Z" } }, 400);
  await bob(r1 + "/plan", "PUT", { plan });
  assert.deepEqual((await cam(root)).pending.plan, plan);
  await bob(r1 + "/settle", "PUT", { settled: true });
  assert.equal((await ana(root)).pending, null);

  await ana(root + "/flags", "POST", makeFlag(b, 2));
  await testDb.pool.query(
    "UPDATE rounds SET starts_at=now()-interval '8 days', ends_at=now()-interval '5 days' WHERE team_id=$1 AND number=2",
    [team.id],
  );
  // A stale browser must not put an old-round flag onto the fresh scoreboard.
  await ana(root + "/flags", "POST", makeFlag(c, 2), 409);
  const after = await Promise.all([ana(root), bob(root), cam(root)]);
  for (const current of after) assert.equal(current.round.number, 4);
  assert.equal(after[0].pending.number, 2);
  await ana(root + "/members/" + a, "DELETE", undefined, 409);
  await ana(root + "/owner", "POST", { userId: c });
  await cam(root + "/members/" + b, "DELETE");
  await bob(root, "GET", undefined, 404);
  assert.equal((await cam(root)).pending.standings[0].id, b);
  await ana(root + "/members/" + a, "DELETE");
  assert.equal((await ana("/session")).teams.length, 1);
  await ana("/auth/sign-out", "POST", {});
  assert.equal((await ana("/session")).user, null);
  await ana("/auth/sign-in/email", "POST", account("Ana"));
  assert.equal((await ana("/session")).user.name, "Annie");
});
