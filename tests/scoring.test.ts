import { test } from "node:test";
import assert from "node:assert/strict";
import { rank, type Tally } from "../shared/ranking.ts";
import { inTheLead } from "../shared/types.ts";
import { nextBoundary } from "../server/time.ts";

test("points, earliest to score, then name and id break ties", () => {
  const score = (name: string, points: number, reachedAt: number): Tally => ({
    id: name,
    name,
    avatar: "cat",
    points,
    reachedAt,
  });
  const result = rank([
    score("Zoe", 2, 10),
    score("Max", 0, 0),
    score("Lea", 3, 30),
    score("Tim", 1, 25),
    score("Amy", 2, 20),
    score("Ada", 0, 0),
  ]);
  assert.deepEqual(
    result.map((p) => p.name),
    ["Lea", "Zoe", "Amy", "Tim", "Ada", "Max"],
  );
  assert.deepEqual(
    result.map((p) => p.rank),
    [1, 2, 3, 4, 5, 6],
  );
  assert.deepEqual(
    inTheLead(result, 2).map((p) => p.name),
    ["Lea", "Zoe"],
  );
  assert.equal(inTheLead(result, 20).length, 4);
  assert.equal(inTheLead(result.slice(4), 2).length, 0);
});

test("weeks end at Monday midnight in the team time zone", () => {
  const next = nextBoundary(new Date("2026-03-27T15:22:05Z"), "Europe/Madrid", {
    cadence: "weekly",
    days: 7,
  });
  assert.equal(next.toISOString(), "2026-03-29T22:00:00.000Z");
  assert.equal(
    nextBoundary(next, "Europe/Madrid", { cadence: "weekly", days: 7 }).toISOString(),
    "2026-04-05T22:00:00.000Z",
  );
});

test("calendar months and custom rounds cross leap days, years and DST", () => {
  const monthly = { cadence: "monthly", days: 7 } as const;
  assert.equal(
    nextBoundary(new Date("2028-02-01T00:00:00Z"), "UTC", monthly).toISOString(),
    "2028-03-01T00:00:00.000Z",
  );
  assert.equal(
    nextBoundary(new Date("2026-12-30T00:00:00Z"), "Asia/Tokyo", monthly).toISOString(),
    "2026-12-31T15:00:00.000Z",
  );
  const fall = nextBoundary(new Date("2026-10-31T04:00:00Z"), "America/New_York", {
    cadence: "custom",
    days: 2,
  });
  assert.equal(fall.toISOString(), "2026-11-02T05:00:00.000Z");
});
