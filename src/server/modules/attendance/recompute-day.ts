import { prisma } from "@/server/db/prisma";
import {
  calculateEthiopianOvertime,
  dateToDayOfWeek,
  getScheduledMinutesForShift,
} from "./overtime-engine";

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
}

function endOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
}

export async function recomputeEmployeeDayAttendance(params: {
  organizationId: string;
  employeeId: string;
  workDate: Date;
}) {
  const { organizationId, employeeId, workDate } = params;
  const dayStart = startOfUtcDay(workDate);
  const dayEnd = endOfUtcDay(workDate);
  const dayEnum = dateToDayOfWeek(dayStart);

  const [employee, schedule, holiday, punchLogs] = await Promise.all([
    prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
    }),
    prisma.employeeWeeklySchedule.findUnique({
      where: {
        employeeId_dayOfWeek: {
          employeeId,
          dayOfWeek: dayEnum,
        },
      },
      include: { shiftTemplate: true },
    }),
    prisma.publicHoliday.findFirst({
      where: {
        organizationId,
        holidayDate: { gte: dayStart, lte: dayEnd },
      },
    }),
    prisma.biometricPunchLog.findMany({
      where: {
        employeeId,
        punchedAt: { gte: dayStart, lte: dayEnd },
      },
      orderBy: { punchedAt: "asc" },
    }),
  ]);

  if (!employee) return null;

  const isRestDay = schedule?.isWeeklyRestDay ?? false;
  const isHoliday = Boolean(holiday);
  const scheduledMinutes = schedule?.shiftTemplate
    ? getScheduledMinutesForShift(schedule.shiftTemplate as any)
    : 8 * 60;

  const breakdown = calculateEthiopianOvertime({
    punches: punchLogs.map((p) => p.punchedAt),
    scheduledMinutes,
    isRestDay,
    isHoliday,
    shiftName: schedule?.shiftTemplate?.name ?? null,
  });

  const firstIn = punchLogs[0]?.punchedAt ?? null;
  const lastOut = punchLogs.length >= 2 ? punchLogs[punchLogs.length - 1]?.punchedAt ?? null : null;

  const totalOt =
    breakdown.ot15Minutes + breakdown.ot175Minutes + breakdown.ot20Minutes + breakdown.ot25Minutes;

  const status =
    punchLogs.length === 0
      ? isRestDay || isHoliday
        ? (('PRESENT' as any) as any)
        : "ABSENT"
      : totalOt > 0
      ? "OVERTIME"
      : "PRESENT";

  const record = await prisma.attendanceRecord.upsert({
    where: {
      employeeId_workDate: {
        employeeId,
        workDate: dayStart,
      },
    },
    update: {
      firstIn,
      lastOut,
      workedMinutes: breakdown.workedMinutes,
      otDay150Minutes: breakdown.ot15Minutes,
      otNight175Mins: breakdown.ot175Minutes,
      otRestDay200Mins: breakdown.ot20Minutes,
      otHoliday250Mins: breakdown.ot25Minutes,
      status,
    },
    create: {
      employeeId,
      workDate: dayStart,
      firstIn,
      lastOut,
      workedMinutes: breakdown.workedMinutes,
      lateMinutes: 0,
      otDay150Minutes: breakdown.ot15Minutes,
      otNight175Mins: breakdown.ot175Minutes,
      otRestDay200Mins: breakdown.ot20Minutes,
      otHoliday250Mins: breakdown.ot25Minutes,
      status,
    },
    include: {
      employee: {
        select: {
          id: true,
          employeeCode: true,
          biometricUserId: true,
          firstName: true,
          lastName: true,
          jobTitle: true,
        },
      },
    },
  });

  return { record, breakdown };
}
