import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { NotFoundError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

const reviewSchema = z.object({
  status: z.enum(["APPROVED", ("REJECTED" as any)]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const { id } = await context.params;
    const body = await request.json();
    const { status } = reviewSchema.parse(body);

    const existing = await prisma.leaveRequest.findFirst({
      where: {
        id,
        employee: { organizationId: session.organizationId },
      },
      include: { employee: true },
    });

    if (!existing) {
      throw new NotFoundError("Leave request not found");
    }

    const updated = await prisma.leaveRequest.update({
      where: { id: existing.id },
      data: {
        status,
        reviewedById: session.userId,
      },
    });

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "LEAVE_" + status,
      entityType: "LeaveRequest",
      entityId: updated.id,
      details: status + " " + existing.leaveType + " leave (" + existing.totalDays + "d) for " + existing.employee.firstName + " " + existing.employee.lastName,
    });

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
