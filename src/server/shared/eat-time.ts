/**
 * East Africa Time (Addis Ababa) helpers.
 *
 * EAT is UTC+3 all year (no daylight saving), so a fixed offset is exact.
 * A "work date" is the EAT calendar date, written "YYYY-MM-DD" (a "ymd" string).
 * Prisma `@db.Date` columns store it as that date at 00:00 UTC.
 *
 * Using UTC calendar days instead (as the first version of this app did) puts
 * punches between 00:00 and 03:00 EAT on the wrong day and breaks night shifts.
 */

export const EAT_OFFSET_MS = 3 * 60 * 60 * 1000;
export const MINUTE_MS = 60 * 1000;
export const DAY_MS = 24 * 60 * MINUTE_MS;

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidYmd(value: string): boolean {
  const m = YMD_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** The EAT calendar date that contains this instant. */
export function toEatYmd(instant: Date): string {
  return new Date(instant.getTime() + EAT_OFFSET_MS).toISOString().slice(0, 10);
}

export function todayEatYmd(now: Date = new Date()): string {
  return toEatYmd(now);
}

/** Value to store/query for an `@db.Date` column: the date at 00:00 UTC. */
export function ymdToDbDate(ymd: string): Date {
  return new Date(`${ymd}T00:00:00.000Z`);
}

/** Inverse of ymdToDbDate for values read from `@db.Date` columns. */
export function dbDateToYmd(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** The instant at which this EAT calendar day starts (00:00 EAT). */
export function eatDayStart(ymd: string): Date {
  return new Date(ymdToDbDate(ymd).getTime() - EAT_OFFSET_MS);
}

export function addDaysYmd(ymd: string, days: number): string {
  return new Date(ymdToDbDate(ymd).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday, for the EAT calendar date. */
export function eatDayOfWeekIndex(ymd: string): number {
  return ymdToDbDate(ymd).getUTCDay();
}

export const DAY_OF_WEEK_NAMES = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
] as const;

export type DayOfWeekName = (typeof DAY_OF_WEEK_NAMES)[number];

export function eatDayOfWeekName(ymd: string): DayOfWeekName {
  return DAY_OF_WEEK_NAMES[eatDayOfWeekIndex(ymd)] ?? "MONDAY";
}

/** Hour of day (0-23) in EAT for an instant. */
export function eatHour(instant: Date): number {
  return new Date(instant.getTime() + EAT_OFFSET_MS).getUTCHours();
}

/** First and last calendar date (as ymd) of a "YYYY-MM" month. */
export function monthRangeYmd(periodMonth: string): { start: string; end: string } {
  const [y, m] = periodMonth.split("-").map(Number) as [number, number];
  const start = new Date(Date.UTC(y, m - 1, 1));
  const end = new Date(Date.UTC(y, m, 0));
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}
