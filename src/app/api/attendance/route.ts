import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import { recomputeOrganizationDay } from "@/server/modules/attendance/recompute-day";
import { isValidYmd, toEatYmd } from "@/server/shared/eat-time";
import { DomainError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

function parseInstant(value: string): Date {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new DomainError("Invalid work date.", "VALIDATION_ERROR", 422);
  return d;
}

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
    // Accept either YYYY-MM-DD or a full ISO timestamp; the EAT calendar date of it is used.
    const ymd = workDate
      ? /^\d{4}-\d{2}-\d{2}$/.test(workDate)
        ? workDate
        : toEatYmd(parseInstant(workDate))
      : toEatYmd(new Date());
    if (!isValidYmd(ymd)) throw new DomainError("Invalid work date.", "VALIDATION_ERROR", 422);

    const summary = await recomputeOrganizationDay({
      organizationId: session.organizationId,
      workDateYmd: ymd,
      employeeId,
    });
    const updated = summary.records;

    return ok({ recomputedCount: updated.length, records: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
