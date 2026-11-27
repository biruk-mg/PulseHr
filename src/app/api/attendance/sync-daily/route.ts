import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { handleApiError, ok } from "@/server/shared/http";

const syncSchema = z.object({
  date: z.string().optional(),
});

function parseTimeToMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null;
  const parts = hhmm.split(":");
  if (parts.length < 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

const DAY_NAMES = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const body = await request.json().catch(() => ({}));
    const { date } = syncSchema.parse(body);

    const targetDateStr = (date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const workDate = new Date(targetDateStr + "T00:00:00.000Z");
    const dayName = DAY_NAMES[workDate.getUTCDay()];

    const [org, employees, approvedLeaves] = await Promise.all([
      prisma.organization.findUnique({ where: { id: session.organizationId } }),
      prisma.employee.findMany({
        where: { organizationId: session.organizationId, status: "ACTIVE" },
        include: {
          weeklySchedules: {
            include: { shiftTemplate: true },
          },
        },
      }),
      prisma.leaveRequest.findMany({
        where: {
          employee: { organizationId: session.organizationId },
          status: "APPROVED",
          startDate: { lte: workDate },
          endDate: { gte: workDate },
        },
      }),
    ]);

    const grace = (org as any)?.gracePeriodMinutes ?? 10;
    const onLeaveIds = new Set(approvedLeaves.map((l) => l.employeeId));

    let lateUpdated = 0;
    let markedAbsent = 0;

    for (const emp of employees) {
      const sched = emp.weeklySchedules.find((s) => s.dayOfWeek === dayName);
      const isRestDay = sched?.isWeeklyRestDay ?? false;
      const shiftStartMins = parseTimeToMinutes((sched?.shiftTemplate as any)?.startTime);

      const existing = await prisma.attendanceRecord.findUnique({
        where: { employeeId_workDate: { employeeId: emp.id, workDate } },
      });

      if (existing?.firstIn) {
        let computedLate = 0;
        if (shiftStartMins !== null && !isRestDay) {
          const d = new Date(existing.firstIn);
          const eatMinutes = (d.getUTCHours() * 60 + d.getUTCMinutes() + 180) % (24 * 60);
          const diff = eatMinutes - shiftStartMins - grace;
          if (diff > 0) computedLate = diff;
        }
        await prisma.attendanceRecord.update({
          where: { id: existing.id },
          data: {
            lateMinutes: computedLate,
            status: computedLate > 0 ? "LATE" : existing.status === "ABSENT" ? "PRESENT" : existing.status,
          },
        });
        if (computedLate > 0) lateUpdated += 1;
      } else if (!isRestDay && !onLeaveIds.has(emp.id)) {
        await prisma.attendanceRecord.upsert({
          where: { employeeId_workDate: { employeeId: emp.id, workDate } },
          update: {
            workedMinutes: 0,
            lateMinutes: 0,
            status: "ABSENT",
          },
          create: {
            employeeId: emp.id,
            workDate,
            workedMinutes: 0,
            lateMinutes: 0,
            status: "ABSENT",
          },
        });
        markedAbsent += 1;
      }
    }

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "ATTENDANCE_LATE_ABSENT_SYNCED",
      entityType: "AttendanceRecord",
      details:
        "Date " +
        targetDateStr +
        " • " +
        lateUpdated +
        " late records evaluated (grace " +
        grace +
        "m) • " +
        markedAbsent +
        " absent days recorded",
    });

    return ok({ date: targetDateStr, lateUpdated, markedAbsent });
  } catch (error) {
    return handleApiError(error);
  }
}
