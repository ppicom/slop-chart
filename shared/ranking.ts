import type { Player, Score } from "./types.ts";

export interface Tally extends Player {
  points: number;
  reachedAt: number;
}

// A deterministic order keeps even the last paying spot unambiguous in a tie.
export function rank(players: Tally[]): Score[] {
  return players
    .toSorted(
      (a, b) =>
        b.points - a.points ||
        a.reachedAt - b.reachedAt ||
        a.name.localeCompare(b.name, "en") ||
        a.id.localeCompare(b.id),
    )
    .map(({ id, name, avatar, points }, index) => ({ id, name, avatar, points, rank: index + 1 }));
}
