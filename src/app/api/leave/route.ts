import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireSession } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const createLeaveSchema = z.object({
  employeeId: z.string().optional(),
  leaveType: z.enum(["ANNUAL", "SICK", "MATERNITY", "PATERNITY", "UNPAID"]).default("ANNUAL"),
  startDate: z.string().min(4),
  endDate: z.string().min(4),
  reason: z.string().max(400).optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    const isManager = ["SUPER_ADMIN", "HR_MANAGER", "BRANCH_MANAGER", "DEPARTMENT_MANAGER"].includes(
      session.role
    );

    const requests = await prisma.leaveRequest.findMany({
      where: isManager
        ? { employee: { organizationId: session.organizationId } }
        : { employeeId: session.userId },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            jobTitle: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return ok(requests);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = await request.json();
    const parsed = createLeaveSchema.parse(body);

    const isManager = ["SUPER_ADMIN", "HR_MANAGER", "BRANCH_MANAGER", "DEPARTMENT_MANAGER"].includes(
      session.role
    );
    const targetEmployeeId = isManager && parsed.employeeId ? parsed.employeeId : session.userId;

    const start = new Date(parsed.startDate);
    const end = new Date(parsed.endDate);
    const diffMs = Math.max(0, end.getTime() - start.getTime());
    const totalDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1);

    const created = await prisma.leaveRequest.create({
      data: {
        employeeId: targetEmployeeId,
        leaveType: parsed.leaveType,
        startDate: start,
        endDate: end,
        totalDays,
        reason: parsed.reason?.trim() || null,
        status: "PENDING",
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            jobTitle: true,
          },
        },
      },
    });

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "LEAVE_REQUESTED",
      entityType: "LeaveRequest",
      entityId: created.id,
      details: parsed.leaveType + " leave (" + totalDays + "d) for " + created.employee.firstName + " " + created.employee.lastName,
    });

    return ok({ ...created, daysCount: created.totalDays }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
