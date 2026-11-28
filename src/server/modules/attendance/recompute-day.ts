import type { AttendanceStatus, Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import {
  addDaysYmd,
  DAY_MS,
  dbDateToYmd,
  eatDayOfWeekName,
  todayEatYmd,
  ymdToDbDate,
} from "@/server/shared/eat-time";
import { computePunchWindow, evaluateDay } from "./day-evaluation";
import type { OvertimeBreakdown } from "./overtime-engine";
import { describeShift } from "./shift-utils";

type ShiftRow = Parameters<typeof describeShift>[0];

interface DaySchedule {
  isRestDay: boolean;
  shift: (ShiftRow & { name: string }) | null;
  /** True when no override and no weekly row exists for the day. */
  isUnscheduled: boolean;
}

async function loadSchedule(employeeId: string, ymd: string): Promise<DaySchedule> {
  const override = await prisma.shiftAssignmentOverride.findUnique({
    where: { employeeId_targetDate: { employeeId, targetDate: ymdToDbDate(ymd) } },
    include: { shiftTemplate: true },
  });
  if (override) {
    return { isRestDay: override.isRestDay, shift: override.shiftTemplate, isUnscheduled: false };
  }
  const weekly = await prisma.employeeWeeklySchedule.findUnique({
    where: { employeeId_dayOfWeek: { employeeId, dayOfWeek: eatDayOfWeekName(ymd) } },
    include: { shiftTemplate: true },
  });
  if (weekly) {
    return { isRestDay: weekly.isWeeklyRestDay, shift: weekly.shiftTemplate, isUnscheduled: false };
  }
  return { isRestDay: false, shift: null, isUnscheduled: true };
}

export interface RecomputeResult {
  record: Prisma.AttendanceRecordGetPayload<{
    include: {
      employee: {
        select: {
          id: true;
          employeeCode: true;
          biometricUserId: true;
          firstName: true;
          lastName: true;
          jobTitle: true;
        };
      };
    };
  }> | null;
  breakdown: OvertimeBreakdown | null;
  /** Set when the record was deliberately left untouched. */
  skipped: "LOCKED" | "MANUAL_OVERRIDE" | "NO_ACTIVITY" | null;
}

const EMPLOYEE_SELECT = {
  id: true,
  employeeCode: true,
  biometricUserId: true,
  firstName: true,
  lastName: true,
  jobTitle: true,
} as const;

/**
 * Rebuilds one employee's attendance record for one EAT calendar day from raw punches.
 *
 *  - The day is the EAT date, with an overnight shift owning its punches until shortly
 *    after the scheduled end the next morning.
 *  - Lateness is measured against the first shift segment plus the shift's grace period
 *    (the organisation's grace period when the day has no shift); only minutes beyond
 *    the grace count.
 *  - No punches: rest day / holiday / approved leave are recorded as such. A scheduled
 *    working day that has fully passed becomes ABSENT. Days without any schedule are
 *    never marked absent, because nothing says the person was expected.
 *  - A day that has ended with an odd number of punches is MISSING_OUT_PUNCH, an
 *    exception that blocks payroll finalisation until a manager fixes it.
 *  - Locked (payroll-finalised) and manually overridden records are never modified.
 *
 * `onlyIfActivity` makes the call a no-op when there are no punches and no record yet
 * (used when ingesting live punches, which must not invent absences for neighbouring days).
 */
export async function recomputeEmployeeDayAttendance(params: {
  organizationId: string;
  employeeId: string;
  workDateYmd: string;
  onlyIfActivity?: boolean;
  now?: Date;
}): Promise<RecomputeResult | null> {
  const { organizationId, employeeId, workDateYmd: ymd } = params;
  const now = params.now ?? new Date();
  const workDate = ymdToDbDate(ymd);

  const employee = await prisma.employee.findFirst({ where: { id: employeeId, organizationId } });
  if (!employee) return null;

  const [org, schedule, prevSchedule, holiday, leave, existing] = await Promise.all([
    prisma.organization.findUnique({ where: { id: organizationId } }),
    loadSchedule(employeeId, ymd),
    loadSchedule(employeeId, addDaysYmd(ymd, -1)),
    prisma.publicHoliday.findFirst({ where: { organizationId, holidayDate: workDate } }),
    prisma.leaveRequest.findFirst({
      where: { employeeId, status: "APPROVED", startDate: { lte: workDate }, endDate: { gte: workDate } },
    }),
    prisma.attendanceRecord.findUnique({
      where: { employeeId_workDate: { employeeId, workDate } },
      include: { employee: { select: EMPLOYEE_SELECT } },
    }),
  ]);
  if (!org) return null;

  if (existing?.isLocked) return { record: existing, breakdown: null, skipped: "LOCKED" };
  if (existing?.isManualOverride) return { record: existing, breakdown: null, skipped: "MANUAL_OVERRIDE" };

  const shiftInfo = schedule.shift ? describeShift(schedule.shift) : null;
  const prevInfo = prevSchedule.shift && !prevSchedule.isRestDay ? describeShift(prevSchedule.shift) : null;

  const window = computePunchWindow({
    ymd,
    shift: shiftInfo,
    isRestDay: schedule.isRestDay,
    prevShift: prevInfo,
  });

  const punchLogs = await prisma.biometricPunchLog.findMany({
    where: {
      punchedAt: { gte: window.start, lt: window.end },
      OR: [
        { employeeId },
        ...(employee.biometricUserId
          ? [{ employeeId: null, biometricUserId: employee.biometricUserId, device: { organizationId } }]
          : []),
      ],
    },
    orderBy: { punchedAt: "asc" },
  });

  const evaluation = evaluateDay({
    ymd,
    todayYmd: todayEatYmd(now),
    windowEnd: window.end,
    now,
    shift: shiftInfo,
    shiftName: schedule.shift?.name ?? null,
    isRestDay: schedule.isRestDay,
    isUnscheduled: schedule.isUnscheduled,
    isHoliday: Boolean(holiday),
    onApprovedLeave: Boolean(leave),
    punches: punchLogs.map((p) => p.punchedAt),
  });

  const save = (data: {
    firstIn: Date | null;
    lastOut: Date | null;
    workedMinutes: number;
    lateMinutes: number;
    otDay150Minutes: number;
    otNight175Mins: number;
    otRestDay200Mins: number;
    otHoliday250Mins: number;
    status: AttendanceStatus;
  }) =>
    prisma.attendanceRecord.upsert({
      where: { employeeId_workDate: { employeeId, workDate } },
      update: data,
      create: { employeeId, workDate, ...data },
      include: { employee: { select: EMPLOYEE_SELECT } },
    });

  if (evaluation.kind === "NO_RECORD") {
    return { record: existing ?? null, breakdown: null, skipped: "NO_ACTIVITY" };
  }

  if (evaluation.kind === "EMPTY") {
    // Live punch ingestion must not invent records for neighbouring days.
    if (params.onlyIfActivity && !existing) return { record: null, breakdown: null, skipped: "NO_ACTIVITY" };
    const record = await save({
      firstIn: null,
      lastOut: null,
      workedMinutes: 0,
      lateMinutes: 0,
      otDay150Minutes: 0,
      otNight175Mins: 0,
      otRestDay200Mins: 0,
      otHoliday250Mins: 0,
      status: evaluation.status,
    });
    return { record, breakdown: null, skipped: null };
  }

  const b = evaluation.breakdown;
  const record = await save({
    firstIn: evaluation.firstIn,
    lastOut: evaluation.lastOut,
    workedMinutes: b.workedMinutes,
    lateMinutes: evaluation.lateMinutes,
    otDay150Minutes: b.ot15Minutes,
    otNight175Mins: b.ot175Minutes,
    otRestDay200Mins: b.ot20Minutes,
    otHoliday250Mins: b.ot25Minutes,
    status: evaluation.status,
  });
  return { record, breakdown: b, skipped: null };
}

export interface DaySummary {
  date: string;
  employees: number;
  recomputed: number;
  late: number;
  absent: number;
  missingOutPunch: number;
  skippedLocked: number;
  records: NonNullable<RecomputeResult["record"]>[];
}

/** Recomputes a whole day for every employee who was employed and expected that day. */
export async function recomputeOrganizationDay(params: {
  organizationId: string;
  workDateYmd: string;
  employeeId?: string;
  now?: Date;
}): Promise<DaySummary> {
  const { organizationId, workDateYmd: ymd } = params;
  const workDate = ymdToDbDate(ymd);

  const employees = await prisma.employee.findMany({
    where: {
      organizationId,
      ...(params.employeeId ? { id: params.employeeId } : {}),
      status: { in: ["ACTIVE", "ON_LEAVE"] },
      hireDate: { lte: new Date(workDate.getTime() + DAY_MS - 1) },
    },
    select: { id: true, hireDate: true },
  });

  const summary: DaySummary = {
    date: ymd,
    employees: employees.length,
    recomputed: 0,
    late: 0,
    absent: 0,
    missingOutPunch: 0,
    skippedLocked: 0,
    records: [],
  };

  for (const emp of employees) {
    // hireDate is a plain DateTime; compare by EAT calendar date
    if (dbDateToYmd(new Date(emp.hireDate.getTime() + 3 * 60 * 60 * 1000)) > ymd) continue;
    const res = await recomputeEmployeeDayAttendance({
      organizationId,
      employeeId: emp.id,
      workDateYmd: ymd,
      now: params.now,
    });
    if (!res) continue;
    if (res.skipped === "LOCKED") summary.skippedLocked += 1;
    if (!res.record) continue;
    summary.recomputed += 1;
    summary.records.push(res.record);
    if (res.record.status === "LATE") summary.late += 1;
    if (res.record.status === "ABSENT") summary.absent += 1;
    if (res.record.status === "MISSING_OUT_PUNCH") summary.missingOutPunch += 1;
  }
  return summary;
}
