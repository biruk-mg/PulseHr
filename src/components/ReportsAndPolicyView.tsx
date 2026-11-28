"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, SlidersHorizontal, CalendarRange, Wallet, CheckCircle2 } from "lucide-react";

interface WeeklyRow {
  employeeCode: string;
  fullName: string;
  jobTitle: string;
  branchId: string;
  branchName: string;
  departmentId: string;
  departmentName: string;
  presentDays: number;
  lateDays: number;
  lateMinutes: number;
  absentDays: number;
  workedHours: number;
}

interface MonthlyPayslipRow {
  id: string;
  periodMonth: string;
  employeeCode: string;
  fullName: string;
  jobTitle: string;
  branchId: string;
  branchName: string;
  departmentId: string;
  departmentName: string;
  baseSalaryEtb: number;
  allowancesEtb: number;
  overtimePayEtb: number;
  serviceChargePayEtb: number;
  lateMinutesCount: number;
  absentDaysCount: number;
  lateDeductionEtb: number;
  absenceDeductionEtb: number;
  incomeTaxEtb: number;
  employeePensionEtb: number;
  netPayEtb: number;
}

interface PolicyState {
  gracePeriodMinutes: number;
  deductLateMinutes: boolean;
  deductAbsentDays: boolean;
  overtimeEnabled: boolean;
}

