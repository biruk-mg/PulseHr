import { addDaysYmd, DAY_MS, eatDayStart, MINUTE_MS } from "../../shared/eat-time";
import { calculateEthiopianOvertime, type OvertimeBreakdown } from "./overtime-engine";
import { overnightCutoffMinutes, type ShiftInfo } from "./shift-utils";

/**
 * Pure attendance decisions for one employee on one EAT calendar day.
 * (Database access lives in recompute-day.ts; everything that can be decided from
 * plain values is decided here so it can be tested without a database.)
 */

export type DayStatus =
  | "PRESENT"
  | "LATE"
  | "ABSENT"
  | "WEEKLY_REST_DAY"
  | "PUBLIC_HOLIDAY"
  | "ON_LEAVE"
  | "MISSING_OUT_PUNCH";

/** The instant after which an overnight shift that started on `ymd` no longer owns punches. */
export function overnightCutoff(ymd: string, info: ShiftInfo): Date {
  return new Date(eatDayStart(addDaysYmd(ymd, 1)).getTime() + overnightCutoffMinutes(info) * MINUTE_MS);
}

/**
 * Half-open punch window [start, end) for `ymd`.
 * A day normally runs 00:00-24:00 EAT. If the previous day had an overnight shift, this day
 * starts where that shift's window ended; if this day's shift runs overnight, it ends at its
 * own cutoff. Consecutive days therefore partition time with no gap and no overlap.
 */
export function computePunchWindow(params: {
  ymd: string;
  shift: ShiftInfo | null;
  isRestDay: boolean;
  prevShift: ShiftInfo | null;
}): { start: Date; end: Date } {
  const dayStart = eatDayStart(params.ymd);
  const start =
    params.prevShift && params.prevShift.crossesMidnight
      ? overnightCutoff(addDaysYmd(params.ymd, -1), params.prevShift)
      : dayStart;
  const end =
    params.shift && params.shift.crossesMidnight && !params.isRestDay
      ? overnightCutoff(params.ymd, params.shift)
      : new Date(dayStart.getTime() + DAY_MS);
  return { start, end };
}

export interface DayEvaluationInput {
  ymd: string;
  /** Today's EAT date; a working day is only ABSENT once it is before this. */
  todayYmd: string;
  windowEnd: Date;
  now: Date;
  shift: ShiftInfo | null;
  shiftName: string | null;
  isRestDay: boolean;
  /** True when no override and no weekly row says anything about this day. */
  isUnscheduled: boolean;
  isHoliday: boolean;
  onApprovedLeave: boolean;
  punches: Date[];
}

export type DayEvaluation =
  | { kind: "NO_RECORD" }
  | { kind: "EMPTY"; status: DayStatus }
  | {
      kind: "WORKED";
      status: DayStatus;
      firstIn: Date;
      lastOut: Date | null;
      lateMinutes: number;
      breakdown: OvertimeBreakdown;
    };

export function evaluateDay(input: DayEvaluationInput): DayEvaluation {
  const { shift, isRestDay, isHoliday } = input;

  if (input.punches.length === 0) {
    if (isHoliday) return { kind: "EMPTY", status: "PUBLIC_HOLIDAY" };
    if (isRestDay) return { kind: "EMPTY", status: "WEEKLY_REST_DAY" };
    if (input.onApprovedLeave) return { kind: "EMPTY", status: "ON_LEAVE" };
    // Absent only when a shift was actually expected and the day is fully in the past.
    if (!input.isUnscheduled && shift && input.ymd < input.todayYmd) return { kind: "EMPTY", status: "ABSENT" };
    return { kind: "NO_RECORD" };
  }

  const breakdown = calculateEthiopianOvertime({
    punches: input.punches,
    scheduledMinutes: shift?.expectedMinutes ?? 8 * 60,
    unpaidBreakMinutes: shift?.unpaidBreakMinutes ?? 0,
    isRestDay,
    isHoliday,
    shiftName: input.shiftName,
  });

  const sorted = [...input.punches].sort((a, b) => a.getTime() - b.getTime());
  const firstIn = sorted[0]!;
  const lastOut = sorted.length >= 2 ? sorted[sorted.length - 1]! : null;

  let lateMinutes = 0;
  if (shift && !isRestDay && !isHoliday) {
    const minutesIntoDay = Math.round((firstIn.getTime() - eatDayStart(input.ymd).getTime()) / MINUTE_MS);
    lateMinutes = Math.max(0, minutesIntoDay - shift.startMin - shift.graceMinutes);
  }

  const dayIsOver = input.now.getTime() >= input.windowEnd.getTime();
  let status: DayStatus;
  if (breakdown.hasException && dayIsOver) status = "MISSING_OUT_PUNCH";
  else if (isHoliday) status = "PUBLIC_HOLIDAY";
  else if (isRestDay) status = "WEEKLY_REST_DAY";
  else if (lateMinutes > 0) status = "LATE";
  else status = "PRESENT";

  return { kind: "WORKED", status, firstIn, lastOut, lateMinutes, breakdown };
}
