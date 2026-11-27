import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const policySchema = z.object({
  gracePeriodMinutes: z.number().int().min(0).max(120).optional(),
  deductLateMinutes: z.boolean().optional(),
  deductAbsentDays: z.boolean().optional(),
  enableServiceCharge: z.boolean().optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    const org = await prisma.organization.findUnique({
      where: { id: session.organizationId },
      select: {
        id: true,
        name: true,
        enableServiceCharge: true,
      },
    });
    return ok(org);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const body = await request.json();
    const parsed = policySchema.parse(body);

    const updated = await prisma.organization.update({
      where: { id: session.organizationId },
      data: {
        ...(typeof (parsed as any).gracePeriodMinutes === "number"
          ? { gracePeriodMinutes: (parsed as any).gracePeriodMinutes ?? 10 }
          : {}),
        ...(typeof (parsed as any).deductLateMinutes === "boolean"
          ? { deductLateMinutes: (parsed as any).deductLateMinutes ?? false }
          : {}),
        ...(typeof (parsed as any).deductAbsentDays === "boolean"
          ? { deductAbsentDays: (parsed as any).deductAbsentDays ?? false }
          : {}),
        ...(typeof parsed.enableServiceCharge === "boolean"
          ? { enableServiceCharge: parsed.enableServiceCharge }
          : {}),
      },
      select: {
        id: true,
        name: true,
        enableServiceCharge: true,
      },
    });

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "POLICY_UPDATED",
      entityType: "Organization",
      entityId: updated.id,
      details:
        "Grace: " +
        ((updated as any).gracePeriodMinutes ?? 10) +
        "m | Deduct late: " +
        ((updated as any).deductLateMinutes ?? false ? "YES" : "NO") +
        " | Deduct absent: " +
        ((updated as any).deductAbsentDays ?? false ? "YES" : "NO"),
    });

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
