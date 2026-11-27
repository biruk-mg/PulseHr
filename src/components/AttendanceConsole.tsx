"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, RefreshCw, CheckCircle2 } from "lucide-react";

interface EmployeeOption {
  id: string;
  biometricUserId: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
}

interface AttendanceRow {
  id: string;
  workDate: string;
  workedMinutes: number;
  otDay150Minutes: number;
  otNight175Mins: number;
  otRestDay200Mins: number;
  otHoliday250Mins: number;
  status: string;
  employee: {
    employeeCode: string;
    biometricUserId: string;
    firstName: string;
    lastName: string;
    jobTitle: string;
  };
}

function fmtHours(mins: number): string {
  return (mins / 60).toFixed(2) + "h";
}

export function AttendanceConsole({
  employees,
  records,
}: {
  employees: EmployeeOption[];
  records: AttendanceRow[];
}) {
  const router = useRouter();
  const [bioUserId, setBioUserId] = useState(employees[0]?.biometricUserId ?? "101");
  const [workDateStr, setWorkDateStr] = useState(new Date().toISOString().slice(0, 10));
  const [inTime, setInTime] = useState("08:30");
  const [outTime, setOutTime] = useState("19:30");
  const [punchType, setPunchType] = useState<"CHECK_IN" | "CHECK_OUT">("CHECK_IN");
  const [singleClock, setSingleClock] = useState(new Date().toISOString().slice(0, 16));
  const [mode, setMode] = useState<"pair" | "single">("pair");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSimulateDayShift(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setError(null);

    try {
      const startIso = new Date(`${workDateStr}T${inTime}:00+03:00`).toISOString();
      const endIso = new Date(`${workDateStr}T${outTime}:00+03:00`).toISOString();

      const res = await fetch("/api/biometric/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceSerial: "ZK-ADDIS-01",
          punches: [
            { biometricUserId: bioUserId, punchTime: startIso, punchType: "CHECK_IN" },
            { biometricUserId: bioUserId, punchTime: endIso, punchType: "CHECK_OUT" },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json?.error?.message || "Failed to ingest biometric punches");
      } else {
        setMessage(`Ingested IN (${inTime}) & OUT (${outTime}) for Bio ID ${bioUserId} and calculated Ethiopian OT`);
        router.refresh();
      }
    } catch {
      setError("Network error sending biometric punches");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSinglePunch(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setError(null);

    try {
      const iso = new Date(singleClock).toISOString();
      const res = await fetch("/api/biometric/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          biometricUserId: bioUserId,
          punchTime: iso,
          punchType,
          deviceSerial: "ZK-ADDIS-01",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json?.error?.message || "Punch ingestion failed");
      } else {
        setMessage(`Recorded ${punchType} punch for Bio ID ${bioUserId}`);
        router.refresh();
      }
    } catch {
      setError("Network error recording punch");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecomputeAll() {
    setSubmitting(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workDate: new Date(`${workDateStr}T12:00:00+03:00`).toISOString() }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setMessage(`Recomputed attendance & overtime for ${json.data.recomputedCount} staff`);
        router.refresh();
      }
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

      <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-gray-900 flex items-center gap-2">
              <Fingerprint className="w-4 h-4 text-brand-plum" />
              ZKTeco Biometric Punch Simulator & Webhook Tester
            </h2>
            <p className="text-xs text-gray-500">
              Posts to <code className="bg-gray-100 px-1.5 py-0.5 rounded">/api/biometric/webhook</code> and automatically calculates 1.5x, 1.75x night, 2.0x rest day & 2.5x holiday OT.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode("pair")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mode === "pair" ? "bg-brand-plum text-white" : "bg-gray-100 text-gray-700"
              }`}
            >
              Simulate Shift Pair
            </button>
            <button
              type="button"
              onClick={() => setMode("single")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mode === "single" ? "bg-brand-plum text-white" : "bg-gray-100 text-gray-700"
              }`}
            >
              Single Punch
            </button>
            <button
              type="button"
              onClick={handleRecomputeAll}
              disabled={submitting}
              className="px-3 py-1.5 rounded-lg border border-gray-300 hover:bg-gray-50 text-xs font-semibold text-gray-700 inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Recompute Day
            </button>
          </div>
        </div>

        {mode === "pair" ? (
          <form onSubmit={handleSimulateDayShift} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Employee (Bio ID)</label>
              <select
                value={bioUserId}
                onChange={(e) => setBioUserId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.biometricUserId}>
                    {emp.firstName} {emp.lastName} (Bio #{emp.biometricUserId})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Work Date</label>
              <input
                type="date"
                required
                value={workDateStr}
                onChange={(e) => setWorkDateStr(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Clock In (EAT)</label>
              <input
                type="time"
                required
                value={inTime}
                onChange={(e) => setInTime(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Clock Out (EAT)</label>
              <input
                type="time"
                required
                value={outTime}
                onChange={(e) => setOutTime(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="py-2 px-4 rounded-lg bg-brand-plum hover:bg-brand-plumHover text-white text-xs font-semibold"
            >
              {submitting ? "Processing..." : "Ingest & Compute OT"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSinglePunch} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Employee (Bio ID)</label>
              <select
                value={bioUserId}
                onChange={(e) => setBioUserId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.biometricUserId}>
                    {emp.firstName} {emp.lastName} (Bio #{emp.biometricUserId})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Punch Type</label>
              <select
                value={punchType}
                onChange={(e) => setPunchType(e.target.value as "CHECK_IN" | "CHECK_OUT")}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="CHECK_IN">CHECK_IN</option>
                <option value="CHECK_OUT">CHECK_OUT</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Timestamp</label>
              <input
                type="datetime-local"
                required
                value={singleClock}
                onChange={(e) => setSingleClock(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="py-2 px-4 rounded-lg bg-brand-plum hover:bg-brand-plumHover text-white text-xs font-semibold"
            >
              {submitting ? "Sending..." : "Send Punch"}
            </button>
          </form>
        )}
      </div>

      {/* Computed Attendance & Overtime Table */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">Computed Attendance & Overtime Ledger ({records.length})</h2>
          <span className="text-xs text-gray-500">Ethiopian Labour Proclamation Multipliers</span>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-gray-600">
              <th className="py-3 px-4 font-semibold">Date</th>
              <th className="py-3 px-4 font-semibold">Employee</th>
              <th className="py-3 px-4 font-semibold">Worked</th>
              <th className="py-3 px-4 font-semibold text-amber-800">1.5x OT</th>
              <th className="py-3 px-4 font-semibold text-purple-800">1.75x Night</th>
              <th className="py-3 px-4 font-semibold text-blue-800">2.0x Rest</th>
              <th className="py-3 px-4 font-semibold text-rose-800">2.5x Holiday</th>
              <th className="py-3 px-4 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {records.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-gray-400">
                  No attendance records yet. Use the ZKTeco Punch Simulator above to ingest a shift.
                </td>
              </tr>
            ) : (
              records.map((rec) => (
                <tr key={rec.id} className="hover:bg-gray-50/70">
                  <td className="py-3 px-4 font-mono text-gray-700">
                    {new Date(rec.workDate).toISOString().slice(0, 10)}
                  </td>
                  <td className="py-3 px-4 font-medium text-gray-900">
                    {rec.employee.firstName} {rec.employee.lastName}{" "}
                    <span className="text-gray-400">(#{rec.employee.biometricUserId})</span>
                  </td>
                  <td className="py-3 px-4 font-semibold">{fmtHours(rec.workedMinutes)}</td>
                  <td className="py-3 px-4 font-semibold text-amber-700">{fmtHours(rec.otDay150Minutes)}</td>
                  <td className="py-3 px-4 font-semibold text-purple-700">{fmtHours(rec.otNight175Mins)}</td>
                  <td className="py-3 px-4 font-semibold text-blue-700">{fmtHours(rec.otRestDay200Mins)}</td>
                  <td className="py-3 px-4 font-semibold text-rose-700">{fmtHours(rec.otHoliday250Mins)}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-semibold text-[11px]">
                      {rec.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
