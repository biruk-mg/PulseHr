import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { Navbar } from "@/components/Navbar";
import { PayrollConsole } from "@/components/PayrollConsole";

export const dynamic = "force-dynamic";

export default async function PayrollPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const isFinanceRole = session.role === "SUPER_ADMIN" || session.role === "HR_MANAGER";

  const [org, runs] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.payrollRun.findMany({
      where: { organizationId: session.organizationId },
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
    <div className="min-h-screen bg-brand-canvas">
      <Navbar
        fullName={session.fullName}
        role={session.role}
        orgName={org?.name ?? "Organization"}
      />

      <main className="p-8 max-w-6xl mx-auto space-y-6">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-plum hover:underline mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Workforce & Shift Directory
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">
            Ethiopian Payroll, PAYE Tax, Pension & Service Charge Engine
          </h1>
          <p className="text-sm text-gray-600">
            Progressive ETB income tax, 7% employee / 11% employer pension, overtime payouts & hospitality service charge points
          </p>
        </div>

        <PayrollConsole role={session.role} runs={serializedRuns} />
      </main>
    </div>
  );
}
