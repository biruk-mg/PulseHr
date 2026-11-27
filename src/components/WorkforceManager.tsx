"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  CalendarClock,
  UserPlus,
  CheckCircle2,
  X,
  Clock,
} from "lucide-react";

interface BranchOption {
  id: string;
  name: string;
  code?: string;
}

interface DepartmentOption {
  id: string;
  name: string;
  branchId?: string | null;
}

interface ShiftOption {
  id: string;
  name: string;
  startTime?: string;
  endTime?: string;
  graceMinutes?: number;
  breakMinutes?: number;
  isOvernight?: boolean;
  branchId?: string | null;
}

interface EmployeeRow {
  id: string;
  employeeCode: string;
  biometricUserId: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  role: string;
  jobTitle?: string | null;
  branchName?: string | null;
  departmentName?: string | null;
  baseSalaryEtb?: number;
  allowanceEtb?: number;
  serviceChargePoints?: number;
  defaultShiftName?: string | null;
  restDay?: string | null;
}

const DAYS_OF_WEEK = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];

function asText(val: unknown, fallback = ""): string {
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  if (val && typeof val === "object" && "message" in val) {
    return String((val as { message?: unknown }).message ?? fallback);
  }
  return fallback;
}

export function WorkforceManager({
  role = "HR_MANAGER",
  branches = [],
  departments = [],
  initialShifts = [],
  employees = [],
  searchQuery = "",
}: {
  role?: string;
  branches?: BranchOption[];
  departments?: DepartmentOption[];
  initialShifts?: ShiftOption[];
  employees?: EmployeeRow[];
  searchQuery?: string;
}) {
  const router = useRouter();
  const canCreateStaff = role === "SUPER_ADMIN" || role === "HR_MANAGER";

  const [activeTab, setActiveTab] = useState<"roster" | "shifts">("roster");
  const [modalOpen, setModalOpen] = useState(false);

  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Employee creation state
  const [employeeCode, setEmployeeCode] = useState("");
  const [biometricUserId, setBiometricUserId] = useState("");
  const [empRole, setEmpRole] = useState("EMPLOYEE");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [departmentId, setDepartmentId] = useState(departments[0]?.id ?? "");
  const [baseSalaryEtb, setBaseSalaryEtb] = useState("5000");
  const [allowanceEtb, setAllowanceEtb] = useState("0");
  const [serviceChargePoints, setServiceChargePoints] = useState("0");
  const [shiftTemplateId, setShiftTemplateId] = useState(initialShifts[0]?.id ?? "");
  const [restDay, setRestDay] = useState("SUNDAY");
  const [creatingEmp, setCreatingEmp] = useState(false);

  // Shift template creation state
  const [shiftBranchId, setShiftBranchId] = useState(branches[0]?.id ?? "");
  const [shiftName, setShiftName] = useState("");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("17:00");
  const [graceMinutes, setGraceMinutes] = useState(10);
  const [breakMinutes, setBreakMinutes] = useState(60);
  const [isOvernight, setIsOvernight] = useState(false);
  const [savingShift, setSavingShift] = useState(false);

  useEffect(() => {
    const openHandler = () => {
      setErrorMsg(null);
      setNotice(null);
      setActiveTab("roster");
      setModalOpen(true);
    };
    window.addEventListener("pulsehr:open-add-employee", openHandler);
    const params = new URLSearchParams(window.location.search);
    if (params.get("addEmployee") === "1") {
      openHandler();
      params.delete("addEmployee");
      const nextUrl = window.location.pathname + (params.toString() ? "?" + params.toString() : "");
      window.history.replaceState({}, "", nextUrl);
    }
    return () => window.removeEventListener("pulsehr:open-add-employee", openHandler);
  }, []);

  useEffect(() => {
    if (!branchId && branches[0]?.id) setBranchId(branches[0].id);
    if (!shiftBranchId && branches[0]?.id) setShiftBranchId(branches[0].id);
  }, [branches, branchId, shiftBranchId]);

  useEffect(() => {
    if (!departmentId && departments[0]?.id) setDepartmentId(departments[0].id);
  }, [departments, departmentId]);

  useEffect(() => {
    if (!shiftTemplateId && initialShifts[0]?.id) setShiftTemplateId(initialShifts[0].id);
  }, [initialShifts, shiftTemplateId]);

  function applyHalfDayHrPreset() {
    setShiftName("Half-Day HR (8am–12pm)");
    setStartTime("08:00");
    setEndTime("12:00");
    setBreakMinutes(0);
    setGraceMinutes(10);
    setIsOvernight(false);
  }

  async function handleCreateEmployee(e: React.FormEvent) {
    e.preventDefault();
    setCreatingEmp(true);
    setNotice(null);
    setErrorMsg(null);

    try {
      const payload = {
        employeeCode: employeeCode.trim() || undefined,
        biometricUserId: biometricUserId.trim(),
        role: empRole,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        jobTitle: jobTitle.trim() || "Staff",
        branchId: branchId || null,
        departmentId: departmentId || null,
        baseSalaryEtb: Number(baseSalaryEtb) || 0,
        allowanceEtb: Number(allowanceEtb) || 0,
        serviceChargePoints: Number(serviceChargePoints) || 0,
        shiftTemplateId: shiftTemplateId || null,
        restDay,
      };

      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(asText(data?.error, "Could not create employee (HTTP " + res.status + ")"));
        return;
      }

      setEmployeeCode("");
      setBiometricUserId("");
      setFirstName("");
      setLastName("");
      setPhone("");
      setEmail("");
      setJobTitle("");
      setModalOpen(false);
      setNotice("Employee created and added to roster.");
      router.refresh();
    } catch (err) {
      setErrorMsg(asText(err, "Network error creating employee"));
    } finally {
      setCreatingEmp(false);
    }
  }

  async function handleCreateShift(e: React.FormEvent) {
    e.preventDefault();
    if (!shiftName.trim() || !shiftBranchId) return;
    setSavingShift(true);
    setNotice(null);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: shiftBranchId,
          name: shiftName.trim(),
          startTime,
          endTime,
          graceMinutes,
          breakMinutes,
          isOvernight,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(asText(data?.error, "Could not create shift schedule"));
        return;
      }
      setShiftName("");
      setNotice("Shift schedule created.");
      router.refresh();
    } catch (err) {
      setErrorMsg(asText(err, "Network error creating shift schedule"));
    } finally {
      setSavingShift(false);
    }
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredEmployees = employees.filter((emp) => {
    if (!normalizedQuery) return true;
    const hay = [
      emp.employeeCode,
      emp.biometricUserId,
      emp.firstName,
      emp.lastName,
      emp.phone,
      emp.email,
      emp.jobTitle,
      emp.branchName,
      emp.departmentName,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(normalizedQuery);
  });

  const branchDepartments = branchId
    ? departments.filter((d) => !d.branchId || d.branchId === branchId)
    : departments;

  return (
    <div className="space-y-5">
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{asText(notice)}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
          <span>{asText(errorMsg)}</span>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-gray-900">
              People Directory, Custom Shift Builder & Weekly Rest Days ({filteredEmployees.length})
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Assign shifts, staggered rest days, or onboard staff directly into PostgreSQL.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("roster")}
              className={
                activeTab === "roster"
                  ? "px-3 py-1.5 rounded-lg bg-[#260D29] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  : "px-3 py-1.5 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-semibold inline-flex items-center gap-1.5"
              }
            >
              <Users className="w-3.5 h-3.5" />
              Workforce ({employees.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("shifts")}
              className={
                activeTab === "shifts"
                  ? "px-3 py-1.5 rounded-lg bg-[#260D29] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  : "px-3 py-1.5 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-semibold inline-flex items-center gap-1.5"
              }
            >
              <CalendarClock className="w-3.5 h-3.5" />
              Shift Templates ({initialShifts.length})
            </button>

            {canCreateStaff && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setNotice(null);
                  setModalOpen(true);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#260D29] hover:bg-[#3A143E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add Employee
              </button>
            )}
          </div>
        </div>

        {activeTab === "roster" ? (
          <div className="divide-y divide-gray-100">
            {filteredEmployees.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-500">
                No matching employees found. Click <strong>Add Employee</strong> to create one.
              </div>
            ) : (
              filteredEmployees.map((emp) => (
                <div
                  key={emp.id}
                  className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs hover:bg-gray-50/60"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900">
                        {emp.firstName} {emp.lastName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-semibold text-[10px]">
                        {emp.employeeCode} • Bio #{emp.biometricUserId}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#260D29]/10 text-[#260D29] font-semibold text-[10px]">
                        {emp.role}
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-500 mt-1">
                      {emp.jobTitle || "Staff"}
                      {emp.branchName ? " • " + emp.branchName : ""}
                      {emp.departmentName ? " (" + emp.departmentName + ")" : ""}
                      {emp.phone ? " • " + emp.phone : ""}
                      {emp.email ? " • " + emp.email : ""}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-semibold text-gray-900">
                      ETB {Number(emp.baseSalaryEtb ?? 0).toLocaleString()} / mo
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      {emp.defaultShiftName || "Default Shift"} • Rest: {emp.restDay || "SUNDAY"}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleCreateShift}
              className="border border-gray-200 rounded-xl p-4 space-y-3 bg-gray-50/40"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#260D29]" />
                  <h3 className="text-xs font-bold text-gray-900">Create Shift Schedule</h3>
                </div>
                <button
                  type="button"
                  onClick={applyHalfDayHrPreset}
                  className="px-2.5 py-1 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-[11px] font-semibold text-gray-800"
                >
                  Half-Day HR (8am–12pm, 4h)
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                  Location / Branch
                </label>
                <select
                  required
                  value={shiftBranchId}
                  onChange={(e) => setShiftBranchId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                  Shift Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Half-Day HR (8am–12pm)"
                  value={shiftName}
                  onChange={(e) => setShiftName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Grace (mins)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={graceMinutes}
                    onChange={(e) => setGraceMinutes(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Break (mins)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    value={breakMinutes}
                    onChange={(e) => setBreakMinutes(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isOvernight}
                  onChange={(e) => setIsOvernight(e.target.checked)}
                  className="accent-[#260D29]"
                />
                Overnight shift
              </label>

              <button
                type="submit"
                disabled={savingShift}
                className="w-full py-2 rounded-lg bg-[#260D29] hover:bg-[#3A143E] text-white text-xs font-semibold"
              >
                {savingShift ? "Saving Shift..." : "Save Shift Schedule"}
              </button>
            </form>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-gray-900">Configured Shift Schedules</h3>
              <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl bg-white px-4">
                {initialShifts.length === 0 ? (
                  <p className="py-4 text-xs text-gray-400">No shift schedules created yet.</p>
                ) : (
                  initialShifts.map((s) => (
                    <div key={s.id} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-gray-900">{s.name}</div>
                        <div className="text-[11px] text-gray-500">
                          Grace: {Number(s.graceMinutes ?? 0)}m • Break: {Number(s.breakMinutes ?? 0)}m
                        </div>
                      </div>
                      <div className="font-semibold text-[#260D29]">
                        {s.startTime || "08:00"} – {s.endTime || "17:00"}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pop-Out Modal Card for Adding an Employee */}
      {modalOpen && canCreateStaff && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-gray-200 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-gray-900">Onboard New Employee</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Phone number required; work email optional. Maps Biometric ID, branch, department & shift.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateEmployee} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Employee Code</label>
                  <input
                    type="text"
                    placeholder="e.g., EMP-002"
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Biometric Device User ID
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., 002"
                    value={biometricUserId}
                    onChange={(e) => setBiometricUserId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">System Role</label>
                  <select
                    value={empRole}
                    onChange={(e) => setEmpRole(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
                  >
                    <option value="EMPLOYEE">EMPLOYEE</option>
                    <option value="HR_MANAGER">HR_MANAGER</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">First Name</label>
                  <input
                    type="text"
                    required
                    placeholder="First name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Last Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Last name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    required
                    placeholder="+251 91 100 0000"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Work Email <span className="text-gray-400 font-normal">(optional)</span>
                  </label>
                  <input
                    type="email"
                    placeholder="optional@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Job Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Cashier, HR Officer"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Branch / Location</label>
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
                  >
                    <option value="">Select branch...</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Department</label>
                  <select
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
                  >
                    <option value="">Select department...</option>
                    {branchDepartments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Base Monthly Salary (ETB)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={baseSalaryEtb}
                    onChange={(e) => setBaseSalaryEtb(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Transport Allowance (ETB)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={allowanceEtb}
                    onChange={(e) => setAllowanceEtb(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Service Charge Points
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={serviceChargePoints}
                    onChange={(e) => setServiceChargePoints(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Default Shift Template
                  </label>
                  <select
                    value={shiftTemplateId}
                    onChange={(e) => setShiftTemplateId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
                  >
                    <option value="">Select shift...</option>
                    {initialShifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Staggered Weekly Rest Day
                  </label>
                  <select
                    value={restDay}
                    onChange={(e) => setRestDay(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
                  >
                    {DAYS_OF_WEEK.map((day) => (
                      <option key={day} value={day}>
                        {day}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-gray-700 font-semibold hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingEmp}
                  className="px-5 py-2 rounded-lg bg-[#260D29] hover:bg-[#3A143E] text-white font-semibold"
                >
                  {creatingEmp ? "Creating..." : "Create Employee & Assign Roster"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
