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
    const session = await requireMinRole("SUPER_ADMIN");
    const { id } = await context.params;

    if (id === session.organizationId) {
      throw new DomainError("You cannot delete your currently active workspace.", "400");
    }

    const existing = await prisma.organization.findUnique({ where: { id } });
    if (!existing) {
      throw new DomainError("Company workspace not found.", "404");
    }

    await prisma.organization.delete({ where: { id: String(existing.id) } });

    await recordAuditLog({
      organizationId: String(session.organizationId),
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "CLIENT_ORGANIZATION_DELETED",
      entityType: "Organization",
      entityId: existing.id,
      details: "Deleted company workspace '" + existing.name + "' (" + existing.slug + ")",
    });

    return ok({ deletedId: existing.id });
  } catch (error) {
    return handleApiError(error);
  }
}
