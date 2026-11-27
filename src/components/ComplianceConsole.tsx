"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarOff, ShieldAlert, FileText, CheckCircle2, Check, X } from "lucide-react";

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

interface CertItem {
  id: string;
  employeeId: string;
  certificateNo: string;
  issuingAuthority: string;
  issuedDate: string;
  expiresAt: string;
  status: string;
  employee: EmployeeRef;
}

interface AuditItem {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  details: string | null;
  createdAt: string;
}

export function ComplianceConsole({
  role,
  currentUserId,
  employees,
  initialLeaves,
  initialCerts,
  initialAudits,
}: {
  role: string;
  currentUserId: string;
  employees: EmployeeRef[];
  initialLeaves: LeaveItem[];
  initialCerts: CertItem[];
  initialAudits: AuditItem[];
}) {
  const router = useRouter();
  const canApprove = ["SUPER_ADMIN", "HR_MANAGER", "BRANCH_MANAGER", "DEPARTMENT_MANAGER"].includes(role);
  const canManageCerts = ["SUPER_ADMIN", "HR_MANAGER"].includes(role);

  const [tab, setTab] = useState<"leave" | "certs" | "audit">("leave");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Leave Form
  const [leaveEmployeeId, setLeaveEmployeeId] = useState(currentUserId);
  const [leaveType, setLeaveType] = useState<"ANNUAL" | "SICK" | "MATERNITY" | "PATERNITY" | "UNPAID">("ANNUAL");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");

  // Cert Form
  const [certEmployeeId, setCertEmployeeId] = useState(employees[0]?.id ?? "");
  const [certificateNo, setCertificateNo] = useState("");
  const [issuingAuthority, setIssuingAuthority] = useState("AAFDA / Addis Ababa Health Bureau");
  const [issuedDate, setIssuedDate] = useState(new Date().toISOString().slice(0, 10));
  const [expiresAt, setExpiresAt] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().slice(0, 10);
  });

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

  async function handleCreateCert(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/certificates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: certEmployeeId,
          certificateNo,
          issuingAuthority,
          issuedDate,
          expiresAt,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json?.error?.message || "Failed to save health certificate");
      } else {
        setMessage(`Saved health certificate ${json.data.certificateNo}`);
        setCertificateNo("");
        router.refresh();
      }
    } catch {
      setError("Network error saving health certificate");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
        <button
          type="button"
          onClick={() => setTab("leave")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
            tab === "leave" ? "bg-[#260D29] text-white" : "bg-white text-gray-700 border border-gray-200"
          }`}
        >
          <CalendarOff className="w-3.5 h-3.5" />
          Time Off & Leave ({initialLeaves.length})
        </button>

        <button
          type="button"
          onClick={() => setTab("certs")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
            tab === "certs" ? "bg-[#260D29] text-white" : "bg-white text-gray-700 border border-gray-200"
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          Health Certificates ({initialCerts.length})
        </button>

        {canApprove && (
          <button
            type="button"
            onClick={() => setTab("audit")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
              tab === "audit" ? "bg-[#260D29] text-white" : "bg-white text-gray-700 border border-gray-200"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Audit Trail ({initialAudits.length})
          </button>
        )}
      </div>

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

      {tab === "leave" && (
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

      {tab === "certs" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {canManageCerts && (
            <form
              onSubmit={handleCreateCert}
              className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3 h-fit"
            >
              <h2 className="font-bold text-gray-900 text-sm">Log Food-Handler / Health Certificate</h2>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Staff Member</label>
                <select
                  value={certEmployeeId}
                  onChange={(e) => setCertEmployeeId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName} ({emp.jobTitle})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Certificate Number</label>
                <input
                  required
                  placeholder="AAFDA-2026-884"
                  value={certificateNo}
                  onChange={(e) => setCertificateNo(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg uppercase"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Issuing Authority</label>
                <input
                  value={issuingAuthority}
                  onChange={(e) => setIssuingAuthority(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Issued Date</label>
                  <input
                    type="date"
                    required
                    value={issuedDate}
                    onChange={(e) => setIssuedDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Expires At</label>
                  <input
                    type="date"
                    required
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-[#260D29] hover:bg-[#3A143E] text-white text-xs font-semibold"
              >
                {submitting ? "Saving..." : "Save Certificate"}
              </button>
            </form>
          )}

          <div className={`${canManageCerts ? "lg:col-span-2" : "lg:col-span-3"} bg-white border border-gray-200 rounded-2xl overflow-hidden`}>
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="font-bold text-gray-900 text-sm">Staff Health & Competency Certificates</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {initialCerts.length === 0 ? (
                <div className="py-8 text-center text-xs text-gray-400">No health certificates tracked yet.</div>
              ) : (
                initialCerts.map((cert) => (
                  <div key={cert.id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-gray-900">
                        {cert.employee.firstName} {cert.employee.lastName}{" "}
                        <span className="font-mono text-[11px] text-gray-500">({cert.certificateNo})</span>
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {cert.issuingAuthority} • Expires {new Date(cert.expiresAt).toISOString().slice(0, 10)}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {cert.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "audit" && canApprove && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="font-bold text-gray-900 text-sm">Recent Compliance & HR Audit Trail</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {initialAudits.length === 0 ? (
              <div className="py-8 text-center text-xs text-gray-400">No audit entries logged yet.</div>
            ) : (
              initialAudits.map((log) => (
                <div key={log.id} className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-bold text-gray-900">{log.action}</span>{" "}
                    <span className="text-gray-600">— {log.details || log.entityType}</span>
                    <div className="text-[11px] text-gray-400">
                      By {log.actorName} ({log.actorRole})
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-gray-500">
                    {new Date(log.createdAt).toISOString().slice(0, 19).replace("T", " ")}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
