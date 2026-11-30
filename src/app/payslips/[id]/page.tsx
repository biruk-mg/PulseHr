import { notFound, redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { PrintButton } from "@/components/PrintButton";

export const dynamic = "force-dynamic";

function etb(amount: number): string {
  return Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function Row({ label, value, bold, note }: { label: string; value: string; bold?: boolean; note?: string }) {
  return (
    <tr className="border-b border-gray-100">
      <td className={"py-1.5 pr-4 " + (bold ? "font-semibold" : "")}>
        {label}
        {note ? <span className="block text-[10px] text-gray-500 font-normal">{note}</span> : null}
      </td>
      <td className={"py-1.5 text-right tabular-nums " + (bold ? "font-semibold" : "")}>{value}</td>
    </tr>
  );
}

export default async function PayslipPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  const { id } = await params;

  const slip = await prisma.payslip.findFirst({
    where: { id, payrollRun: { organizationId: session.organizationId } },
    include: {
      payrollRun: { include: { organization: { select: { name: true } } } },
      employee: { include: { branch: { select: { name: true } }, department: { select: { name: true } } } },
    },
  });
  if (!slip) notFound();

  const isFinance = session.role === "SUPER_ADMIN" || session.role === "HR_MANAGER";
  // Staff may open only their own payslip, and only once the run is final.
  if (!isFinance && (slip.employeeId !== session.userId || slip.payrollRun.status !== "FINALIZED")) notFound();

  const run = slip.payrollRun;
  const emp = slip.employee;
  const isFinal = run.status === "FINALIZED";
  const attendanceCuts = slip.absenceDeductionEtb + slip.lateDeductionEtb;
  const totalDeductions = attendanceCuts + slip.incomeTaxEtb + slip.employeePensionEtb;

  return (
    <main className="min-h-screen bg-gray-100 print:bg-white p-6 print:p-0">
      <div className="max-w-2xl mx-auto mb-3 flex items-center justify-between print:hidden">
        <a href="/payroll" className="text-xs font-semibold text-brand-plum hover:underline">
          Back to payroll
        </a>
        <PrintButton />
      </div>

      <article className="relative max-w-2xl mx-auto bg-white border border-gray-200 print:border-0 rounded-xl print:rounded-none p-8 text-sm text-gray-900">
        {!isFinal && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
            <span className="text-6xl font-black tracking-widest text-gray-200 -rotate-12 select-none">DRAFT</span>
          </div>
        )}

        <header className="flex items-start justify-between border-b border-gray-300 pb-4 mb-4">
          <div>
            <h1 className="text-lg font-bold">{run.organization.name}</h1>
            <p className="text-xs text-gray-600">Payslip for {run.periodMonth}</p>
          </div>
          <div className="text-right text-xs text-gray-600">
            <div>{isFinal ? "Final" : "Draft - not final"}</div>
            {run.finalizedAt ? <div>Finalized {run.finalizedAt.toISOString().slice(0, 10)}</div> : null}
          </div>
        </header>

        <section className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs mb-5">
          <div>
            <span className="text-gray-500">Employee: </span>
            <span className="font-semibold">
              {emp.firstName} {emp.lastName}
            </span>
          </div>
          <div>
            <span className="text-gray-500">Code: </span>
            {emp.employeeCode}
          </div>
          <div>
            <span className="text-gray-500">Job title: </span>
            {emp.jobTitle}
          </div>
          <div>
            <span className="text-gray-500">Branch: </span>
            {emp.branch?.name ?? "-"}
          </div>
          <div>
            <span className="text-gray-500">Department: </span>
            {emp.department?.name ?? "-"}
          </div>
        </section>

        <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500 mb-1">Earnings (ETB)</h2>
        <table className="w-full mb-5">
          <tbody>
            <Row label="Basic salary" value={etb(slip.baseSalaryEtb)} />
            <Row label="Allowances" value={etb(slip.allowancesEtb)} />
            {slip.overtimePayEtb > 0 && <Row label="Overtime" value={etb(slip.overtimePayEtb)} />}
            <Row label="Service charge" value={etb(slip.serviceChargePayEtb)} />
            <Row label="Gross pay" value={etb(slip.grossPayEtb)} bold />
          </tbody>
        </table>

        <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500 mb-1">Deductions (ETB)</h2>
        <table className="w-full mb-5">
          <tbody>
            <Row
              label="Absence"
              value={etb(slip.absenceDeductionEtb)}
              note={`${slip.absentDaysCount} absent day(s)`}
            />
            <Row label="Late arrival" value={etb(slip.lateDeductionEtb)} note={`${slip.lateMinutesCount} late minute(s)`} />
            <Row label="Income tax" value={etb(slip.incomeTaxEtb)} note={`Taxable income ${etb(slip.taxableIncomeEtb)}`} />
            <Row label="Employee pension (7%)" value={etb(slip.employeePensionEtb)} />
            <Row label="Total deductions" value={etb(totalDeductions)} bold />
          </tbody>
        </table>

        <div className="flex items-center justify-between rounded-lg bg-gray-50 border border-gray-200 px-4 py-3">
          <span className="font-bold">Net pay</span>
          <span className="text-lg font-bold tabular-nums">ETB {etb(slip.netPayEtb)}</span>
        </div>

        <p className="mt-4 text-[10px] text-gray-500">
          Employer pension contribution (11%): ETB {etb(slip.employerPensionEtb)}. Calculated under rules{" "}
          {run.rulesVersion ?? "n/a"}. Late and absence amounts apply only where the company policy deducts them.
        </p>
      </article>
    </main>
  );
}
