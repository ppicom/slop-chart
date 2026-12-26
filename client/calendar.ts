import type { Plan, TeamInfo } from "../shared/types.ts";

function calendarTime(d: Date) {
  return d
    .toISOString()
    .replaceAll(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");
}

function escapeText(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(/[\r\n]+/g, "\\n")
    .replaceAll(/[,;]/g, "\\$&");
}

function fold(line: string) {
  // iCalendar continuation lines count the initial space toward the 75-byte limit.
  const encoder = new TextEncoder();
  let length = 0,
    output = "";
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (length + bytes > 75) {
      output += "\r\n ";
      length = 1;
    }
    output += char;
    length += bytes;
  }
  return output;
}

export function inviteFile(team: TeamInfo, round: number, plan: Plan) {
  const starts = new Date(plan.date);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Slop Chart//Team treats//EN",
    "BEGIN:VEVENT",
    "UID:" + team.id + "-" + round + "@slop-chart",
    "DTSTAMP:" + calendarTime(new Date()),
    "DTSTART:" + calendarTime(starts),
    "DTEND:" + calendarTime(new Date(+starts + 3600000)),
    "SUMMARY:" + escapeText(team.name + " · Round " + round + " treat"),
    "DESCRIPTION:" + escapeText(plan.details + (plan.url ? "\n" + plan.url : "")),
    ...(plan.url ? ["URL:" + new URL(plan.url).href] : []),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
