import { prisma } from "@/server/db/prisma";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireMinRole("SUPER_ADMIN");
    const orgs = await prisma.organization.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: {
            employees: true,
            branches: true,
            departments: true,
          },
        },
      },
    });
    return ok(orgs);
  } catch (error) {
    return handleApiError(error);
  }
}
