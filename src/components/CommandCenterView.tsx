"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  Fingerprint,
  CalendarClock,
  Plus,
  Clock,
  CheckCircle2,
  Wallet,
} from "lucide-react";
import { PulseHrShell } from "./PulseHrShell";
import { WorkforceManager } from "./WorkforceManager";

interface ShiftItem {
  id: string;
  name: string;
  code: string;
  startTime: string;
  endTime: string;
  isSplitShift: boolean;
  secondStartTime: string | null;
  secondEndTime: string | null;
  isOvernight: boolean;
}

interface EmployeeItem {
  id: string;
  employeeCode: string;
  biometricUserId: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
  role: string;
  baseSalaryEtb: number | null;
  department: { id: string; name: string } | null;
  branch: { id: string; name: string } | null;
  weeklySchedules: {
    dayOfWeek: string;
    isWeeklyRestDay: boolean;
    shiftTemplateId: string | null;
    shiftTemplate: { id: string; name: string } | null;
  }[];
}

interface RecentAttendanceItem {
  id: string;
  workDate: string;
  workedMinutes: number;
  otDay150Minutes: number;
  otNight175Mins: number;
  otRestDay200Mins: number;
  otHoliday250Mins: number;
  status: string;
  employee: {
    firstName: string;
    lastName: string;
    biometricUserId: string;
    jobTitle: string;
  };
}

interface CommandCenterViewProps {
  fullName: string;
  role: string;
  orgName: string;
  industry: string;
  timezone: string;
  branches: { id: string; name: string }[];
  departments: { id: string; name: string }[];
  initialShifts: ShiftItem[];
  initialEmployees: EmployeeItem[];
  recentAttendance: RecentAttendanceItem[];
}

