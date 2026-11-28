"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Wallet, Calculator, CheckCircle2, Lock, Unlock, AlertTriangle, Printer } from "lucide-react";

interface PayslipItem {
  id: string;
  employeeId: string;
  baseSalaryEtb: number;
  overtimePayEtb: number;
  serviceChargePayEtb: number;
  allowancesEtb: number;
  lateMinutesCount: number;
  absentDaysCount: number;
  lateDeductionEtb: number;
  absenceDeductionEtb: number;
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
  finalizedAt: string | null;
  rulesVersion: string | null;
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
  const [warnings, setWarnings] = useState<string[]>([]);

  const activeRun = runs.find((r) => r.id === selectedRunId) ?? runs[0] ?? null;

  async function handleGenerateRun(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setError(null);
    setWarnings([]);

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
        setMessage(`Calculated payroll for ${json.data.periodMonth} (${json.data.payslips.length} payslips). Check it, then finalize.`);
        setWarnings(Array.isArray(json.data.warnings) ? json.data.warnings : []);
        router.refresh();
      }
    } catch {
      setError("Network error generating payroll run");
    } finally {
      setSubmitting(false);
    }
  }

  async function postRunAction(url: string, body: unknown, okMessage: string) {
    setSubmitting(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        return { ok: false as const, code: json?.error?.code as string | undefined, message: (json?.error?.message as string) || "Request failed" };
      }
      setMessage(okMessage);
      router.refresh();
      return { ok: true as const };
    } catch {
      return { ok: false as const, code: undefined, message: "Network error" };
    } finally {
      setSubmitting(false);
    }
  }

  async function handleFinalize() {
    if (!activeRun) return;
    if (!window.confirm(`Finalize payroll for ${activeRun.periodMonth}? This locks the payslips and the month's attendance.`)) return;
    let result = await postRunAction(`/api/payroll/runs/${activeRun.id}/finalize`, {}, `Payroll for ${activeRun.periodMonth} finalized.`);
    if (!result.ok && result.code === "UNRESOLVED_EXCEPTIONS") {
      if (window.confirm(result.message + "\n\nFinalize anyway?")) {
        result = await postRunAction(`/api/payroll/runs/${activeRun.id}/finalize`, { acknowledgeExceptions: true }, `Payroll for ${activeRun.periodMonth} finalized with acknowledged exceptions.`);
      } else {
        return;
      }
    }
    if (!result.ok) setError(result.message);
  }

  async function handleReopen() {
    if (!activeRun) return;
    const reason = window.prompt(`Why is ${activeRun.periodMonth} being reopened? (recorded in the audit log)`);
    if (!reason) return;
    const result = await postRunAction(`/api/payroll/runs/${activeRun.id}/reopen`, { reason }, `Payroll for ${activeRun.periodMonth} reopened.`);
    if (!result.ok) setError(result.message);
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

      {warnings.length > 0 && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Check before finalizing
          </div>
          <ul className="list-disc pl-5 space-y-0.5">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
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
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-gray-200 rounded-xl px-5 py-3">
            <div className="text-xs text-gray-700">
              <span
                className={
                  "inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold mr-2 " +
                  (activeRun.status === "FINALIZED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")
                }
              >
                {activeRun.status === "FINALIZED" ? <Lock className="w-3 h-3" /> : null}
                {activeRun.status}
              </span>
              {activeRun.periodMonth}
              {activeRun.finalizedAt ? ` • finalized ${new Date(activeRun.finalizedAt).toLocaleString()}` : " • draft, not yet final"}
              {activeRun.rulesVersion ? ` • rules ${activeRun.rulesVersion}` : ""}
            </div>
            <div className="flex items-center gap-2">
              {canRunPayroll && activeRun.status === "CALCULATED" && (
                <button
                  type="button"
                  onClick={handleFinalize}
                  disabled={submitting}
                  className="py-1.5 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Finalize payroll
                </button>
              )}
              {role === "SUPER_ADMIN" && activeRun.status === "FINALIZED" && (
                <button
                  type="button"
                  onClick={handleReopen}
                  disabled={submitting}
                  className="py-1.5 px-3 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  Reopen
                </button>
              )}
            </div>
          </div>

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
                  <th className="py-3 px-4 font-semibold text-rose-700">Absent / Late</th>
                  <th className="py-3 px-4 font-semibold text-rose-700">Income Tax</th>
                  <th className="py-3 px-4 font-semibold text-amber-800">Pension (7%)</th>
                  <th className="py-3 px-4 font-semibold text-emerald-800">Net Pay</th>
                  <th className="py-3 px-4 font-semibold">Payslip</th>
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
                    <td className="py-3 px-4 text-rose-700">
                      -{fmtEtb(slip.absenceDeductionEtb + slip.lateDeductionEtb)}
                      <div className="text-[10px] text-gray-500">
                        {slip.absentDaysCount}d absent • {slip.lateMinutesCount}m late
                      </div>
                    </td>
                    <td className="py-3 px-4 text-rose-700">-{fmtEtb(slip.incomeTaxEtb)}</td>
                    <td className="py-3 px-4 text-amber-800">-{fmtEtb(slip.employeePensionEtb)}</td>
                    <td className="py-3 px-4 font-bold text-emerald-700">{fmtEtb(slip.netPayEtb)}</td>
                    <td className="py-3 px-4">
                      <a
                        href={"/payslips/" + slip.id}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-brand-plum font-semibold hover:underline"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Open
                      </a>
                    </td>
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
