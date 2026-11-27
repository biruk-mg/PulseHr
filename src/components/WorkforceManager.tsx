"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Clock, Plus, UserPlus, CheckCircle2 } from "lucide-react";

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as const;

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

interface Props {
  role: string;
  branches: { id: string; name: string }[];
  departments: { id: string; name: string }[];
  initialShifts: ShiftItem[];
  initialEmployees: EmployeeItem[];
}

export function WorkforceManager({
  role,
  branches,
  departments,
  initialShifts,
  initialEmployees,
}: Props) {
  const router = useRouter();
  const canManageShifts = ["SUPER_ADMIN", "HR_MANAGER", "BRANCH_MANAGER", "DEPARTMENT_MANAGER"].includes(role);
  const canCreateStaff = ["SUPER_ADMIN", "HR_MANAGER"].includes(role);

  const [activeTab, setActiveTab] = useState<"directory" | "shifts" | "onboard">("directory");
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // New Shift Template Form State
  const [shiftName, setShiftName] = useState("");
  const [shiftCode, setShiftCode] = useState("");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("17:00");
  const [isSplitShift, setIsSplitShift] = useState(false);
  const [secondStartTime, setSecondStartTime] = useState("18:00");
  const [secondEndTime, setSecondEndTime] = useState("22:30");
  const [isOvernight, setIsOvernight] = useState(false);

  // New Employee Form State
  const [empCode, setEmpCode] = useState("");
  const [bioId, setBioId] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [empRole, setEmpRole] = useState("EMPLOYEE");
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [departmentId, setDepartmentId] = useState(departments[0]?.id ?? "");
  const [baseSalaryEtb, setBaseSalaryEtb] = useState("10000");
  const [transportAllowanceEtb, setTransportAllowanceEtb] = useState("600");
  const [serviceChargePoints, setServiceChargePoints] = useState("1");
  const [shiftTemplateId, setShiftTemplateId] = useState(initialShifts[0]?.id ?? "");
  const [weeklyRestDay, setWeeklyRestDay] = useState("WEDNESDAY");

  // Quick Roster Modal/Inline Editor State
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
  const [draftRestDay, setDraftRestDay] = useState<string>("SUNDAY");
  const [draftShiftId, setDraftShiftId] = useState<string>(initialShifts[0]?.id ?? "");

  async function handleCreateShift(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setBanner(null);

    try {
      const res = await fetch("/api/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: shiftName,
          code: shiftCode,
          startTime,
          endTime,
          isSplitShift,
          secondStartTime: isSplitShift ? secondStartTime : null,
          secondEndTime: isSplitShift ? secondEndTime : null,
          isOvernight,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json?.error?.message || "Failed to create shift");
      } else {
        setBanner(`Created custom shift "${json.data.name}" (${json.data.code})`);
        setShiftName("");
        setShiftCode("");
        setActiveTab("shifts");
        router.refresh();
      }
    } catch {
      setError("Network error creating shift");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateEmployee(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setBanner(null);

    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeCode: empCode,
          biometricUserId: bioId,
          firstName,
          lastName,
          email,
          jobTitle,
          role: empRole,
          branchId,
          departmentId,
          baseSalaryEtb: Number(baseSalaryEtb),
          transportAllowanceEtb: Number(transportAllowanceEtb),
          serviceChargePoints: Number(serviceChargePoints),
          shiftTemplateId,
          weeklyRestDay,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json?.error?.message || "Failed to add employee");
      } else {
        setBanner(`Added ${json.data.firstName} ${json.data.lastName} (${json.data.employeeCode}) with ${weeklyRestDay} rest day`);
        setEmpCode("");
        setBioId("");
        setFirstName("");
        setLastName("");
        setEmail("");
        setJobTitle("");
        setActiveTab("directory");
        router.refresh();
      }
    } catch {
      setError("Network error creating employee");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveSchedule(employeeId: string) {
    setSubmitting(true);
    setError(null);
    setBanner(null);

    const schedules = DAYS.map((day) => ({
      dayOfWeek: day,
      isWeeklyRestDay: day === draftRestDay,
      shiftTemplateId: day === draftRestDay ? null : draftShiftId,
    }));

    try {
      const res = await fetch(`/api/employees/${employeeId}/schedule`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schedules }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json?.error?.message || "Failed to update weekly roster");
      } else {
        setBanner("Updated employee shift template and staggered weekly rest day");
        setEditingEmployeeId(null);
        router.refresh();
      }
    } catch {
      setError("Network error updating schedule");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
        <button
          onClick={() => setActiveTab("directory")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
            activeTab === "directory"
              ? "bg-brand-plum text-white"
              : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
          }`}
        >
          Workforce & Weekly Rosters ({initialEmployees.length})
        </button>

        <button
          onClick={() => setActiveTab("shifts")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 ${
            activeTab === "shifts"
              ? "bg-brand-plum text-white"
              : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          Shift Templates ({initialShifts.length})
        </button>

        {canCreateStaff && (
          <button
            onClick={() => setActiveTab("onboard")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 ${
              activeTab === "onboard"
                ? "bg-brand-plum text-white"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add Employee
          </button>
        )}
      </div>

      {banner && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {banner}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
          {error}
        </div>
      )}

      {/* TAB 1: WORKFORCE DIRECTORY & INLINE SHIFT/REST-DAY EDITOR */}
      {activeTab === "directory" && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Active Staff & Assigned Custom Shifts</h2>
            <span className="text-xs text-gray-500">Per-Employee Staggered Rest Days</span>
          </div>

          <div className="divide-y divide-gray-100">
            {initialEmployees.map((emp) => {
              const restDay = emp.weeklySchedules.find((s) => s.isWeeklyRestDay)?.dayOfWeek ?? "NONE";
              const primarySchedule = emp.weeklySchedules.find((s) => s.shiftTemplate);
              const primaryShiftName = primarySchedule?.shiftTemplate?.name ?? "Unassigned";
              const isEditing = editingEmployeeId === emp.id;

              return (
                <div key={emp.id} className="px-6 py-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-gray-900">
                        {emp.firstName} {emp.lastName}{" "}
                        <span className="text-xs font-normal text-gray-500">
                          ({emp.employeeCode} • Bio ID: {emp.biometricUserId})
                        </span>
                      </p>
                      <p className="text-sm text-gray-600">
                        {emp.jobTitle} • {emp.department?.name} • {emp.branch?.name}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right text-xs space-y-1">
                        <div className="font-medium text-brand-plum">{primaryShiftName}</div>
                        <div className="text-gray-500">
                          Rest Day: <span className="font-semibold text-gray-800">{restDay}</span> •{" "}
                          {emp.baseSalaryEtb !== null ? (
                            <span className="font-semibold text-gray-800">
                              Base: ETB {emp.baseSalaryEtb.toLocaleString()}
                            </span>
                          ) : (
                            <span className="italic text-gray-400">Salary Masked (RBAC)</span>
                          )}
                        </div>
                      </div>

                      {canManageShifts && (
                        <button
                          onClick={() => {
                            if (isEditing) {
                              setEditingEmployeeId(null);
                            } else {
                              setEditingEmployeeId(emp.id);
                              setDraftRestDay(restDay !== "NONE" ? restDay : "SUNDAY");
                              setDraftShiftId(primarySchedule?.shiftTemplateId || initialShifts[0]?.id || "");
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg border border-gray-300 hover:border-brand-plum text-xs font-semibold text-gray-700 inline-flex items-center gap-1"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          {isEditing ? "Close" : "Assign Shift"}
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 flex flex-wrap items-end gap-4">
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                          Assigned Shift Template
                        </label>
                        <select
                          value={draftShiftId}
                          onChange={(e) => setDraftShiftId(e.target.value)}
                          className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
                        >
                          {initialShifts.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.startTime}-{s.endTime})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                          Weekly Rest Day (2.0x OT if worked)
                        </label>
                        <select
                          value={draftRestDay}
                          onChange={(e) => setDraftRestDay(e.target.value)}
                          className="px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
                        >
                          {DAYS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        disabled={submitting}
                        onClick={() => handleSaveSchedule(emp.id)}
                        className="px-4 py-2 rounded-lg bg-brand-plum hover:bg-brand-plumHover text-white text-xs font-semibold"
                      >
                        {submitting ? "Saving..." : "Save Weekly Schedule"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: SHIFT TEMPLATES LIST & BUILDER */}
      {activeTab === "shifts" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="font-semibold text-gray-900">Organization Shift Templates</h2>
              <p className="text-xs text-gray-500">Supports Standard, Overnight & Hospitality Split Shifts</p>
            </div>
            <div className="divide-y divide-gray-100">
              {initialShifts.map((shift) => (
                <div key={shift.id} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold text-gray-900 flex items-center gap-2">
                      {shift.name}
                      <span className="text-[11px] px-2 py-0.5 rounded bg-gray-100 text-gray-600 font-mono">
                        {shift.code}
                      </span>
                      {shift.isSplitShift && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                          SPLIT SHIFT
                        </span>
                      )}
                      {shift.isOvernight && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-semibold">
                          OVERNIGHT
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 mt-1">
                      Block 1: <strong>{shift.startTime} – {shift.endTime}</strong>
                      {shift.isSplitShift && shift.secondStartTime && shift.secondEndTime && (
                        <> • Block 2: <strong>{shift.secondStartTime} – {shift.secondEndTime}</strong></>
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {canManageShifts && (
            <form
              onSubmit={handleCreateShift}
              className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 h-fit"
            >
              <h3 className="font-semibold text-gray-900 text-sm flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-brand-plum" />
                Create Custom Shift
              </h3>

              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Shift Name</label>
                <input
                  required
                  placeholder="e.g., Night Bar & Lounge"
                  value={shiftName}
                  onChange={(e) => setShiftName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Short Code</label>
                <input
                  required
                  placeholder="e.g., BAR-NIGHT"
                  value={shiftCode}
                  onChange={(e) => setShiftCode(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg uppercase"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Start Time</label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">End Time</label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-gray-700 pt-1">
                <input
                  type="checkbox"
                  checked={isSplitShift}
                  onChange={(e) => setIsSplitShift(e.target.checked)}
                />
                Split Shift (Two service windows per day)
              </label>

              {isSplitShift && (
                <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-amber-50/70 border border-amber-200">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">2nd Start</label>
                    <input
                      type="time"
                      value={secondStartTime}
                      onChange={(e) => setSecondStartTime(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">2nd End</label>
                    <input
                      type="time"
                      value={secondEndTime}
                      onChange={(e) => setSecondEndTime(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded bg-white"
                    />
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-gray-700">
                <input
                  type="checkbox"
                  checked={isOvernight}
                  onChange={(e) => setIsOvernight(e.target.checked)}
                />
                Crosses midnight (Overnight / 1.75x Night OT rules)
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2 rounded-lg bg-brand-plum hover:bg-brand-plumHover text-white text-xs font-semibold"
              >
                {submitting ? "Saving..." : "Save Shift Template"}
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: ONBOARD NEW EMPLOYEE */}
      {activeTab === "onboard" && canCreateStaff && (
        <form
          onSubmit={handleCreateEmployee}
          className="bg-white border border-gray-200 rounded-xl p-6 max-w-3xl space-y-4"
        >
          <div>
            <h2 className="font-semibold text-gray-900">Onboard New Employee</h2>
            <p className="text-xs text-gray-500">
              Creates login credentials (default password: Pass1234!), ZKTeco Biometric ID mapping, and 7-day shift roster.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Employee Code</label>
              <input
                required
                placeholder="EMP-004"
                value={empCode}
                onChange={(e) => setEmpCode(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg uppercase"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Biometric Device User ID</label>
              <input
                required
                placeholder="104"
                value={bioId}
                onChange={(e) => setBioId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">System Role</label>
              <select
                value={empRole}
                onChange={(e) => setEmpRole(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="EMPLOYEE">EMPLOYEE</option>
                <option value="DEPARTMENT_MANAGER">DEPARTMENT_MANAGER</option>
                <option value="BRANCH_MANAGER">BRANCH_MANAGER</option>
                <option value="HR_MANAGER">HR_MANAGER</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">First Name</label>
              <input
                required
                placeholder="Meron"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Last Name</label>
              <input
                required
                placeholder="Alemu"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Work Email</label>
              <input
                type="email"
                required
                placeholder="meron.alemu@habeshatable.et"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Job Title</label>
              <input
                required
                placeholder="Barista & Cashier"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Branch</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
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
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Department</label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Base Monthly Salary (ETB)</label>
              <input
                type="number"
                required
                value={baseSalaryEtb}
                onChange={(e) => setBaseSalaryEtb(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Transport Allowance (ETB)</label>
              <input
                type="number"
                value={transportAllowanceEtb}
                onChange={(e) => setTransportAllowanceEtb(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Service Charge Points</label>
              <input
                type="number"
                step="0.5"
                value={serviceChargePoints}
                onChange={(e) => setServiceChargePoints(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Default Shift Template</label>
              <select
                value={shiftTemplateId}
                onChange={(e) => setShiftTemplateId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              >
                {initialShifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.startTime}-{s.endTime})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">Staggered Weekly Rest Day</label>
              <select
                value={weeklyRestDay}
                onChange={(e) => setWeeklyRestDay(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-lg bg-brand-plum hover:bg-brand-plumHover text-white text-xs font-semibold"
          >
            {submitting ? "Creating Employee..." : "Create Employee & Assign Roster"}
          </button>
        </form>
      )}
    </div>
  );
}
