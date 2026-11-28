import { MINUTE_MS } from "../../shared/eat-time";

/**
 * A shift segment in minutes since 00:00 of the shift's start day.
 * `endMin` may exceed 1440 when the segment runs past midnight.
 */
export interface ShiftSegment {
  startMin: number;
  endMin: number;
}

export interface ShiftLike {
  name?: string | null;
  segments: unknown;
  crossesMidnight: boolean;
  gracePeriodMinutes: number;
  expectedWorkMins: number;
}

export interface ShiftInfo {
  segments: ShiftSegment[];
  /** Minutes from 00:00 to the first segment start. */
  startMin: number;
  /** Minutes from 00:00 (of the start day) to the last segment end; can exceed 1440. */
  endMin: number;
  crossesMidnight: boolean;
  graceMinutes: number;
  /** Paid minutes the shift is expected to produce (net of unpaid break). */
  expectedMinutes: number;
  /** Unpaid break inside a single continuous segment (gross span minus expected minutes). */
  unpaidBreakMinutes: number;
}

function hhmmToMinutes(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

function readMinutes(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return Math.round(raw);
  if (typeof raw === "string") return hhmmToMinutes(raw);
  return null;
}

/**
 * Reads the `segments` JSON of a ShiftTemplate. The app has stored two shapes:
 *   { start: "08:30", end: "17:30" }            (written by /api/shifts)
 *   { startMinutes: 510, endMinutes: 1050 }     (written by the seed script)
 * Both are accepted. A segment that ends at or before its start crosses midnight.
 */
export function parseSegments(raw: unknown): ShiftSegment[] {
  if (!Array.isArray(raw)) return [];
  const out: ShiftSegment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const start = readMinutes(rec.startMinutes ?? rec.start);
    const end = readMinutes(rec.endMinutes ?? rec.end);
    if (start === null || end === null) continue;

    let s = start;
    let e = end;
    const prev = out[out.length - 1];
    // Later segments that appear "earlier" on the clock belong to the next day.
    while (prev && s < prev.startMin) {
      s += 1440;
      e += 1440;
    }
    if (e <= s) e += 1440;
    out.push({ startMin: s, endMin: e });
  }
  return out;
}

export function describeShift(shift: ShiftLike): ShiftInfo | null {
  const segments = parseSegments(shift.segments);
  const first = segments[0];
  const last = segments[segments.length - 1];
  if (!first || !last) return null;

  const grossMinutes = segments.reduce((sum, s) => sum + (s.endMin - s.startMin), 0);
  const expected = shift.expectedWorkMins > 0 ? shift.expectedWorkMins : grossMinutes;

  return {
    segments,
    startMin: first.startMin,
    endMin: last.endMin,
    crossesMidnight: shift.crossesMidnight || last.endMin > 1440,
    graceMinutes: shift.gracePeriodMinutes,
    expectedMinutes: expected,
    // Only a single continuous segment can hide an unpaid break (nobody punches out for it).
    unpaidBreakMinutes: segments.length === 1 ? Math.max(0, grossMinutes - expected) : 0,
  };
}

/**
 * When a night shift ends the next morning, punches up to 2 hours after the scheduled
 * end (but never past noon) still belong to the shift's start day. This returns that
 * cutoff as minutes after 00:00 of the *following* day.
 */
export function overnightCutoffMinutes(info: ShiftInfo): number {
  const endNextDay = info.endMin - 1440;
  return Math.max(0, Math.min(720, endNextDay + 120));
}

export function minutesBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / MINUTE_MS);
}

