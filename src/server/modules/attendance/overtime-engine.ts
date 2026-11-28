import { eatHour, MINUTE_MS } from "../../shared/eat-time";

export interface OvertimeBreakdown {
  workedMinutes: number;
  regularMinutes: number;
  ot15Minutes: number; // 1.5x overtime on a normal day, 06:00-22:00 EAT
  ot175Minutes: number; // 1.75x overtime on a normal day, 22:00-06:00 EAT
  ot20Minutes: number; // 2.0x all hours worked on the weekly rest day
  ot25Minutes: number; // 2.5x all hours worked on a public holiday
  isRestDay: boolean;
  isHoliday: boolean;
  shiftName: string | null;
  /** Complete IN/OUT pairs used for the calculation. */
  pairsCount: number;
  /** True when the punches cannot be trusted (missing OUT, absurdly long span). */
  hasException: boolean;
  exceptionReason: string | null;
}

export interface WorkSpan {
  start: Date;
  end: Date;
}

/** Spans longer than this are treated as a missed punch, not as real work. */
export const MAX_SPAN_MINUTES = 18 * 60;
/** A second punch this close to the previous one is a double tap on the device. */
export const DUPLICATE_PUNCH_SECONDS = 60;

/**
 * Sorts punches, drops double taps, then pairs them in order: IN, OUT, IN, OUT...
 * Devices do not reliably report IN/OUT direction, so position decides.
 */
export function pairPunches(punches: Date[]): {
  spans: WorkSpan[];
  hasDanglingPunch: boolean;
  hasOversizedSpan: boolean;
  uniquePunchCount: number;
} {
  const sorted = [...punches].sort((a, b) => a.getTime() - b.getTime());
  const unique: Date[] = [];
  for (const p of sorted) {
    const prev = unique[unique.length - 1];
    if (prev && p.getTime() - prev.getTime() < DUPLICATE_PUNCH_SECONDS * 1000) continue;
    unique.push(p);
  }

  const spans: WorkSpan[] = [];
  let hasOversizedSpan = false;
  for (let i = 0; i + 1 < unique.length; i += 2) {
    const start = unique[i];
    const end = unique[i + 1];
    if (!start || !end) continue;
    const minutes = Math.round((end.getTime() - start.getTime()) / MINUTE_MS);
    if (minutes > MAX_SPAN_MINUTES) {
      hasOversizedSpan = true;
      continue;
    }
    if (minutes > 0) spans.push({ start, end });
  }

  return {
    spans,
    hasDanglingPunch: unique.length % 2 === 1,
    hasOversizedSpan,
    uniquePunchCount: unique.length,
  };
}

function isNightHour(hour: number): boolean {
  return hour >= 22 || hour < 6;
}

/**
 * Computes overtime buckets under Labour Proclamation 1156/2019 conventions:
 *  - public holiday: every minute worked is 2.5x
 *  - weekly rest day: every minute worked is 2.0x
 *  - normal day: minutes beyond the scheduled paid minutes are overtime, 1.5x by day,
 *    1.75x when they fall between 22:00 and 06:00 EAT. Overtime is the *tail* of the
 *    working time, so a night shift is not overtime merely because it is at night.
 *
 * `unpaidBreakMinutes` is deducted from the worked time only when the day has a single
 * IN/OUT pair that is longer than the paid shift length, because staff normally do not punch
 * out for a break. If they do punch out (two or more pairs), the gap is already excluded.
 */
export function calculateEthiopianOvertime(params: {
  punches: Date[];
  scheduledMinutes: number;
  unpaidBreakMinutes?: number;
  isRestDay: boolean;
  isHoliday: boolean;
  shiftName: string | null;
}): OvertimeBreakdown {
  const { punches, scheduledMinutes, isRestDay, isHoliday, shiftName } = params;
  const paired = pairPunches(punches);

  let exceptionReason: string | null = null;
  if (paired.hasDanglingPunch) exceptionReason = "Missing OUT punch (odd number of punches)";
  else if (paired.hasOversizedSpan) exceptionReason = "A punch pair spans more than 18 hours";

  const emptyBreakdown = (): OvertimeBreakdown => ({
    workedMinutes: 0,
    regularMinutes: 0,
    ot15Minutes: 0,
    ot175Minutes: 0,
    ot20Minutes: 0,
    ot25Minutes: 0,
    isRestDay,
    isHoliday,
    shiftName,
    pairsCount: 0,
    hasException: exceptionReason !== null,
    exceptionReason,
  });

  if (paired.spans.length === 0) return emptyBreakdown();

  let breakToDeduct = 0;
  if (paired.spans.length === 1 && (params.unpaidBreakMinutes ?? 0) > 0) {
    const only = paired.spans[0]!;
    const spanMinutes = Math.round((only.end.getTime() - only.start.getTime()) / MINUTE_MS);
    // Only deduct when the person was present longer than the paid shift length: only then
    // must the break have been taken inside the span. A half day (shorter than the paid
    // minutes) has no break to take.
    if (spanMinutes > scheduledMinutes) {
      breakToDeduct = params.unpaidBreakMinutes ?? 0;
    }
  }

  const rawWorked = paired.spans.reduce(
    (sum, s) => sum + Math.round((s.end.getTime() - s.start.getTime()) / MINUTE_MS),
    0
  );
  const workedMinutes = Math.max(0, rawWorked - breakToDeduct);

  const base = {
    workedMinutes,
    isRestDay,
    isHoliday,
    shiftName,
    pairsCount: paired.spans.length,
    hasException: exceptionReason !== null,
    exceptionReason,
  };

  if (isHoliday) {
    return { ...base, regularMinutes: 0, ot15Minutes: 0, ot175Minutes: 0, ot20Minutes: 0, ot25Minutes: workedMinutes };
  }
  if (isRestDay) {
    return { ...base, regularMinutes: 0, ot15Minutes: 0, ot175Minutes: 0, ot20Minutes: workedMinutes, ot25Minutes: 0 };
  }

  // Walk the worked time in order. The first `scheduledMinutes` are regular; the rest is overtime.
  // The unpaid break is taken out of the front of the first span so the tail stays at the end.
  let remainingBreak = breakToDeduct;
  let counted = 0;
  let ot15 = 0;
  let ot175 = 0;

  for (const span of paired.spans) {
    const spanMinutes = Math.round((span.end.getTime() - span.start.getTime()) / MINUTE_MS);
    for (let i = 0; i < spanMinutes; i++) {
      if (remainingBreak > 0) {
        remainingBreak -= 1;
        continue;
      }
      counted += 1;
      if (counted <= scheduledMinutes) continue;
      const minuteStart = new Date(span.start.getTime() + i * MINUTE_MS);
      if (isNightHour(eatHour(minuteStart))) ot175 += 1;
      else ot15 += 1;
    }
  }

  return {
    ...base,
    regularMinutes: Math.min(workedMinutes, scheduledMinutes),
    ot15Minutes: ot15,
    ot175Minutes: ot175,
    ot20Minutes: 0,
    ot25Minutes: 0,
  };
}
