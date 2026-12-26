import type { Board, Flag, FlagInput, Player, Result, Round, Team, Page } from "../shared/types.ts";
import { rank } from "../shared/ranking.ts";
import { ApiError } from "./api";
import { readLocal, writeLocal } from "./storage";

export const demoPlayer: Player = { id: "jamie", name: "Jamie Park", avatar: "robot" };
const roster: Player[] = [
  { id: "alex", name: "Alex Morgan", avatar: "fox" },
  { id: "maya", name: "Maya Chen", avatar: "cat" },
  { id: "sam", name: "Sam Rivera", avatar: "frog" },
  demoPlayer,
  { id: "jordan", name: "Jordan Lee", avatar: "bear" },
  { id: "nina", name: "Nina Patel", avatar: "bunny" },
  { id: "max", name: "Max Wilson", avatar: "penguin" },
  { id: "theo", name: "Theo Brooks", avatar: "ghost" },
];
const rules = {
  cadence: "weekly",
  days: 7,
  topCount: 2,
  penance: "Buy pizza for the whole team",
} as const;
export const demoTeam: Team = {
  id: "demo",
  name: "Pixel Pushers",
  ownerId: "alex",
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  ...rules,
};
const reasons: Array<[Flag["category"], string]> = [
  ["Hallucination", "Cited a paper that doesn't exist"],
  ["AI code", "Made up an API endpoint"],
  ["Weird image", "Six fingers. Again."],
  ["Copy-paste", "Left the prompt in the final draft"],
  ["Word salad", "Three paragraphs to say yes"],
  ["AI code", "The tests only check that true is true"],
  ["Hallucination", "Invented a customer testimonial"],
  ["Copy-paste", "“Here’s a polished version” in the email"],
  ["Weird image", "The coffee mug has two handles"],
  ["Word salad", "A symphony of innovative synergies"],
];

function week(offset = 0): Round {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + offset * 7);
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  return { ...rules, number: 12 + offset, startsAt: start.toISOString(), endsAt: end.toISOString() };
}

const sampleKey = "slop:sample:v1";
type Sandbox = { week: string; now: number; added: Flag[]; removed: string[] };

function sandbox(): Sandbox {
  const start = week().startsAt;
  const saved = readLocal(sampleKey);
  if (saved) {
    try {
      const session = JSON.parse(saved);
      if (
        session.week === start &&
        Number.isFinite(session.now) &&
        Array.isArray(session.added) &&
        Array.isArray(session.removed)
      )
        return session;
    } catch {
      /* Start a fresh demo if the local sample was cleared. */
    }
  }
  const session: Sandbox = { week: start, now: Date.now(), added: [], removed: [] };
  writeLocal(sampleKey, JSON.stringify(session));
  return session;
}

function sampleFlags(offset = 0): Flag[] {
  const state = sandbox();
  const round = week(offset);
  const end = offset === 0 ? state.now : Date.parse(round.endsAt);
  const elapsed = end - Date.parse(round.startsAt);
  const counts = [18, 14, 11, 8, 6, 4, 3, 1];
  const targets = [0, 1, 2, 0];
  targets.forEach((i) => {
    counts[i]!--;
  });
  while (counts.some(Boolean)) {
    counts.forEach((value, i) => {
      if (value) {
        targets.push(i);
        counts[i]!--;
      }
    });
  }
  const flags = targets.map((index, i): Flag => {
    const target = roster[(index - 3 * offset) % roster.length]!;
    const senderIndex = [1, 2, 0, 5][i] ?? (index + i * 3 + 1) % roster.length;
    const sender = roster[senderIndex]!;
    const [category, note] = reasons[(i - offset) % reasons.length]!;
    const age = [2, 14, 37, 65][i] ?? 70 + (i - 4) * 105;
    return {
      id: "sample-" + offset + "-" + i,
      category,
      note,
      round: round.number,
      createdAt: new Date(end - Math.min((elapsed * (i + 1)) / 70, age * 60_000)).toISOString(),
      sender: sender === target ? roster[(senderIndex + 1) % roster.length]! : sender,
      target,
    };
  });
  return offset ? flags : [...state.added, ...flags].filter((f) => !state.removed.includes(f.id));
}

function demoScores(flags: Flag[]) {
  return rank(
    roster.map((p) => {
      const received = flags.filter((f) => f.target.id === p.id);
      return {
        ...p,
        points: received.length,
        reachedAt: received.length ? Date.parse(received[0]!.createdAt) : 0,
      };
    }),
  );
}

export function demoBoard(): Board {
  const flags = sampleFlags();
  return {
    round: week(),
    team: demoTeam,
    standings: demoScores(flags),
    latest: flags.slice(0, 4),
    pending: null,
  };
}

export function demoHistory(): Page<Result> {
  const items = Array.from({ length: 11 }, (_, i) => {
    const round = week(-i - 1);
    return { ...round, standings: demoScores(sampleFlags(-i - 1)), plan: null, settledAt: round.endsAt };
  });
  return { items, next: null };
}

export function demoFeed(player?: string, round?: number, before?: string): Page<Flag> {
  const flags = sampleFlags(round ? round - 12 : 0).filter((f) => !player || f.target.id === player);
  const start = flags.findIndex((f) => f.id === before) + 1;
  return {
    items: flags.slice(start, start + 25),
    next: flags[start + 25] ? flags[start + 24]!.id : null,
  };
}

export function addDemoFlag(data: FlagInput) {
  const state = sandbox();
  const target = roster.find((p) => p.id === data.targetId);
  if (!target || target === demoPlayer || state.added.some((f) => f.id === data.id))
    throw new ApiError("Pick another teammate.", 400);
  state.added.unshift({ ...data, sender: demoPlayer, target, createdAt: new Date().toISOString() });
  writeLocal(sampleKey, JSON.stringify(state));
}

export function undoDemoFlag(id: string) {
  const state = sandbox();
  state.removed.push(id);
  writeLocal(sampleKey, JSON.stringify(state));
}

export function resetDemo() {
  writeLocal(sampleKey, null);
}
