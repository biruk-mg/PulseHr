import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { periodBounds } from "@/server/modules/payroll/run-payroll";
import { DomainError, NotFoundError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ reason: z.string().trim().min(5, "Give a reason of at least 5 characters").max(300) });

/** Super admin only: reopens a finalized run for correction. The reason is audited. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireMinRole("SUPER_ADMIN");
    const { id } = await context.params;
    const { reason } = bodySchema.parse(await request.json().catch(() => ({})));

    const run = await prisma.payrollRun.findFirst({ where: { id, organizationId: session.organizationId } });
    if (!run) throw new NotFoundError("Payroll run");
    if (run.status !== "FINALIZED") throw new DomainError("Only a finalized run can be reopened.", "RUN_NOT_FINAL", 409);

    const { start, end } = periodBounds(run.periodMonth);
    await prisma.$transaction(async (tx) => {
      await tx.attendanceRecord.updateMany({
        where: { employee: { organizationId: session.organizationId }, workDate: { gte: start, lte: end } },
        data: { isLocked: false },
      });
      await tx.payrollRun.update({
        where: { id: run.id },
        data: { status: "CALCULATED", finalizedAt: null, finalizedById: null },
      });
    });

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "PAYROLL_REOPENED",
      entityType: "PayrollRun",
      entityId: run.id,
      details: `${run.periodMonth} reopened: ${reason}`,
    });

    return ok({ id: run.id, status: "CALCULATED" });
  } catch (error) {
    return handleApiError(error);
  }
}
