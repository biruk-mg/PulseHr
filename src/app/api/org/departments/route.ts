import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { DomainError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const createDepartmentSchema = z.object({
  branchId: z.string().min(1, "Please choose a location or branch"),
  name: z.string().min(2).max(120),
});

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get("branchId") || undefined;

    const departments = await prisma.department.findMany({
      where: {
        organizationId: String(session.organizationId),
        ...(branchId ? { branchId } : {}),
      },
      include: {
        branch: { select: { id: true, name: true } },
        _count: { select: { employees: true } },
      },
      orderBy: { name: "asc" },
    });
    return ok(departments);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const body = await request.json();
    const parsed = createDepartmentSchema.parse(body);

    const branch = await prisma.branch.findFirst({
      where: { id: parsed.branchId, organizationId: String(session.organizationId) },
    });
    if (!branch) {
      throw new DomainError("Selected location or branch not found.", "404");
    }

    const existingInBranch = await prisma.department.findFirst({
      where: {
        organizationId: String(session.organizationId),
        branchId: branch.id,
        name: { equals: parsed.name.trim(), mode: "insensitive" },
      },
    });

    if (existingInBranch) {
      return ok(existingInBranch, 200);
    }

    const department = await prisma.department.create({
      data: {
        organizationId: String(session.organizationId),
        branchId: branch.id,
        name: parsed.name.trim(),
      },
      include: {
        branch: { select: { id: true, name: true } },
      },
    });

    await recordAuditLog({
      organizationId: String(session.organizationId),
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "DEPARTMENT_CREATED",
      entityType: "Department",
      entityId: department.id,
      details: "Created department '" + department.name + "' under branch " + branch.name,
    });

    return ok(department, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
