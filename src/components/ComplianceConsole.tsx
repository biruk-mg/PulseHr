"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Check, X } from "lucide-react";

interface EmployeeRef {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
}

interface LeaveItem {
  id: string;
  employeeId: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  reason: string | null;
  status: string;
  employee: EmployeeRef;
}

export function ComplianceConsole({
  role,
  currentUserId,
  employees,
  initialLeaves,
}: {
  role: string;
  currentUserId: string;
  employees: EmployeeRef[];
  initialLeaves: LeaveItem[];
}) {
  const router = useRouter();
  const canApprove = ["SUPER_ADMIN", "HR_MANAGER", "BRANCH_MANAGER", "DEPARTMENT_MANAGER"].includes(role);

  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Leave Form
  const [leaveEmployeeId, setLeaveEmployeeId] = useState(currentUserId);
  const [leaveType, setLeaveType] = useState<"ANNUAL" | "SICK" | "MATERNITY" | "PATERNITY" | "UNPAID">("ANNUAL");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");

  async function handleCreateLeave(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: canApprove ? leaveEmployeeId : currentUserId,
          leaveType,
          startDate,
          endDate,
          reason,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json?.error?.message || "Failed to submit leave request");
      } else {
        setMessage("Leave request submitted");
        setReason("");
        router.refresh();
      }
    } catch {
      setError("Network error submitting leave");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReviewLeave(id: string, status: "APPROVED" | "REJECTED") {
    setSubmitting(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch(`/api/leave/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setMessage(`Leave request ${status.toLowerCase()}`);
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      {message && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
          {error}
        </div>
      )}

      {(
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateLeave}
            className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3 h-fit"
          >
            <h2 className="font-bold text-gray-900 text-sm">Request Time Off</h2>

            {canApprove && (
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Employee</label>
                <select
                  value={leaveEmployeeId}
                  onChange={(e) => setLeaveEmployeeId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName} ({emp.employeeCode})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Leave Category</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as typeof leaveType)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="ANNUAL">Annual Leave</option>
                <option value="SICK">Sick Leave</option>
                <option value="MATERNITY">Maternity Leave</option>
                <option value="PATERNITY">Paternity Leave</option>
                <option value="UNPAID">Unpaid Leave</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Start Date</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">End Date</label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Note / Reason</label>
              <input
                placeholder="Optional note..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-[#260D29] hover:bg-[#3A143E] text-white text-xs font-semibold"
            >
              {submitting ? "Submitting..." : "Submit Leave Request"}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="font-bold text-gray-900 text-sm">Leave Queue & History</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {initialLeaves.length === 0 ? (
                <div className="py-8 text-center text-xs text-gray-400">No leave requests recorded yet.</div>
              ) : (
                initialLeaves.map((req) => (
                  <div key={req.id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-gray-900">
                        {req.employee.firstName} {req.employee.lastName}{" "}
                        <span className="text-gray-400 font-normal">• {req.leaveType} ({req.daysCount}d)</span>
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {new Date(req.startDate).toISOString().slice(0, 10)} →{" "}
                        {new Date(req.endDate).toISOString().slice(0, 10)}
                        {req.reason ? ` • "${req.reason}"` : ""}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                          req.status === "APPROVED"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : req.status === "REJECTED"
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {req.status}
                      </span>

                      {canApprove && req.status === "PENDING" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleReviewLeave(req.id, "APPROVED")}
                            className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                            title="Approve"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewLeave(req.id, "REJECTED")}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700"
                            title="Reject"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
