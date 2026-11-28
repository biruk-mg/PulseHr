import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { PulseHrShell } from "@/components/PulseHrShell";
import { PayrollConsole } from "@/components/PayrollConsole";

export const dynamic = "force-dynamic";

export default async function PayrollPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const isFinanceRole = session.role === "SUPER_ADMIN" || session.role === "HR_MANAGER";

  const [org, headcount, attendanceCount, runs] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.employee.count({ where: { organizationId: session.organizationId } }),
    prisma.attendanceRecord.count({
      where: { employee: { organizationId: session.organizationId } },
    }),
    prisma.payrollRun.findMany({
      where: {
        organizationId: session.organizationId,
        // Staff only see finalized runs; drafts are for HR to check first.
        ...(isFinanceRole ? {} : { status: "FINALIZED" }),
      },
      include: {
        payslips: {
          include: {
            employee: {
              select: {
                employeeCode: true,
                firstName: true,
                lastName: true,
                jobTitle: true,
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { periodMonth: "desc" },
    }),
  ]);

  const serializedRuns = runs.map((run) => ({
    id: run.id,
    periodMonth: run.periodMonth,
    status: run.status,
    finalizedAt: run.finalizedAt ? run.finalizedAt.toISOString() : null,
    rulesVersion: run.rulesVersion,
    serviceChargePoolEtb: run.serviceChargePoolEtb,
    totalGrossEtb: run.totalGrossEtb,
    totalTaxEtb: run.totalTaxEtb,
    totalEmployeePensionEtb: run.totalEmployeePensionEtb,
    totalEmployerPensionEtb: run.totalEmployerPensionEtb,
    totalNetEtb: run.totalNetEtb,
    payslips: (isFinanceRole
      ? run.payslips
      : run.payslips.filter((p) => p.employeeId === session.userId)
    ).map((p) => ({
      id: p.id,
      employeeId: p.employeeId,
      baseSalaryEtb: p.baseSalaryEtb,
      overtimePayEtb: p.overtimePayEtb,
      serviceChargePayEtb: p.serviceChargePayEtb,
      allowancesEtb: p.allowancesEtb,
      lateMinutesCount: p.lateMinutesCount,
      absentDaysCount: p.absentDaysCount,
      lateDeductionEtb: p.lateDeductionEtb,
      absenceDeductionEtb: p.absenceDeductionEtb,
      grossPayEtb: p.grossPayEtb,
      taxableIncomeEtb: p.taxableIncomeEtb,
      incomeTaxEtb: p.incomeTaxEtb,
      employeePensionEtb: p.employeePensionEtb,
      employerPensionEtb: p.employerPensionEtb,
      netPayEtb: p.netPayEtb,
      employee: p.employee,
    })),
  }));

  return (
    <PulseHrShell
      fullName={String(session.fullName ?? "User")}
      role={String(session.role ?? "HR_MANAGER")}
      orgName={String(org?.name ?? "Organization")}
      headcount={Number(headcount ?? 0)}
      attendanceCount={Number(attendanceCount ?? 0)}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Ethiopian Payroll, PAYE Tax, Pension & Service Charge Engine
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Progressive ETB income tax, 7% employee / 11% employer pension, overtime payouts & hospitality service charge points
          </p>
        </div>

        <PayrollConsole role={session.role} runs={serializedRuns} />
      </div>
    </PulseHrShell>
  );
}