export function CommandCenterView({
  fullName,
  role,
  orgName,
  industry,
  timezone,
  branches,
  departments,
  initialShifts,
  initialEmployees,
  recentAttendance,
}: CommandCenterViewProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [showFullRosterTools, setShowFullRosterTools] = useState(false);
  const [punchToast, setPunchToast] = useState<string | null>(null);
  const [punching, setPunching] = useState(false);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return initialEmployees;
    return initialEmployees.filter(
      (e) =>
        `${e.firstName} ${e.lastName}`.toLowerCase().includes(q) ||
        e.jobTitle.toLowerCase().includes(q) ||
        e.biometricUserId.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q) ||
        (e.department?.name ?? "").toLowerCase().includes(q)
    );
  }, [initialEmployees, searchQuery]);

  const deptBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const emp of initialEmployees) {
      const name = emp.department?.name ?? "General";
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const total = Math.max(1, initialEmployees.length);
    return Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
      pct: Math.round((count / total) * 100),
    }));
  }, [initialEmployees]);

  async function handleQuickFingerprintPunch() {
    const target = filteredEmployees[0] ?? initialEmployees[0];
    if (!target) return;
    setPunching(true);
    setPunchToast(null);
    try {
      const now = new Date();
      const checkIn = new Date(now.getTime() - 9 * 60 * 60 * 1000).toISOString();
      const checkOut = now.toISOString();
      const res = await fetch("/api/attendance/punch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceSerial: "ZK-CMD-01",
          punches: [
            { biometricUserId: target.biometricUserId, punchTime: checkIn, punchType: "CHECK_IN" },
            { biometricUserId: target.biometricUserId, punchTime: checkOut, punchType: "CHECK_OUT" },
          ],
        }),
      });
      if (res.ok) {
        setPunchToast(
          `Simulated 9h biometric shift punch for ${target.firstName} ${target.lastName} (BIO-${target.biometricUserId})`
        );
        router.refresh();
      }
    } finally {
      setPunching(false);
    }
  }

  const todayDateLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <PulseHrShell
      fullName={fullName}
      role={role}
      orgName={orgName}
      headcount={initialEmployees.length}
      attendanceCount={recentAttendance.length}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onQuickPunch={handleQuickFingerprintPunch}
      onQuickAddEmployee={() => {
      window.dispatchEvent(new CustomEvent("pulsehr:open-add-employee"));
    }}
    >
      {/* Command Center Header & Quick Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">People & Schedules</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {todayDateLabel} • {industry} • {timezone}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/attendance"
            className="px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-xs font-semibold transition"
          >
            View Biometric Logs
          </Link>
          <Link
            href="/payroll"
            className="px-3.5 py-2 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-gray-950 text-xs font-bold inline-flex items-center gap-1.5 transition"
          >
            <Wallet className="w-3.5 h-3.5" />
            Run Payroll
          </Link>
        </div>
      </div>

      {punchToast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {punchToast}
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Active Headcount
            </span>
            <div className="h-8 w-8 rounded-lg bg-purple-50 text-[#260D29] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-3xl font-extrabold text-gray-900">{initialEmployees.length}</span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Live DB
            </span>
          </div>
          <p className="text-xs text-gray-500">Across {deptBreakdown.length} departments</p>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Attendance Logs
            </span>
            <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Fingerprint className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-3xl font-extrabold text-gray-900">{recentAttendance.length}</span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
              ZKTeco Ready
            </span>
          </div>
          <p className="text-xs text-gray-500">1.5x / 1.75x / 2.0x / 2.5x OT rules</p>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Shift Templates
            </span>
            <div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-800 flex items-center justify-center">
              <CalendarClock className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-3xl font-extrabold text-gray-900">{initialShifts.length}</span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-[#260D29] border border-purple-200">
              Split & Overnight
            </span>
          </div>
          <p className="text-xs text-gray-500">Per-employee staggered rest days</p>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Payroll Compliance
            </span>
            <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-2xl font-extrabold text-gray-900">ETB</span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
              7% / 11% Pension
            </span>
          </div>
          <p className="text-xs text-gray-500">Progressive PAYE & service charge</p>
        </div>
      </div>

      {/* Main Split Grid: Left Biometric Feed (8 cols) + Right Department Breakdown (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-gray-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 inline-block" />
              <h2 className="font-bold text-gray-900 text-sm">
                Live Biometric Fingerprint Terminal Feed
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={punching}
                onClick={handleQuickFingerprintPunch}
                className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                {punching ? "Logging..." : "Log Punch"}
              </button>
              <Link
                href="/attendance"
                className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700"
              >
                All Logs →
              </Link>
            </div>
          </div>

          <div className="divide-y divide-gray-100">
            {recentAttendance.length === 0 ? (
              <div className="py-8 text-center text-xs text-gray-400">
                No biometric attendance entries yet. Click &ldquo;Log Punch&rdquo; or &ldquo;Simulate Fingerprint Punch&rdquo; to test live overtime calculation.
              </div>
            ) : (
              recentAttendance.slice(0, 5).map((row) => {
                const otMins =
                  (row.otDay150Minutes || 0) +
                  (row.otNight175Mins || 0) +
                  (row.otRestDay200Mins || 0) +
                  (row.otHoliday250Mins || 0);
                const empInitials = `${row.employee.firstName[0] ?? ""}${row.employee.lastName[0] ?? ""}`.toUpperCase();

                return (
                  <div
                    key={row.id}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full bg-[#260D29]/10 text-[#260D29] text-xs font-bold flex items-center justify-center shrink-0">
                        {empInitials}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-gray-900 flex items-center gap-2">
                          {row.employee.firstName} {row.employee.lastName}
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                            BIO-{row.employee.biometricUserId}
                          </span>
                        </div>
                        <div className="text-[11px] text-gray-500">
                          {row.employee.jobTitle} • {new Date(row.workDate).toISOString().slice(0, 10)} •{" "}
                          <span className="font-medium text-gray-700">
                            {(row.workedMinutes / 60).toFixed(1)}h worked
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {otMins > 0 && (
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-purple-50 text-[#260D29]">
                          +{(otMins / 60).toFixed(1)}h OT
                        </span>
                      )}
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {row.status}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Card: Headcount by Department */}
        <div className="lg:col-span-4 bg-white border border-gray-200 rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-gray-900 text-sm">Headcount by Department</h2>

          <div className="space-y-4">
            {deptBreakdown.map((dept) => (
              <div key={dept.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-gray-800">{dept.name}</span>
                  <span className="text-gray-500 font-medium">
                    {dept.count} ({dept.pct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#260D29]"
                    style={{ width: `${Math.max(8, dept.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
            <span className="text-gray-500">Manage shifts & new staff</span>
            <button
              type="button"
              onClick={() => setShowFullRosterTools((v) => !v)}
              className="font-semibold text-[#260D29] hover:underline"
            >
              {showFullRosterTools ? "Hide Roster Tools" : "Open Roster Tools →"}
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Workforce Directory, Shift Builder & Employee Onboarding */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-gray-900 text-sm">
              People Directory, Custom Shift Builder & Weekly Rest Days ({filteredEmployees.length})
            </h2>
            <p className="text-xs text-gray-500">
              Assign split shifts, staggered rest days, or onboard staff directly into PostgreSQL.
            </p>
          </div>
        </div>

        <WorkforceManager
          role={role}
          branches={branches}
          departments={departments}
          initialShifts={initialShifts}
          employees={filteredEmployees as any}
        />
      </div>
    </PulseHrShell>
  );
}
