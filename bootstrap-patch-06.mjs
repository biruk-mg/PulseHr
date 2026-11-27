import fs from "node:fs";
import path from "node:path";

const pkgPath = path.join(process.cwd(), "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
pkg.version = "0.6.0";
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");
console.log("✔ Updated package.json to v0.6.0");

const files = {
  "src/server/modules/payroll/ethiopian-tax.ts": `export interface OvertimeMinutesInput {
  otDay150Minutes: number;
  otNight175Mins: number;
  otRestDay200Mins: number;
  otHoliday250Mins: number;
}

export interface EmployeePayrollInput {
  employeeId: string;
  baseSalaryEtb: number;
  transportAllowanceEtb: number;
  housingAllowanceEtb?: number;
  otherAllowancesEtb?: number;
  serviceChargePoints: number;
  overtime: OvertimeMinutesInput;
  serviceChargeShareEtb: number;
}

export interface EmployeePayrollBreakdown {
  employeeId: string;
  baseSalaryEtb: number;
  overtimePayEtb: number;
  serviceChargePayEtb: number;
  taxableAllowancesEtb: number;
  nonTaxableAllowancesEtb: number;
  grossPayEtb: number;
  taxableIncomeEtb: number;
  incomeTaxEtb: number;
  employeePensionEtb: number;
  employerPensionEtb: number;
  totalDeductionsEtb: number;
  netPayEtb: number;
}

/**
 * Progressive Ethiopian employment income tax brackets (monthly ETB).
 * Standard monthly brackets:
 * 0 - 600: 0%
 * 601 - 1,650: 10% (deduction 60)
 * 1,651 - 3,200: 15% (deduction 142.50)
 * 3,201 - 5,250: 20% (deduction 302.50)
 * 5,251 - 7,800: 25% (deduction 565)
 * 7,801 - 10,900: 30% (deduction 955)
 * Above 10,900: 35% (deduction 1,500)
 */
export function calculateEthiopianIncomeTax(taxableMonthlyIncomeEtb: number): number {
  const income = Math.max(0, taxableMonthlyIncomeEtb);
  if (income <= 600) return 0;
  if (income <= 1650) return round2(income * 0.1 - 60);
  if (income <= 3200) return round2(income * 0.15 - 142.5);
  if (income <= 5250) return round2(income * 0.2 - 302.5);
  if (income <= 7800) return round2(income * 0.25 - 565);
  if (income <= 10900) return round2(income * 0.3 - 955);
  return round2(income * 0.35 - 1500);
}

export function calculateOvertimePayEtb(baseSalaryEtb: number, ot: OvertimeMinutesInput): number {
  // Standard 22 working days * 8 hours = 176 regular monthly hours
  const hourlyRate = baseSalaryEtb / 176;
  const h150 = (ot.otDay150Minutes || 0) / 60;
  const h175 = (ot.otNight175Mins || 0) / 60;
  const h200 = (ot.otRestDay200Mins || 0) / 60;
  const h250 = (ot.otHoliday250Mins || 0) / 60;

  const totalOt =
    h150 * hourlyRate * 1.5 +
    h175 * hourlyRate * 1.75 +
    h200 * hourlyRate * 2.0 +
    h250 * hourlyRate * 2.5;

  return round2(totalOt);
}

export function calculateEmployeePayroll(input: EmployeePayrollInput): EmployeePayrollBreakdown {
  const baseSalaryEtb = Math.max(0, input.baseSalaryEtb);
  const overtimePayEtb = calculateOvertimePayEtb(baseSalaryEtb, input.overtime);
  const serviceChargePayEtb = round2(Math.max(0, input.serviceChargeShareEtb));

  // Transport allowance up to 1/4 of basic salary (capped at 2,200 ETB/mo) is commonly exempt;
  // excess transport + other cash allowances are treated as taxable.
  const rawTransport = Math.max(0, input.transportAllowanceEtb || 0);
  const exemptTransportCap = Math.min(baseSalaryEtb * 0.25, 2200);
  const nonTaxableAllowancesEtb = round2(Math.min(rawTransport, exemptTransportCap));
  const taxableAllowancesEtb = round2(
    Math.max(0, rawTransport - nonTaxableAllowancesEtb) +
      Math.max(0, input.housingAllowanceEtb || 0) +
      Math.max(0, input.otherAllowancesEtb || 0)
  );

  const grossPayEtb = round2(
    baseSalaryEtb + overtimePayEtb + serviceChargePayEtb + taxableAllowancesEtb + nonTaxableAllowancesEtb
  );

  // Pension contributions based on basic salary (7% employee, 11% employer)
  const employeePensionEtb = round2(baseSalaryEtb * 0.07);
  const employerPensionEtb = round2(baseSalaryEtb * 0.11);

  // Taxable employment income excludes exempt allowances
  const taxableIncomeEtb = round2(Math.max(0, grossPayEtb - nonTaxableAllowancesEtb));
  const incomeTaxEtb = calculateEthiopianIncomeTax(taxableIncomeEtb);

  const totalDeductionsEtb = round2(incomeTaxEtb + employeePensionEtb);
  const netPayEtb = round2(Math.max(0, grossPayEtb - totalDeductionsEtb));

  return {
    employeeId: input.employeeId,
    baseSalaryEtb: round2(baseSalaryEtb),
    overtimePayEtb,
    serviceChargePayEtb,
    taxableAllowancesEtb,
    nonTaxableAllowancesEtb,
    grossPayEtb,
    taxableIncomeEtb,
    incomeTaxEtb,
    employeePensionEtb,
    employerPensionEtb,
    totalDeductionsEtb,
    netPayEtb,
  };
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}
`,

  "src/app/api/payroll/runs/route.ts": `import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import {
  calculateEmployeePayroll,
  round2,
} from "@/server/modules/payroll/ethiopian-tax";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const createRunSchema = z.object({
  periodMonth: z
    .string()
    .regex(/^\\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM format, e.g. 2026-11")
    .default(() => new Date().toISOString().slice(0, 7)),
  serviceChargePoolEtb: z.coerce.number().min(0).default(0),
});

export async function GET() {
  try {
    const session = await requireSession();
    const runs = await prisma.payrollRun.findMany({
      where: { organizationId: session.organizationId },
      include: {
        payslips: {
          include: {
            employee: {
              select: {
                id: true,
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
    });

    const isFinanceRole = session.role === "SUPER_ADMIN" || session.role === "HR_MANAGER";
    const filtered = runs.map((run) => ({
      ...run,
      payslips: isFinanceRole
        ? run.payslips
        : run.payslips.filter((p) => p.employeeId === session.userId),
    }));

    return ok(filtered);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const body = await request.json().catch(() => ({}));
    const { periodMonth, serviceChargePoolEtb } = createRunSchema.parse(body);

    const [yearStr, monthStr] = periodMonth.split("-");
    const year = Number(yearStr);
    const monthIndex = Number(monthStr) - 1;
    const periodStart = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
    const periodEnd = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));

    const [employees, attendanceRows] = await Promise.all([
      prisma.employee.findMany({
        where: {
          organizationId: session.organizationId,
          status: { in: ["ACTIVE", "PROBATION"] },
        },
        orderBy: { employeeCode: "asc" },
      }),
      prisma.attendanceRecord.findMany({
        where: {
          employee: { organizationId: session.organizationId },
          workDate: { gte: periodStart, lte: periodEnd },
        },
      }),
    ]);

    const totalPoints = employees.reduce(
      (sum, emp) => sum + Math.max(0, emp.serviceChargePoints || 0),
      0
    );

    const otByEmployee = new Map<
      string,
      {
        otDay150Minutes: number;
        otNight175Mins: number;
        otRestDay200Mins: number;
        otHoliday250Mins: number;
      }
    >();

    for (const row of attendanceRows) {
      const prev = otByEmployee.get(row.employeeId) ?? {
        otDay150Minutes: 0,
        otNight175Mins: 0,
        otRestDay200Mins: 0,
        otHoliday250Mins: 0,
      };
      prev.otDay150Minutes += row.otDay150Minutes || 0;
      prev.otNight175Mins += row.otNight175Mins || 0;
      prev.otRestDay200Mins += row.otRestDay200Mins || 0;
      prev.otHoliday250Mins += row.otHoliday250Mins || 0;
      otByEmployee.set(row.employeeId, prev);
    }

    const breakdowns = employees.map((emp) => {
      const share =
        totalPoints > 0 && serviceChargePoolEtb > 0
          ? round2((serviceChargePoolEtb * (emp.serviceChargePoints || 0)) / totalPoints)
          : 0;

      const ot = otByEmployee.get(emp.id) ?? {
        otDay150Minutes: 0,
        otNight175Mins: 0,
        otRestDay200Mins: 0,
        otHoliday250Mins: 0,
      };

      return calculateEmployeePayroll({
        employeeId: emp.id,
        baseSalaryEtb: emp.baseSalaryEtb,
        transportAllowanceEtb: emp.transportAllowanceEtb,
        housingAllowanceEtb: emp.housingAllowanceEtb,
        otherAllowancesEtb: emp.otherAllowancesEtb,
        serviceChargePoints: emp.serviceChargePoints,
        overtime: ot,
        serviceChargeShareEtb: share,
      });
    });

    const totalGrossEtb = round2(breakdowns.reduce((s, b) => s + b.grossPayEtb, 0));
    const totalTaxEtb = round2(breakdowns.reduce((s, b) => s + b.incomeTaxEtb, 0));
    const totalEmployeePensionEtb = round2(
      breakdowns.reduce((s, b) => s + b.employeePensionEtb, 0)
    );
    const totalEmployerPensionEtb = round2(
      breakdowns.reduce((s, b) => s + b.employerPensionEtb, 0)
    );
    const totalNetEtb = round2(breakdowns.reduce((s, b) => s + b.netPayEtb, 0));

    const existingRun = await prisma.payrollRun.findUnique({
      where: {
        organizationId_periodMonth: {
          organizationId: session.organizationId,
          periodMonth,
        },
      },
    });

    const run = existingRun
      ? await prisma.$transaction(async (tx) => {
          await tx.payslip.deleteMany({ where: { payrollRunId: existingRun.id } });
          return tx.payrollRun.update({
            where: { id: existingRun.id },
            data: {
              serviceChargePoolEtb: round2(serviceChargePoolEtb),
              totalGrossEtb,
              totalTaxEtb,
              totalEmployeePensionEtb,
              totalEmployerPensionEtb,
              totalNetEtb,
              status: "CALCULATED",
              payslips: {
                create: breakdowns.map((b) => ({
                  employeeId: b.employeeId,
                  baseSalaryEtb: b.baseSalaryEtb,
                  overtimePayEtb: b.overtimePayEtb,
                  serviceChargePayEtb: b.serviceChargePayEtb,
                  allowancesEtb: round2(b.taxableAllowancesEtb + b.nonTaxableAllowancesEtb),
                  grossPayEtb: b.grossPayEtb,
                  taxableIncomeEtb: b.taxableIncomeEtb,
                  incomeTaxEtb: b.incomeTaxEtb,
                  employeePensionEtb: b.employeePensionEtb,
                  employerPensionEtb: b.employerPensionEtb,
                  netPayEtb: b.netPayEtb,
                })),
              },
            },
            include: {
              payslips: {
                include: {
                  employee: {
                    select: {
                      id: true,
                      employeeCode: true,
                      firstName: true,
                      lastName: true,
                      jobTitle: true,
                    },
                  },
                },
              },
            },
          });
        })
      : await prisma.payrollRun.create({
          data: {
            organizationId: session.organizationId,
            periodMonth,
            serviceChargePoolEtb: round2(serviceChargePoolEtb),
            totalGrossEtb,
            totalTaxEtb,
            totalEmployeePensionEtb,
            totalEmployerPensionEtb,
            totalNetEtb,
            status: "CALCULATED",
            payslips: {
              create: breakdowns.map((b) => ({
                employeeId: b.employeeId,
                baseSalaryEtb: b.baseSalaryEtb,
                overtimePayEtb: b.overtimePayEtb,
                serviceChargePayEtb: b.serviceChargePayEtb,
                allowancesEtb: round2(b.taxableAllowancesEtb + b.nonTaxableAllowancesEtb),
                grossPayEtb: b.grossPayEtb,
                taxableIncomeEtb: b.taxableIncomeEtb,
                incomeTaxEtb: b.incomeTaxEtb,
                employeePensionEtb: b.employeePensionEtb,
                employerPensionEtb: b.employerPensionEtb,
                netPayEtb: b.netPayEtb,
              })),
            },
          },
          include: {
            payslips: {
              include: {
                employee: {
                  select: {
                    id: true,
                    employeeCode: true,
                    firstName: true,
                    lastName: true,
                    jobTitle: true,
                  },
                },
              },
            },
          },
        });

    return ok(run, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
`,

  "src/components/PayrollConsole.tsx": `"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Wallet, Calculator, CheckCircle2 } from "lucide-react";

interface PayslipItem {
  id: string;
  employeeId: string;
  baseSalaryEtb: number;
  overtimePayEtb: number;
  serviceChargePayEtb: number;
  allowancesEtb: number;
  grossPayEtb: number;
  taxableIncomeEtb: number;
  incomeTaxEtb: number;
  employeePensionEtb: number;
  employerPensionEtb: number;
  netPayEtb: number;
  employee: {
    employeeCode: string;
    firstName: string;
    lastName: string;
    jobTitle: string;
  };
}

interface PayrollRunItem {
  id: string;
  periodMonth: string;
  status: string;
  serviceChargePoolEtb: number;
  totalGrossEtb: number;
  totalTaxEtb: number;
  totalEmployeePensionEtb: number;
  totalEmployerPensionEtb: number;
  totalNetEtb: number;
  payslips: PayslipItem[];
}

function fmtEtb(amount: number): string {
  return "ETB " + Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function PayrollConsole({
  role,
  runs,
}: {
  role: string;
  runs: PayrollRunItem[];
}) {
  const router = useRouter();
  const canRunPayroll = role === "SUPER_ADMIN" || role === "HR_MANAGER";

  const [periodMonth, setPeriodMonth] = useState(new Date().toISOString().slice(0, 7));
  const [serviceChargePoolEtb, setServiceChargePoolEtb] = useState("15000");
  const [selectedRunId, setSelectedRunId] = useState<string>(runs[0]?.id ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeRun = runs.find((r) => r.id === selectedRunId) ?? runs[0] ?? null;

  async function handleGenerateRun(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch("/api/payroll/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          periodMonth,
          serviceChargePoolEtb: Number(serviceChargePoolEtb) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json?.error?.message || "Failed to generate payroll run");
      } else {
        setSelectedRunId(json.data.id);
        setMessage(\`Generated Ethiopian payroll run for \${json.data.periodMonth} (\${json.data.payslips.length} payslips)\`);
        router.refresh();
      }
    } catch {
      setError("Network error generating payroll run");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
          {error}
        </div>
      )}

      {canRunPayroll && (
        <form
          onSubmit={handleGenerateRun}
          className="bg-white border border-gray-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
        >
          <div>
            <label className="block text-[11px] font-semibold text-gray-600 mb-1">Pay Period (YYYY-MM)</label>
            <input
              type="month"
              required
              value={periodMonth}
              onChange={(e) => setPeriodMonth(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-gray-600 mb-1">
              Hospitality Service Charge Pool (ETB)
            </label>
            <input
              type="number"
              min="0"
              step="50"
              value={serviceChargePoolEtb}
              onChange={(e) => setServiceChargePoolEtb(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-gray-600 mb-1">Saved Pay Runs</label>
            <select
              value={activeRun?.id ?? ""}
              onChange={(e) => setSelectedRunId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
            >
              {runs.length === 0 ? (
                <option value="">No runs generated yet</option>
              ) : (
                runs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.periodMonth} ({r.status})
                  </option>
                ))
              )}
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="py-2 px-4 rounded-lg bg-brand-plum hover:bg-brand-plumHover text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Calculator className="w-4 h-4 text-brand-amber" />
            {submitting ? "Calculating..." : "Run Ethiopian Payroll"}
          </button>
        </form>
      )}

      {activeRun && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="text-[11px] text-gray-500">Total Gross Pay</div>
              <div className="text-base font-bold text-gray-900 mt-1">{fmtEtb(activeRun.totalGrossEtb)}</div>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="text-[11px] text-gray-500">PAYE Income Tax</div>
              <div className="text-base font-bold text-rose-700 mt-1">{fmtEtb(activeRun.totalTaxEtb)}</div>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="text-[11px] text-gray-500">Employee Pension (7%)</div>
              <div className="text-base font-bold text-amber-800 mt-1">{fmtEtb(activeRun.totalEmployeePensionEtb)}</div>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="text-[11px] text-gray-500">Employer Pension (11%)</div>
              <div className="text-base font-bold text-gray-700 mt-1">{fmtEtb(activeRun.totalEmployerPensionEtb)}</div>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="text-[11px] text-gray-500">Total Net Payout</div>
              <div className="text-base font-bold text-emerald-700 mt-1">{fmtEtb(activeRun.totalNetEtb)}</div>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-brand-plum" />
                Payslip Breakdown — {activeRun.periodMonth} ({activeRun.payslips.length} Staff)
              </h2>
              <span className="text-xs text-gray-500">
                Service Charge Pool: {fmtEtb(activeRun.serviceChargePoolEtb)}
              </span>
            </div>

            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-gray-600">
                  <th className="py-3 px-4 font-semibold">Employee</th>
                  <th className="py-3 px-4 font-semibold">Base</th>
                  <th className="py-3 px-4 font-semibold">Overtime</th>
                  <th className="py-3 px-4 font-semibold">Service Chg</th>
                  <th className="py-3 px-4 font-semibold">Gross</th>
                  <th className="py-3 px-4 font-semibold text-rose-700">Income Tax</th>
                  <th className="py-3 px-4 font-semibold text-amber-800">Pension (7%)</th>
                  <th className="py-3 px-4 font-semibold text-emerald-800">Net Pay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {activeRun.payslips.map((slip) => (
                  <tr key={slip.id} className="hover:bg-gray-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-gray-900">
                        {slip.employee.firstName} {slip.employee.lastName}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {slip.employee.employeeCode} • {slip.employee.jobTitle}
                      </div>
                    </td>
                    <td className="py-3 px-4">{fmtEtb(slip.baseSalaryEtb)}</td>
                    <td className="py-3 px-4 font-medium text-brand-plum">{fmtEtb(slip.overtimePayEtb)}</td>
                    <td className="py-3 px-4">{fmtEtb(slip.serviceChargePayEtb)}</td>
                    <td className="py-3 px-4 font-semibold">{fmtEtb(slip.grossPayEtb)}</td>
                    <td className="py-3 px-4 text-rose-700">-{fmtEtb(slip.incomeTaxEtb)}</td>
                    <td className="py-3 px-4 text-amber-800">-{fmtEtb(slip.employeePensionEtb)}</td>
                    <td className="py-3 px-4 font-bold text-emerald-700">{fmtEtb(slip.netPayEtb)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
`,

  "src/app/payroll/page.tsx": `import Link from "next/link";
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
`,

  "src/app/page.tsx": `import Link from "next/link";
import { redirect } from "next/navigation";
import { Fingerprint, Wallet } from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { canViewCompensation } from "@/server/modules/auth/rbac";
import { Navbar } from "@/components/Navbar";
import { WorkforceManager } from "@/components/WorkforceManager";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const [org, branches, departments, shifts, employees] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.branch.findMany({
      where: { organizationId: session.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.department.findMany({
      where: { organizationId: session.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.shiftTemplate.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { createdAt: "asc" },
    }),
    prisma.employee.findMany({
      where: { organizationId: session.organizationId },
      include: {
        department: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        weeklySchedules: {
          include: { shiftTemplate: { select: { id: true, name: true } } },
        },
      },
      orderBy: { employeeCode: "asc" },
    }),
  ]);

  const serializedEmployees = employees.map((emp) => ({
    id: emp.id,
    employeeCode: emp.employeeCode,
    biometricUserId: emp.biometricUserId,
    firstName: emp.firstName,
    lastName: emp.lastName,
    jobTitle: emp.jobTitle,
    role: emp.role,
    baseSalaryEtb: canViewCompensation(session, emp.id) ? emp.baseSalaryEtb : null,
    department: emp.department,
    branch: emp.branch,
    weeklySchedules: emp.weeklySchedules.map((s) => ({
      dayOfWeek: s.dayOfWeek,
      isWeeklyRestDay: s.isWeeklyRestDay,
      shiftTemplateId: s.shiftTemplateId,
      shiftTemplate: s.shiftTemplate,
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
        <div className="bg-white border border-gray-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-plum">
              Patch 06 Active • Ethiopian Payroll, Tax, Pension & Service Charge Engine
            </span>
            <h1 className="text-xl font-bold text-gray-900 mt-1">
              Welcome back, {session.fullName}
            </h1>
            <p className="text-sm text-gray-600">
              Industry Profile: <span className="font-medium">{org?.industry}</span> • Timezone: {org?.timezone}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/attendance"
              className="px-4 py-2 rounded-lg border border-gray-300 hover:bg-gray-50 text-gray-800 text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <Fingerprint className="w-4 h-4 text-brand-plum" />
              Attendance & OT
            </Link>
            <Link
              href="/payroll"
              className="px-4 py-2 rounded-lg bg-brand-plum hover:bg-brand-plumHover text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <Wallet className="w-4 h-4 text-brand-amber" />
              Ethiopian Payroll
            </Link>
          </div>
        </div>

        <WorkforceManager
          role={session.role}
          branches={branches}
          departments={departments}
          initialShifts={shifts}
          initialEmployees={serializedEmployees}
        />
      </main>
    </div>
  );
}
`,
};

for (const [relPath, content] of Object.entries(files)) {
  const fullPath = path.join(process.cwd(), relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, "utf8");
  console.log(`✔ Wrote ${relPath}`);
}

console.log("\n✅ Patch 06 files written!");
