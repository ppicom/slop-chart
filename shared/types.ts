export const avatars = [
  "fox",
  "frog",
  "cat",
  "robot",
  "bear",
  "ghost",
  "bunny",
  "penguin",
  "panda",
  "dog",
  "alien",
  "duck",
] as const;
export type AvatarName = (typeof avatars)[number];

export const categories = [
  "Hallucination",
  "Copy-paste",
  "AI code",
  "Word salad",
  "Weird image",
  "Other",
] as const;
export type Category = (typeof categories)[number];

export type Cadence = "weekly" | "monthly" | "custom";

export interface Player {
  id: string;
  name: string;
  avatar: AvatarName;
}
export interface Score extends Player {
  points: number;
  rank: number;
}

export interface TeamInfo {
  id: string;
  name: string;
}

export interface Rules {
  cadence: Cadence;
  days: number;
  topCount: number;
  penance: string;
}

export interface Team extends TeamInfo, Rules {
  ownerId: string;
  timeZone: string;
}

export interface Round extends Rules {
  number: number;
  startsAt: string;
  endsAt: string;
}

export interface Flag {
  id: string;
  round: number;
  sender: Player;
  target: Player;
  category: Category;
  note: string;
  createdAt: string;
}

export interface FlagInput {
  id: string;
  round: number;
  targetId: string;
  category: Category;
  note: string;
}

export interface Plan {
  date: string;
  details: string;
  url: string;
}

export interface Result extends Round {
  standings: Score[];
  settledAt: string | null;
  plan: Plan | null;
}

export interface Board {
  team: Team;
  round: Round;
  standings: Score[];
  latest: Flag[];
  pending: Result | null;
}

export interface Session {
  user: (Player & { email: string; hasPassword: boolean }) | null;
  teams: TeamInfo[];
  google: boolean;
  apple: boolean;
  mail: boolean;
}

export interface Invite {
  code: string;
  expiresAt: string;
}

export interface Page<T> {
  items: T[];
  next: string | null;
}

export const inTheLead = (standings: Score[], topCount: number) =>
  standings.slice(0, topCount).filter((player) => player.points > 0);

export function cadenceLabel({ cadence, days }: Pick<Rules, "cadence" | "days">) {
  if (cadence === "weekly") return "Weekly";
  if (cadence === "monthly") return "Monthly";
  return days === 1 ? "Daily" : `${days}-day`;
}
