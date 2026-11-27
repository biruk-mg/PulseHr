import { prisma } from "@/server/db/prisma";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const logs = await prisma.auditLog.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { createdAt: "desc" },
      take: 60,
    });
    return ok(logs);
  } catch (error) {
    return handleApiError(error);
  }
}
