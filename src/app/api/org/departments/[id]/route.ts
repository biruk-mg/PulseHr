import { prisma } from "@/server/db/prisma";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { DomainError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const { id } = await context.params;

    const existing = await prisma.department.findFirst({
      where: { id, organizationId: String(session.organizationId) },
    });
    if (!existing) {
      throw new DomainError("Department not found.", "404");
    }

    await prisma.department.delete({ where: { id: String(existing.id) } });

    await recordAuditLog({
      organizationId: String(session.organizationId),
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "DEPARTMENT_DELETED",
      entityType: "Department",
      entityId: existing.id,
      details: "Deleted department '" + existing.name + "'",
    });

    return ok({ deletedId: existing.id });
  } catch (error) {
    return handleApiError(error);
  }
}
