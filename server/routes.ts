import { createHash, randomBytes } from "node:crypto";
import { Router, type Request, type RequestHandler, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import { fromNodeHeaders } from "better-auth/node";
import type { Pool, PoolClient } from "pg";
import { z } from "zod";
import type { Team } from "../shared/types.ts";
import type { AuthSetup } from "./auth.ts";
import { teamUpdates } from "./updates.ts";
import { transaction } from "./db.ts";
import {
  type Game,
  teamColumns,
  startRound,
  openGame,
  finishRound,
  standings,
  listFlags,
  pendingTreat,
  getHistory,
  canManageTreat,
  player,
  requireMember,
  onlyOwner,
} from "./game.ts";
import {
  Problem,
  feedSchema,
  flagSchema,
  inviteSchema,
  newTeamSchema,
  planSchema,
  playerSchema,
  profileSchema,
  roundNumberSchema,
  teamSchema,
} from "./validation.ts";

const digest = (code: string) => createHash("sha256").update(code).digest("hex");

async function findInvite(db: PoolClient | Pool, code: string) {
  const { rows } = await db.query(
    `SELECT t.id, t.name, i.expires_at AS "expiresAt" FROM invites i JOIN teams t ON t.id=i.team_id
       WHERE i.token_hash=$1 AND i.expires_at > clock_timestamp()`,
    [digest(code)],
  );
  if (!rows[0])
    throw new Problem(404, "This invite expired or was revoked. Ask a teammate for a new one.");
  return rows[0] as { id: string; name: string; expiresAt: Date };
}

export function gameRouter(pool: Pool, { auth, providers }: AuthSetup) {
  const api = Router();
  const updates = teamUpdates(pool);
  async function sessionFor(req: Request, res: Response) {
    const { response, headers } = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
      returnHeaders: true,
    });
    for (const cookie of headers.getSetCookie()) res.append("Set-Cookie", cookie);
    return response;
  }

  api.get("/session", async (req, res) => {
    const session = await sessionFor(req, res);
    if (!session) return res.json({ user: null, teams: [], ...providers });
    const { id, name, email } = session.user;
    const profile = await pool.query(
      `SELECT (SELECT avatar FROM profiles WHERE user_id = $1) AS avatar,
              EXISTS (SELECT 1 FROM account
                      WHERE "userId"=$1 AND "providerId"='credential' AND password IS NOT NULL)
              AS "hasPassword"`,
      [id],
    );
    const { avatar, hasPassword } = profile.rows[0];
    const teams = await pool.query(
      `SELECT t.id, t.name FROM teams t JOIN members m ON m.team_id=t.id
         WHERE m.user_id=$1 ORDER BY m.joined_at, t.id`,
      [id],
    );
    return res.json({
      user: { ...player(id, name, avatar), email, hasPassword },
      teams: teams.rows,
      ...providers,
    });
  });

  api.get("/invites/:code", async (req, res) => {
    res.json(await findInvite(pool, inviteSchema.parse(req.params.code)));
  });

  api.use(async (req, res, next) => {
    const session = await sessionFor(req, res);
    if (!session) throw new Problem(401, "Please sign in again.");
    res.locals.userId = session.user.id;
    next();
  });

  api.use(
    rateLimit({
      windowMs: 60_000,
      limit: 45,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      skip: (req) => req.method === "GET",
      keyGenerator: (_req, res) => res.locals.userId,
      message: { message: "Too many changes. Give it a minute and try again." },
    }),
  );

  api.get("/teams/:teamId/events", updates.subscribe);

  api.patch("/profile", async (req, res) => {
    const { name, avatar } = profileSchema.parse(req.body);
    const id = res.locals.userId;
    await transaction(pool, async (db) => {
      await db.query('UPDATE "user" SET name=$2, "updatedAt"=now() WHERE id=$1', [id, name]);
      await db.query(
        `INSERT INTO profiles (user_id, avatar) VALUES ($1,$2)
         ON CONFLICT (user_id) DO UPDATE SET avatar=excluded.avatar`,
        [id, avatar],
      );
      await db.query("SELECT pg_notify('slop_changes', team_id::text) FROM members WHERE user_id=$1", [
        id,
      ]);
    });
    res.json({ id, name, avatar });
  });

  api.post("/teams", async (req, res) => {
    const data = newTeamSchema.parse(req.body);
    const id = res.locals.userId;
    const newTeam = await transaction(pool, async (db) => {
      const { rows } = await db.query<Team>(
        `INSERT INTO teams (name, owner_id, time_zone, cadence, days, top_count, penance)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING ${teamColumns}`,
        [data.name, id, data.timeZone, data.cadence, data.days, data.topCount, data.penance],
      );
      const team = rows[0]!;
      await db.query("INSERT INTO members (team_id, user_id) VALUES ($1,$2)", [team.id, id]);
      await startRound(db, team, 1, new Date());
      return team;
    });
    res.status(201).json(newTeam);
  });

  api.post("/invites/:code/join", async (req, res) => {
    const code = inviteSchema.parse(req.params.code);
    const id = res.locals.userId;
    const team = await transaction(pool, async (db) => {
      const { id: teamId } = await findInvite(db, code);
      const game = await openGame(db, teamId, id, true);
      // Recheck the invite while holding the same lock as revocation.
      await findInvite(db, code);
      await db.query("INSERT INTO members (team_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [
        teamId,
        id,
      ]);
      return game.team;
    });
    res.json(team);
  });

  const withGame =
    (action: (game: Game, req: Request) => Promise<unknown>): RequestHandler =>
    async (req, res) => {
      const teamId = z.uuid().parse(req.params.teamId);
      const data = await transaction(pool, async (db) =>
        action(await openGame(db, teamId, res.locals.userId), req),
      );
      res.json(data ?? { ok: true });
    };

  api.get(
    "/teams/:teamId",
    withGame(async (game) => ({
      team: game.team,
      round: game.round,
      standings: await standings(game),
      latest: (await listFlags(game, 4, { round: game.round.number })).items,
      pending: await pendingTreat(game),
    })),
  );

  api.patch(
    "/teams/:teamId",
    withGame(async (game, req) => {
      onlyOwner(game);
      const { db, team, round } = game;
      const data = teamSchema.parse(req.body);
      await db.query(
        "UPDATE teams SET name=$2, cadence=$3, days=$4, top_count=$5, penance=$6 WHERE id=$1",
        [team.id, data.name, data.cadence, data.days, data.topCount, data.penance],
      );
      // No moving the deadline midway through a round.
      await db.query("UPDATE rounds SET top_count=$3, penance=$4 WHERE team_id=$1 AND number=$2", [
        team.id,
        round.number,
        data.topCount,
        data.penance,
      ]);
    }),
  );

  api.post(
    "/teams/:teamId/invites",
    withGame(async ({ db, team, userId }) => {
      const code = randomBytes(16).toString("base64url");
      await db.query("DELETE FROM invites WHERE team_id=$1 AND expires_at <= now()", [team.id]);
      const { rows } = await db.query(
        `INSERT INTO invites (token_hash, team_id, created_by, expires_at)
         VALUES ($1,$2,$3,now()+interval '7 days') RETURNING expires_at AS "expiresAt"`,
        [digest(code), team.id, userId],
      );
      return { code, expiresAt: rows[0].expiresAt };
    }),
  );

  api.delete(
    "/teams/:teamId/invites",
    withGame(async (game) => {
      onlyOwner(game);
      await game.db.query("DELETE FROM invites WHERE team_id=$1", [game.team.id]);
    }),
  );

  api.delete(
    "/teams/:teamId/members/:playerId",
    withGame(async (game, req) => {
      const { db, team, userId } = game;
      const target = playerSchema.parse(req.params.playerId);
      if (userId !== target) onlyOwner(game);
      if (team.ownerId === target) throw new Problem(409, "Transfer ownership before leaving the team.");
      await db.query("DELETE FROM members WHERE team_id=$1 AND user_id=$2", [team.id, target]);
    }),
  );

  api.post(
    "/teams/:teamId/owner",
    withGame(async (game, req) => {
      onlyOwner(game);
      const target = playerSchema.parse(req.body?.userId);
      await requireMember(game.db, game.team.id, target);
      await game.db.query("UPDATE teams SET owner_id=$2 WHERE id=$1", [game.team.id, target]);
    }),
  );

  api.get(
    "/teams/:teamId/flags",
    withGame(async (game, req) => listFlags(game, 25, feedSchema.parse(req.query))),
  );

  api.post(
    "/teams/:teamId/flags",
    withGame(async ({ db, team, round, userId }, req) => {
      const flag = flagSchema.parse(req.body);
      if (flag.round !== round.number)
        throw new Problem(409, "That round ended. Refresh to see the new one.");
      if (flag.targetId === userId) throw new Problem(400, "You can only flag a teammate.");
      await requireMember(db, team.id, flag.targetId);
      const inserted = await db.query(
        `INSERT INTO flags (team_id, id, round_number, sender_id, target_id, category, note)
         VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`,
        [team.id, flag.id, round.number, userId, flag.targetId, flag.category, flag.note],
      );
      if (!inserted.rowCount) throw new Problem(409, "This flag was already counted.");
      return { id: flag.id };
    }),
  );

  api.delete(
    "/teams/:teamId/flags/:flagId",
    withGame(async ({ db, team, round, userId }, req) => {
      const deleted = await db.query(
        "DELETE FROM flags WHERE team_id=$1 AND id=$2 AND sender_id=$3 AND round_number=$4",
        [team.id, z.uuid().parse(req.params.flagId), userId, round.number],
      );
      if (!deleted.rowCount) throw new Problem(404, "You can only undo your own flags from this round.");
    }),
  );

  api.post(
    "/teams/:teamId/rounds/:number/close",
    withGame(async (game, req) => {
      onlyOwner(game);
      if (roundNumberSchema.parse(req.params.number) !== game.round.number) {
        throw new Problem(409, "That round already ended.");
      }
      await finishRound(game, new Date());
    }),
  );

  api.get(
    "/teams/:teamId/history",
    withGame(async (game, req) =>
      getHistory(game, roundNumberSchema.optional().parse(req.query.before)),
    ),
  );

  api.put(
    "/teams/:teamId/rounds/:number/plan",
    withGame(async (game, req) => {
      const number = roundNumberSchema.parse(req.params.number);
      const result = await canManageTreat(game, number);
      if (result.settledAt) throw new Problem(409, "That treat is already settled.");
      const plan = planSchema.nullable().parse(req.body?.plan);
      if (plan && new Date(plan.date).getTime() <= Date.now())
        throw new Problem(400, "Choose a future date and time.");
      await game.db.query("UPDATE rounds SET plan=$3 WHERE team_id=$1 AND number=$2", [
        game.team.id,
        number,
        plan,
      ]);
    }),
  );

  api.put(
    "/teams/:teamId/rounds/:number/settle",
    withGame(async (game, req) => {
      const number = roundNumberSchema.parse(req.params.number);
      await canManageTreat(game, number);
      const settled = z.boolean().parse(req.body?.settled);
      await game.db.query("UPDATE rounds SET settled_at=$3 WHERE team_id=$1 AND number=$2", [
        game.team.id,
        number,
        settled ? new Date() : null,
      ]);
    }),
  );

  return { api, close: updates.close };
}
