import type { Pool, PoolClient } from "pg";
import {
  inTheLead,
  avatars,
  type AvatarName,
  type Flag,
  type Page,
  type Player,
  type Result,
  type Round,
  type Score,
  type Team,
} from "../shared/types.ts";
import { rank, type Tally } from "../shared/ranking.ts";
import { nextBoundary } from "./time.ts";
import { Problem } from "./validation.ts";

export function player(id: string, name: string, avatar: AvatarName | null): Player {
  return { id, name, avatar: avatar ?? avatars[id.charCodeAt(0) % avatars.length]! };
}

export const teamColumns = `id, name, owner_id AS "ownerId", time_zone AS "timeZone",
      cadence, days, top_count AS "topCount", penance`;
const roundColumns = `number, starts_at AS "startsAt", ends_at AS "endsAt",
      cadence, days, top_count AS "topCount", penance`;
const resultColumns = `${roundColumns}, standings, plan, settled_at AS "settledAt"`;

type DbRound = Omit<Round, "startsAt" | "endsAt"> & { startsAt: Date; endsAt: Date };
export interface Game {
  db: PoolClient;
  team: Team;
  round: DbRound;
  userId: string;
}

export function onlyOwner({ team, userId }: Game) {
  if (team.ownerId !== userId) throw new Problem(403, "Only the team owner can do that.");
}

export async function requireMember(db: Pool | PoolClient, teamId: string, userId: string) {
  const match = await db.query("SELECT 1 FROM members WHERE team_id=$1 AND user_id=$2", [
    teamId,
    userId,
  ]);
  if (!match.rowCount) throw new Problem(404, "Team or player not found.");
}

export async function startRound(db: PoolClient, team: Team, number: number, start: Date) {
  const { rows } = await db.query<DbRound>(
    `INSERT INTO rounds (team_id, number, starts_at, ends_at, cadence, days, top_count, penance)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${roundColumns}`,
    [
      team.id,
      number,
      start,
      nextBoundary(start, team.timeZone, team),
      team.cadence,
      team.days,
      team.topCount,
      team.penance,
    ],
  );
  return rows[0]!;
}

export async function standings({ db, team, round }: Game): Promise<Score[]> {
  const { rows } = await db.query<Tally>(
    `SELECT u.id, u.name, p.avatar, count(f.id)::integer AS points,
        coalesce((extract(epoch FROM max(f.created_at)) * 1000000)::float8, 0) AS "reachedAt"
       FROM members m
       JOIN "user" u ON u.id = m.user_id
       LEFT JOIN profiles p ON p.user_id = u.id
       LEFT JOIN flags f ON f.team_id = m.team_id AND f.round_number = $2 AND f.target_id = m.user_id
       WHERE m.team_id = $1 GROUP BY u.id, p.avatar`,
    [team.id, round.number],
  );
  return rank(rows.map((row) => ({ ...row, ...player(row.id, row.name, row.avatar) })));
}

export async function finishRound(game: Game, endsAt: Date) {
  const { db, team, round } = game;
  const scores = await standings(game);
  await db.query("UPDATE rounds SET ends_at=$3, standings=$4 WHERE team_id=$1 AND number=$2", [
    team.id,
    round.number,
    endsAt,
    JSON.stringify(scores),
  ]);
  return startRound(db, team, round.number + 1, endsAt);
}

// All team operations acquire this row lock first. A late flag or a new member
// can never sneak into the round we are in the process of closing.
export async function openGame(
  db: PoolClient,
  teamId: string,
  userId: string,
  joining = false,
): Promise<Game> {
  const { rows } = await db.query<Team>(`SELECT ${teamColumns} FROM teams WHERE id=$1 FOR UPDATE`, [
    teamId,
  ]);
  const team = rows[0];
  if (!team) throw new Problem(404, "Team not found.");
  if (!joining) await requireMember(db, teamId, userId);
  const current = await db.query<DbRound>(
    `SELECT ${roundColumns} FROM rounds WHERE team_id=$1 AND standings IS NULL`,
    [teamId],
  );
  const game = { db, team, round: current.rows[0]!, userId };
  const now = new Date();
  // Lazy rollover also works after restarts, with no background process or scheduled task.
  while (game.round.endsAt <= now) game.round = await finishRound(game, game.round.endsAt);
  return game;
}

export async function listFlags(
  { db, team }: Game,
  limit: number,
  { player: playerId, before, round }: { player?: string; before?: string; round?: number } = {},
): Promise<Page<Flag>> {
  const { rows } = await db.query(
    `SELECT f.id, f.round_number, f.note, f.category, f.created_at, f.sender_id, f.target_id,
       a.name AS sender, pa.avatar AS sender_avatar, b.name AS target, pb.avatar AS target_avatar
     FROM flags f JOIN "user" a ON a.id = f.sender_id JOIN "user" b ON b.id = f.target_id
     LEFT JOIN profiles pa ON pa.user_id = a.id LEFT JOIN profiles pb ON pb.user_id = b.id
     WHERE f.team_id=$1 AND ($2::text IS NULL OR f.target_id=$2)
       AND ($3::integer IS NULL OR f.round_number=$3)
       AND ($4::uuid IS NULL OR (f.created_at, f.id) <
         (SELECT created_at, id FROM flags WHERE team_id=$1 AND id=$4))
     ORDER BY f.created_at DESC, f.id DESC LIMIT $5`,
    [team.id, playerId, round, before, limit + 1],
  );
  const items = rows.slice(0, limit).map((row): Flag => ({
    id: row.id,
    round: row.round_number,
    note: row.note,
    category: row.category,
    createdAt: row.created_at.toISOString(),
    sender: player(row.sender_id, row.sender, row.sender_avatar),
    target: player(row.target_id, row.target, row.target_avatar),
  }));
  return { items, next: rows.length > limit ? items.at(-1)!.id : null };
}

export async function getHistory({ db, team }: Game, before?: number): Promise<Page<Result>> {
  const { rows } = await db.query<Result>(
    `SELECT ${resultColumns} FROM rounds WHERE team_id=$1 AND standings IS NOT NULL
       AND ($2::integer IS NULL OR number < $2) ORDER BY number DESC LIMIT 11`,
    [team.id, before],
  );
  return { items: rows.slice(0, 10), next: rows.length > 10 ? String(rows[9]!.number) : null };
}

export async function pendingTreat({ db, team }: Game) {
  const { rows } = await db.query<Result>(
    `SELECT ${resultColumns} FROM rounds
       WHERE team_id=$1 AND standings IS NOT NULL AND settled_at IS NULL
         AND (standings->0->>'points')::integer > 0
       ORDER BY (plan IS NOT NULL) DESC, number DESC LIMIT 1`,
    [team.id],
  );
  return rows[0] ?? null;
}

export async function canManageTreat(game: Game, number: number) {
  const { db, userId, team } = game;
  const { rows } = await db.query<Result>(
    `SELECT ${resultColumns} FROM rounds WHERE team_id=$1 AND number=$2 AND standings IS NOT NULL`,
    [team.id, number],
  );
  const result = rows[0];
  if (!result) throw new Problem(404, "Round not found.");
  const hosts = inTheLead(result.standings, result.topCount);
  if (!hosts.length) throw new Problem(400, "No one owes a treat for this round.");
  if (!hosts.some((p) => p.id === userId)) onlyOwner(game);
  return result;
}
