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

    const existing = await prisma.shiftTemplate.findFirst({
      where: { id, organizationId: String(session.organizationId) },
    });
    if (!existing) {
      throw new DomainError("Shift schedule not found.", "404");
    }

    await prisma.shiftTemplate.delete({ where: { id: String(existing.id) } });

    await recordAuditLog({
      organizationId: String(session.organizationId),
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "SHIFT_DELETED",
      entityType: "ShiftTemplate",
      entityId: existing.id,
      details: "Deleted shift '" + existing.name + "'",
    });

    return ok({ deletedId: existing.id });
  } catch (error) {
    return handleApiError(error);
  }
}
