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
  overtimeEnabled: z.boolean().optional(),
});

const POLICY_SELECT = {
  id: true,
  name: true,
  enableServiceCharge: true,
  gracePeriodMinutes: true,
  deductLateMinutes: true,
  deductAbsentDays: true,
  overtimeEnabled: true,
} as const;

export async function GET() {
  try {
    const session = await requireSession();
    const org = await prisma.organization.findUnique({
      where: { id: session.organizationId },
      select: POLICY_SELECT,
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
        ...(parsed.gracePeriodMinutes !== undefined ? { gracePeriodMinutes: parsed.gracePeriodMinutes } : {}),
        ...(parsed.deductLateMinutes !== undefined ? { deductLateMinutes: parsed.deductLateMinutes } : {}),
        ...(parsed.deductAbsentDays !== undefined ? { deductAbsentDays: parsed.deductAbsentDays } : {}),
        ...(parsed.enableServiceCharge !== undefined ? { enableServiceCharge: parsed.enableServiceCharge } : {}),
        ...(parsed.overtimeEnabled !== undefined ? { overtimeEnabled: parsed.overtimeEnabled } : {}),
      },
      select: POLICY_SELECT,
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
        `Grace: ${updated.gracePeriodMinutes}m | Deduct late: ${updated.deductLateMinutes ? "YES" : "NO"}` +
        ` | Deduct absent: ${updated.deductAbsentDays ? "YES" : "NO"} | Overtime paid: ${updated.overtimeEnabled ? "YES" : "NO"}`,
    });

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
