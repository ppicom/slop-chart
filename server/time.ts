import { Temporal } from "@js-temporal/polyfill";
import type { Rules } from "../shared/types.ts";

// Use calendar dates, not 24-hour increments, across daylight saving changes.
export function nextBoundary(
  start: Date,
  timeZone: string,
  rules: Pick<Rules, "cadence" | "days">,
): Date {
  const local = Temporal.Instant.fromEpochMilliseconds(start.getTime())
    .toZonedDateTimeISO(timeZone)
    .toPlainDate();
  const next =
    rules.cadence === "monthly"
      ? local.with({ day: 1 }).add({ months: 1 })
      : local.add({ days: rules.cadence === "weekly" ? 8 - local.dayOfWeek : rules.days });
  return new Date(next.toZonedDateTime(timeZone).epochMilliseconds);
}
