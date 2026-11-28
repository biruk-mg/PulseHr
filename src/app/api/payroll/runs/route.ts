import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { calculatePayrollRun, PAYSLIP_EMPLOYEE_SELECT } from "@/server/modules/payroll/run-payroll";
import { todayEatYmd } from "@/server/shared/eat-time";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const createRunSchema = z.object({
  periodMonth: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM format, e.g. 2026-11")
    .default(() => todayEatYmd().slice(0, 7)),
  serviceChargePoolEtb: z.coerce.number().min(0).default(0),
});

export async function GET() {
  try {
    const session = await requireSession();
    const isFinanceRole = session.role === "SUPER_ADMIN" || session.role === "HR_MANAGER";

    const runs = await prisma.payrollRun.findMany({
      where: {
        organizationId: session.organizationId,
        // Staff only ever see finalized runs, and only their own payslip.
        ...(isFinanceRole ? {} : { status: "FINALIZED" }),
      },
      include: {
        payslips: {
          where: isFinanceRole ? {} : { employeeId: session.userId },
          include: { employee: { select: PAYSLIP_EMPLOYEE_SELECT } },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { periodMonth: "desc" },
    });

    return ok(runs);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const body = await request.json().catch(() => ({}));
    const { periodMonth, serviceChargePoolEtb } = createRunSchema.parse(body);

    const { run, warnings } = await calculatePayrollRun({
      organizationId: session.organizationId,
      periodMonth,
      serviceChargePoolEtb,
    });

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "PAYROLL_CALCULATED",
      entityType: "PayrollRun",
      entityId: run.id,
      details: `${periodMonth}: ${run.payslips.length} payslips, net ETB ${run.totalNetEtb}, rules ${run.rulesVersion}, ${warnings.length} warning(s)`,
    });

    return ok({ ...run, warnings }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
