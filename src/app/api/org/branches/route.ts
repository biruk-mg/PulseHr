import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const createBranchSchema = z.object({
  name: z.string().min(2).max(120),
  location: z.string().max(200).optional(),
  address: z.string().max(200).optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    const [branches, departments] = await Promise.all([
      prisma.branch.findMany({
        where: { organizationId: session.organizationId },
        include: {
          _count: { select: { employees: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.department.findMany({
        where: { organizationId: session.organizationId },
        orderBy: { name: "asc" },
      }),
    ]);

    const enriched = branches.map((b) => ({
      ...b,
      address: b.location,
      departments: departments.filter((d) => d.branchId === b.id),
    }));

    return ok(enriched);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const body = await request.json();
    const parsed = createBranchSchema.parse(body);

    const loc = (parsed.location ?? parsed.address)?.trim() || null;

    const branch = await prisma.branch.create({
      data: {
        organizationId: session.organizationId,
        name: parsed.name.trim(),
        location: loc,
      },
    });

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "BRANCH_CREATED",
      entityType: "Branch",
      entityId: branch.id,
      details: "Created location/unit: " + branch.name + (loc ? " (" + loc + ")" : ""),
    });

    return ok({ ...branch, address: branch.location }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
