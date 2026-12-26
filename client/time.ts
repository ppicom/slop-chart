import type { Round } from "../shared/types.ts";

export function dateRange(round: Round, timeZone: string, year = true) {
  const format = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: year ? "numeric" : undefined,
    timeZone,
  });
  const first = new Date(round.startsAt);
  const last = new Date(Math.max(+first, Date.parse(round.endsAt) - 1));
  return format.formatRange(first, last).replaceAll("\u2009", " ");
}

export function exactTime(iso: string, timeZone?: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(iso));
}

export function ago(iso: string) {
  const mins = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (mins < 1) return "now";
  if (mins < 60) return mins + "m";
  if (mins < 1440) return Math.floor(mins / 60) + "h";
  if (mins < 10080) return Math.floor(mins / 1440) + "d";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function timeLeft(end: string, now: number) {
  const s = Math.max(0, Math.floor((Date.parse(end) - now) / 1000));
  const d = Math.floor(s / 86400),
    h = Math.floor(s / 3600) % 24,
    m = Math.floor(s / 60) % 60;
  if (s === 0) return "Ending…";
  return [d ? d + "d" : "", h || d ? h + "h" : "", m + "m", !d && !h ? (s % 60) + "s" : ""]
    .filter(Boolean)
    .join(" ");
}

export function localDateTime(iso: string) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
