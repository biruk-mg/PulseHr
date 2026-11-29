import { prisma } from "@/server/db/prisma";
import { eatDayStart, monthRangeYmd, addDaysYmd, ymdToDbDate } from "@/server/shared/eat-time";
import type { ReadinessInput } from "./readiness";

const RECENT_MS = 48 * 60 * 60 * 1000;

export async function gatherReadiness(organizationId: string, periodMonth: string): Promise<ReadinessInput> {
  const { start, end } = monthRangeYmd(periodMonth);
  const active = { organizationId, status: { in: ["ACTIVE", "ONBOARDING"] as ("ACTIVE" | "ONBOARDING")[] } };
  const since = new Date(Date.now() - RECENT_MS);

  const [branchCount, shiftCount, activeEmployees, noBio, noSalary, noSchedule, unmatched, devices, missingOut, run] =
    await Promise.all([
      prisma.branch.count({ where: { organizationId } }),
      prisma.shiftTemplate.count({ where: { organizationId } }),
      prisma.employee.count({ where: active }),
      prisma.employee.count({ where: { ...active, OR: [{ biometricUserId: null }, { biometricUserId: "" }] } }),
      prisma.employee.count({ where: { ...active, baseSalaryEtb: { lte: 0 } } }),
      prisma.employee.count({ where: { ...active, weeklySchedules: { none: {} } } }),
      prisma.biometricPunchLog.count({
        where: {
          employeeId: null,
          device: { organizationId },
          punchedAt: { gte: eatDayStart(start), lt: eatDayStart(addDaysYmd(end, 1)) },
        },
      }),
      prisma.biometricDevice.findMany({
        where: { organizationId, NOT: { serialNumber: { startsWith: "MANUAL-" } } },
        select: { lastHeartbeat: true },
      }),
      prisma.attendanceRecord.count({
        where: {
          employee: { organizationId },
          status: "MISSING_OUT_PUNCH",
          workDate: { gte: ymdToDbDate(start), lte: ymdToDbDate(end) },
        },
      }),
      prisma.payrollRun.findUnique({
        where: { organizationId_periodMonth: { organizationId, periodMonth } },
        select: { status: true },
      }),
    ]);

  const status = run?.status;
  return {
    periodMonth,
    branchCount,
    shiftCount,
    activeEmployees,
    missingBiometricId: noBio,
    missingSalary: noSalary,
    missingSchedule: noSchedule,
    unmatchedPunches: unmatched,
    deviceCount: devices.length,
    devicesSeenRecently: devices.filter((d) => d.lastHeartbeat && d.lastHeartbeat >= since).length,
    missingOutPunches: missingOut,
    payrollStatus: status === "FINALIZED" ? "FINALIZED" : status === "DRAFT" ? "DRAFT" : run ? "CALCULATED" : null,
  };
}