interface FilterOption {
  id: string;
  name: string;
  branchId?: string;
}

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const s = String(val ?? "");
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? '"' + s.replaceAll('"', '""') + '"'
      : s;
  };
  const csvContent = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join(
    "\n"
  );
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function ReportsAndPolicyView({
  canManagePolicy,
  initialPolicy,
  branches,
  departments,
  weeklyRows,
  monthlyPayslips,
}: {
  canManagePolicy: boolean;
  initialPolicy: PolicyState;
  branches: FilterOption[];
  departments: FilterOption[];
  weeklyRows: WeeklyRow[];
  monthlyPayslips: MonthlyPayslipRow[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"weekly" | "monthly" | "policy">("weekly");
  const [branchFilter, setBranchFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [policy, setPolicy] = useState<PolicyState>(initialPolicy);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const visibleDepartments = useMemo(() => {
    if (!branchFilter) return departments;
    return departments.filter((d) => d.branchId === branchFilter);
  }, [departments, branchFilter]);

  const filteredWeekly = useMemo(() => {
    return weeklyRows.filter((r) => {
      if (branchFilter && r.branchId !== branchFilter) return false;
      if (deptFilter && r.departmentId !== deptFilter) return false;
      return true;
    });
  }, [weeklyRows, branchFilter, deptFilter]);

  const filteredMonthly = useMemo(() => {
    return monthlyPayslips.filter((p) => {
      if (branchFilter && p.branchId !== branchFilter) return false;
      if (deptFilter && p.departmentId !== deptFilter) return false;
      return true;
    });
  }, [monthlyPayslips, branchFilter, deptFilter]);

  async function handleSavePolicy(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/policy", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(policy),
      });
      if (res.ok) {
        setSavedMsg("Company attendance & deduction policy saved.");
        router.refresh();
      } else {
        const json = await res.json().catch(() => null);
        setSavedMsg("Could not save: " + (json?.error?.message ?? "request failed"));
      }
    } catch {
      setSavedMsg("Could not save: network error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("weekly")}
            className={
              "px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition " +
              (tab === "weekly"
                ? "bg-[#260D29] text-white"
                : "bg-white text-gray-700 border border-gray-200")
            }
          >
            <CalendarRange className="w-3.5 h-3.5" />
            Weekly Attendance & Late/Absent
          </button>

          <button
            type="button"
            onClick={() => setTab("monthly")}
            className={
              "px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition " +
              (tab === "monthly"
                ? "bg-[#260D29] text-white"
                : "bg-white text-gray-700 border border-gray-200")
            }
          >
            <Wallet className="w-3.5 h-3.5" />
            Monthly Payroll & Deductions
          </button>

          {canManagePolicy && (
            <button
              type="button"
              onClick={() => setTab("policy")}
              className={
                "px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition " +
                (tab === "policy"
                  ? "bg-[#260D29] text-white"
                  : "bg-white text-gray-700 border border-gray-200")
              }
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Late Deduction Rules
            </button>
          )}
        </div>

        {tab !== "policy" && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={branchFilter}
              onChange={(e) => {
                setBranchFilter(e.target.value);
                setDeptFilter("");
              }}
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
            >
              <option value="">All Locations</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
            >
              <option value="">All Departments</option>
              {visibleDepartments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            {tab === "weekly" ? (
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    "pulsehr-weekly-attendance-report.csv",
                    [
                      "Code",
                      "Employee",
                      "Location",
                      "Department",
                      "Role",
                      "Present Days",
                      "Late Days",
                      "Late Minutes",
                      "Absent Days",
                      "Worked Hours",
                    ],
                    filteredWeekly.map((r) => [
                      r.employeeCode,
                      r.fullName,
                      r.branchName,
                      r.departmentName,
                      r.jobTitle,
                      r.presentDays,
                      r.lateDays,
                      r.lateMinutes,
                      r.absentDays,
                      r.workedHours,
                    ])
                  )
                }
                className="px-3.5 py-2 rounded-lg bg-[#260D29] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Export Weekly CSV
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    "pulsehr-monthly-payroll-report.csv",
                    [
                      "Month",
                      "Code",
                      "Employee",
                      "Location",
                      "Department",
                      "Base Salary",
                      "Benefits",
                      "Overtime",
                      "Service Charge",
                      "Late Ded.",
                      "Absent Ded.",
                      "PAYE Tax",
                      "Employee Pension",
                      "Net Pay",
                    ],
                    filteredMonthly.map((p) => [
                      p.periodMonth,
                      p.employeeCode,
                      p.fullName,
                      p.branchName,
                      p.departmentName,
                      p.baseSalaryEtb,
                      p.allowancesEtb,
                      p.overtimePayEtb,
                      p.serviceChargePayEtb,
                      p.lateDeductionEtb,
                      p.absenceDeductionEtb,
                      p.incomeTaxEtb,
                      p.employeePensionEtb,
                      p.netPayEtb,
                    ])
                  )
                }
                className="px-3.5 py-2 rounded-lg bg-[#260D29] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Export Monthly CSV
              </button>
            )}
          </div>
        )}
      </div>

      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {savedMsg}
        </div>
      )}

      {tab === "weekly" && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50/70 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Location / Dept</th>
                <th className="py-3 px-4">Present Days</th>
                <th className="py-3 px-4">Late Mins</th>
                <th className="py-3 px-4">Absent Days</th>
                <th className="py-3 px-4">Hours Worked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredWeekly.map((row) => (
                <tr key={row.employeeCode} className="hover:bg-gray-50/60">
                  <td className="py-3 px-4">
                    <div className="font-bold text-gray-900">{row.fullName}</div>
                    <div className="text-[11px] text-gray-500">
                      {row.employeeCode} • {row.jobTitle}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-gray-600">
                    <div>{row.branchName || "—"}</div>
                    <div className="text-[11px] text-gray-400">{row.departmentName || "—"}</div>
                  </td>
                  <td className="py-3 px-4 font-semibold text-emerald-700">{row.presentDays}d</td>
                  <td className="py-3 px-4 font-semibold text-amber-700">{row.lateMinutes}m</td>
                  <td className="py-3 px-4 font-semibold text-rose-700">{row.absentDays}d</td>
                  <td className="py-3 px-4 font-semibold text-gray-800">{row.workedHours}h</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "monthly" && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50/70 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Location / Dept</th>
                <th className="py-3 px-4">Base + Benefits</th>
                <th className="py-3 px-4">OT + Service</th>
                <th className="py-3 px-4">Late / Absent Ded.</th>
                <th className="py-3 px-4">Tax & Pension</th>
                <th className="py-3 px-4">Net Salary (ETB)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredMonthly.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-400">
                    No monthly payslips match this filter yet.
                  </td>
                </tr>
              ) : (
                filteredMonthly.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/60">
                    <td className="py-3 px-4">
                      <div className="font-bold text-gray-900">{p.fullName}</div>
                      <div className="text-[11px] text-gray-500">
                        {p.periodMonth} • {p.jobTitle}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-600">
                      <div>{p.branchName || "—"}</div>
                      <div className="text-[11px] text-gray-400">{p.departmentName || "—"}</div>
                    </td>
                    <td className="py-3 px-4 text-gray-700">
                      {p.baseSalaryEtb.toLocaleString()} + {p.allowancesEtb.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-gray-700">
                      {(p.overtimePayEtb + p.serviceChargePayEtb).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-rose-700 font-medium">
                      -{(p.lateDeductionEtb + p.absenceDeductionEtb).toLocaleString()} ({p.lateMinutesCount}m / {p.absentDaysCount}d)
                    </td>
                    <td className="py-3 px-4 text-gray-600">
                      -{(p.incomeTaxEtb + p.employeePensionEtb).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-extrabold text-gray-900">
                      {p.netPayEtb.toLocaleString()} ETB
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "policy" && canManagePolicy && (
        <form
          onSubmit={handleSavePolicy}
          className="bg-white border border-gray-200 rounded-2xl p-6 max-w-xl space-y-4"
        >
          <div>
            <h2 className="font-bold text-gray-900 text-sm">
              Company Attendance & Salary Deduction Rules
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Choose whether your company deducts salary for late arrival minutes or unexcused absences.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Default Grace Period for Shifts (minutes)
            </label>
            <p className="text-[11px] text-gray-500 mb-1.5">
              Used for new shifts. Each shift keeps its own grace period, which is what lateness is measured against.
            </p>
            <input
              type="number"
              min={0}
              max={120}
              value={policy.gracePeriodMinutes}
              onChange={(e) =>
                setPolicy((p) => ({ ...p, gracePeriodMinutes: Number(e.target.value) || 0 }))
              }
              className="w-40 px-3 py-2 text-xs border border-gray-300 rounded-lg"
            />
          </div>

          <label className="flex items-center justify-between p-3.5 rounded-xl border border-gray-200 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-gray-900">Deduct Late Minutes from Salary</div>
              <div className="text-[11px] text-gray-500">
                When enabled, late minutes past the grace period reduce monthly pay automatically.
              </div>
            </div>
            <input
              type="checkbox"
              checked={policy.deductLateMinutes}
              onChange={(e) =>
                setPolicy((p) => ({ ...p, deductLateMinutes: e.target.checked }))
              }
              className="h-4 w-4 accent-[#260D29]"
            />
          </label>

          <label className="flex items-center justify-between p-3.5 rounded-xl border border-gray-200 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-gray-900">Deduct Unexcused Absent Days</div>
              <div className="text-[11px] text-gray-500">
                Deducts daily pay for scheduled workdays with no punch and no approved leave.
              </div>
            </div>
            <input
              type="checkbox"
              checked={policy.deductAbsentDays}
              onChange={(e) =>
                setPolicy((p) => ({ ...p, deductAbsentDays: e.target.checked }))
              }
              className="h-4 w-4 accent-[#260D29]"
            />
          </label>

          <label className="flex items-center justify-between p-3.5 rounded-xl border border-gray-200 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-gray-900">Pay Overtime</div>
              <div className="text-[11px] text-gray-500">
                When off, overtime is still recorded on attendance but adds nothing to pay.
              </div>
            </div>
            <input
              type="checkbox"
              checked={policy.overtimeEnabled}
              onChange={(e) =>
                setPolicy((p) => ({ ...p, overtimeEnabled: e.target.checked }))
              }
              className="h-4 w-4 accent-[#260D29]"
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#260D29] hover:bg-[#3A143E] text-white text-xs font-semibold"
          >
            {saving ? "Saving Rules..." : "Save Company Rules"}
          </button>
        </form>
      )}
    </div>
  );
}
