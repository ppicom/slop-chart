import { z } from "zod";
import { avatars, categories } from "../shared/types.ts";

export class Problem extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const nameSchema = z.string().trim().min(1).max(40);
export const profileSchema = z.object({ name: nameSchema, avatar: z.enum(avatars) });
export const teamSchema = z.object({
  name: z.string().trim().min(1).max(48),
  cadence: z.enum(["weekly", "monthly", "custom"]),
  days: z.int().min(1).max(365),
  penance: z.string().trim().min(1).max(120),
  topCount: z.int().min(1).max(100),
});
export const newTeamSchema = teamSchema.extend({
  timeZone: z
    .string()
    .max(64)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: value });
        return !!value;
      } catch {
        return false;
      }
    }),
});
export const inviteSchema = z.string().regex(/^[A-Za-z0-9_-]{22}$/);
export const playerSchema = z.string().min(1).max(128);
export const flagSchema = z.object({
  id: z.uuid(),
  round: z.int().positive(),
  targetId: playerSchema,
  category: z.enum(categories),
  note: z.string().trim().max(240),
});
export const planSchema = z.object({
  date: z.iso.datetime(),
  details: z.string().trim().min(1).max(240),
  url: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(1000)]),
});
export const roundNumberSchema = z.coerce.number().int().positive().max(2147483647);
export const feedSchema = z.object({
  before: z.uuid().optional(),
  player: playerSchema.optional(),
  round: roundNumberSchema.optional(),
});
