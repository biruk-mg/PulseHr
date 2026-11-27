import { DayOfWeek } from "@prisma/client";

export interface OvertimeBreakdown {
  workedMinutes: number;
  regularMinutes: number;
  ot15Minutes: number; // 1.5x standard overtime
  ot175Minutes: number; // 1.75x night overtime (22:00 - 06:00)
  ot20Minutes: number; // 2.0x weekly rest day work
  ot25Minutes: number; // 2.5x public holiday work
  isRestDay: boolean;
  isHoliday: boolean;
  shiftName: string | null;
}

const JS_DAY_TO_ENUM: DayOfWeek[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

export function dateToDayOfWeek(date: Date): DayOfWeek {
  return JS_DAY_TO_ENUM[date.getUTCDay()] ?? ('MONDAY' as DayOfWeek);
}

function parseHHMMToMinutes(hhmm: string): number {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function getScheduledMinutesForShift(shift: {
  startTime: string;
  endTime: string;
  isSplitShift: boolean;
  secondStartTime: string | null;
  secondEndTime: string | null;
  isOvernight: boolean;
  unpaidBreakMinutes: number;
}): number {
  let start = parseHHMMToMinutes(shift.startTime);
  let end = parseHHMMToMinutes(shift.endTime);
  if (shift.isOvernight && end <= start) end += 24 * 60;
  let total = Math.max(0, end - start);

  if (shift.isSplitShift && shift.secondStartTime && shift.secondEndTime) {
    let s2 = parseHHMMToMinutes(shift.secondStartTime);
    let e2 = parseHHMMToMinutes(shift.secondEndTime);
    if (e2 <= s2) e2 += 24 * 60;
    total += Math.max(0, e2 - s2);
  }

  return Math.max(60, total - (shift.unpaidBreakMinutes || 0));
}

/**
 * Checks whether a given UTC minute-of-day falls in Ethiopian night window (22:00 - 06:00).
 * Note: For Addis Ababa (UTC+3), 22:00 EAT is 19:00 UTC and 06:00 EAT is 03:00 UTC.
 * We evaluate using local/EAT offset (+3h) so night shift rules match Addis Ababa clock time.
 */
function isNightMinuteInAddis(utcDate: Date): boolean {
  const addisMs = utcDate.getTime() + 3 * 60 * 60 * 1000;
  const addisDate = new Date(addisMs);
  const hour = addisDate.getUTCHours();
  return hour >= 22 || hour < 6;
}

/**
 * Computes Ethiopian Labour Proclamation overtime buckets from chronological punch timestamps.
 * Pair punches sequentially: (IN, OUT), (IN, OUT) — supporting split shifts & extra OT punches.
 */
export function calculateEthiopianOvertime(params: {
  punches: Date[];
  scheduledMinutes: number;
  isRestDay: boolean;
  isHoliday: boolean;
  shiftName: string | null;
}): OvertimeBreakdown {
  const { punches, scheduledMinutes, isRestDay, isHoliday, shiftName } = params;
  const sorted = [...punches].sort((a, b) => a.getTime() - b.getTime());

  let workedMinutes = 0;
  let nightWorkedMinutes = 0;

  for (let i = 0; i + 1 < sorted.length; i += 2) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (!start || !end || end <= start) continue;

    const spanMinutes = Math.round((end!.getTime() - start!.getTime()) / 60000);
    // Guard against accidental duplicate/erroneous >18h single punch span
    if (spanMinutes <= 0 || spanMinutes > 18 * 60) continue;

    workedMinutes += spanMinutes;

    // Walk minute-by-minute (or 5-min steps for speed) to count night window minutes
    const step = 5;
    let nightSteps = 0;
    let totalSteps = 0;
    for (let t = start!.getTime(); t < end!.getTime(); t += step * 60000) {
      totalSteps++;
      if (isNightMinuteInAddis(new Date(t))) {
        nightSteps++;
      }
    }
    if (totalSteps > 0) {
      nightWorkedMinutes += Math.round((nightSteps / totalSteps) * spanMinutes);
    }
  }

  // Public holiday (2.5x) takes highest priority
  if (isHoliday) {
    return {
      workedMinutes,
      regularMinutes: 0,
      ot15Minutes: 0,
      ot175Minutes: 0,
      ot20Minutes: 0,
      ot25Minutes: workedMinutes,
      isRestDay,
      isHoliday: true,
      shiftName,
    };
  }

  // Weekly rest day (2.0x) applies to all hours worked on assigned rest day
  if (isRestDay) {
    return {
      workedMinutes,
      regularMinutes: 0,
      ot15Minutes: 0,
      ot175Minutes: 0,
      ot20Minutes: workedMinutes,
      ot25Minutes: 0,
      isRestDay: true,
      isHoliday: false,
      shiftName,
    };
  }

  // Standard working day
  const regularMinutes = Math.min(workedMinutes, scheduledMinutes);
  const totalOvertimeMinutes = Math.max(0, workedMinutes - scheduledMinutes);

  // Night overtime (1.75x) applies to overtime / night hours (22:00 - 06:00)
  const ot175Minutes = Math.min(totalOvertimeMinutes, nightWorkedMinutes);
  const ot15Minutes = Math.max(0, totalOvertimeMinutes - ot175Minutes);

  return {
    workedMinutes,
    regularMinutes,
    ot15Minutes,
    ot175Minutes,
    ot20Minutes: 0,
    ot25Minutes: 0,
    isRestDay: false,
    isHoliday: false,
    shiftName,
  };
}
