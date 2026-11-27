import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import { recomputeEmployeeDayAttendance } from "@/server/modules/attendance/recompute-day";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const recomputeSchema = z.object({
  employeeId: z.string().optional(),
  workDate: z.string().optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    const isManager = ["SUPER_ADMIN", "HR_MANAGER", "BRANCH_MANAGER", "DEPARTMENT_MANAGER"].includes(
      session.role
    );

    const records = await prisma.attendanceRecord.findMany({
      where: isManager
        ? { employee: { organizationId: session.organizationId } }
        : { employeeId: session.userId },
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
      orderBy: [{ workDate: "desc" }, { updatedAt: "desc" }],
      take: 50,
    });

    return ok(records);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const body = await request.json().catch(() => ({}));
    const { employeeId, workDate } = recomputeSchema.parse(body);
    const targetDate = workDate ? new Date(workDate) : new Date();

    const employees = employeeId
      ? await prisma.employee.findMany({ where: { id: employeeId, organizationId: session.organizationId } })
      : await prisma.employee.findMany({ where: { organizationId: session.organizationId } });

    const updated = [];
    for (const emp of employees) {
      const res = await recomputeEmployeeDayAttendance({
        organizationId: session.organizationId,
        employeeId: emp.id,
        workDate: targetDate,
      });
      if (res?.record) updated.push(res.record);
    }

    return ok({ recomputedCount: updated.length, records: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
