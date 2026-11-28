import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { periodBounds } from "@/server/modules/payroll/run-payroll";
import { DomainError, NotFoundError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  /** Finalize even though attendance exceptions (missing OUT punches) remain. */
  acknowledgeExceptions: z.boolean().optional().default(false),
});

/**
 * Locks a calculated payroll run: its payslips become the permanent record, the run can no
 * longer be recalculated, and the month's attendance records are locked against changes.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const { id } = await context.params;
    const { acknowledgeExceptions } = bodySchema.parse(await request.json().catch(() => ({})));

    const run = await prisma.payrollRun.findFirst({ where: { id, organizationId: session.organizationId } });
    if (!run) throw new NotFoundError("Payroll run");
    if (run.status === "FINALIZED") throw new DomainError("This payroll run is already finalized.", "RUN_FINALIZED", 409);
    if (run.status !== "CALCULATED") {
      throw new DomainError("Calculate the payroll run before finalizing it.", "RUN_NOT_CALCULATED", 409);
    }

    const { start, end } = periodBounds(run.periodMonth);
    const attendanceScope = {
      employee: { organizationId: session.organizationId },
      workDate: { gte: start, lte: end },
    };

    // Attendance edited after the run was calculated means the payslips are stale.
    const changedSince = await prisma.attendanceRecord.count({
      where: { ...attendanceScope, isLocked: false, updatedAt: { gt: run.updatedAt } },
    });
    if (changedSince > 0) {
      throw new DomainError(
        `${changedSince} attendance record(s) changed after this run was calculated. Recalculate the run, then finalize.`,
        "RUN_STALE",
        409
      );
    }

    const exceptions = await prisma.attendanceRecord.count({
      where: { ...attendanceScope, status: "MISSING_OUT_PUNCH" },
    });
    if (exceptions > 0 && !acknowledgeExceptions) {
      throw new DomainError(
        `${exceptions} attendance record(s) still have a missing OUT punch. Fix them (Attendance > add the missing punch) and recalculate, or finalize anyway by confirming the exceptions.`,
        "UNRESOLVED_EXCEPTIONS",
        409
      );
    }

    const finalized = await prisma.$transaction(async (tx) => {
      await tx.attendanceRecord.updateMany({ where: attendanceScope, data: { isLocked: true } });
      return tx.payrollRun.update({
        where: { id: run.id },
        data: { status: "FINALIZED", finalizedAt: new Date(), finalizedById: session.userId },
      });
    });

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "PAYROLL_FINALIZED",
      entityType: "PayrollRun",
      entityId: run.id,
      details: `${run.periodMonth} finalized. Net ETB ${run.totalNetEtb}.${exceptions > 0 ? ` Finalized with ${exceptions} acknowledged attendance exception(s).` : ""}`,
    });

    return ok({ id: finalized.id, status: finalized.status, finalizedAt: finalized.finalizedAt, exceptions });
  } catch (error) {
    return handleApiError(error);
  }
}
