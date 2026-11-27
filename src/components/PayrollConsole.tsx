"use client";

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
        setMessage(`Generated Ethiopian payroll run for ${json.data.periodMonth} (${json.data.payslips.length} payslips)`);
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
