"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  FolderTree,
  Clock,
  Plus,
  CheckCircle2,
  UserPlus,
  Trash2,
} from "lucide-react";

interface DepartmentItem {
  id: string;
  name: string;
  branchId: string | null;
}

interface ShiftItem {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  graceMinutes: number;
  isOvernight: boolean;
  branchId?: string | null;
}

interface BranchItem {
  id: string;
  name: string;
  code: string;
  address: string | null;
  departments: DepartmentItem[];
  shifts?: ShiftItem[];
}

interface ClientOrgItem {
  id: string;
  name: string;
  slug: string;
  industry: string;
  _count?: {
    employees?: number;
    branches?: number;
    departments?: number;
  };
}

function asText(val: unknown, fallback = ""): string {
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  if (val && typeof val === "object" && "message" in val) {
    return String((val as { message?: unknown }).message ?? fallback);
  }
  return fallback;
}

export function OrgSetupManager({
  canManage,
  isSuperAdmin = false,
  branches = [],
  shifts = [],
  clientOrgs = [],
  currentOrgId = "",
}: {
  canManage: boolean;
  isSuperAdmin?: boolean;
  branches: BranchItem[];
  shifts: ShiftItem[];
  clientOrgs?: ClientOrgItem[];
  currentOrgId?: string;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("RESTAURANT_HOSPITALITY");
  const [hrFirstName, setHrFirstName] = useState("");
  const [hrLastName, setHrLastName] = useState("");
  const [hrEmail, setHrEmail] = useState("");
  const [hrPassword, setHrPassword] = useState("");
  const [onboarding, setOnboarding] = useState(false);

  const [branchName, setBranchName] = useState("");
  const [branchAddress, setBranchAddress] = useState("");
  const [savingBranch, setSavingBranch] = useState(false);

  const [selectedBranchId, setSelectedBranchId] = useState(branches[0]?.id || "");
  const [deptName, setDeptName] = useState("");
  const [savingDept, setSavingDept] = useState(false);

  const [shiftBranchId, setShiftBranchId] = useState(branches[0]?.id || "");
  const [shiftName, setShiftName] = useState("");
  const [startTime, setStartTime] = useState("08:30");
  const [endTime, setEndTime] = useState("17:30");
  const [breakMinutes, setBreakMinutes] = useState(60);
  const [graceMinutes, setGraceMinutes] = useState(10);
  const [isOvernight, setIsOvernight] = useState(false);
  const [savingShift, setSavingShift] = useState(false);

  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  async function handleOnboardClient(e: React.FormEvent) {
    e.preventDefault();
    setOnboarding(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName,
          industry,
          hrFirstName,
          hrLastName,
          hrEmail,
          hrPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(asText(data?.error, "Could not onboard company and HR account"));
        return;
      }
      const createdEmail = asText(data?.data?.hrAccount?.email, hrEmail);
      const createdCompany = asText(data?.data?.organization?.name, companyName);
      setCompanyName("");
      setHrFirstName("");
      setHrLastName("");
      setHrEmail("");
      setHrPassword("");
      setNotice("Onboarded " + createdCompany + " with HR login (" + createdEmail + ").");
      router.refresh();
    } finally {
      setOnboarding(false);
    }
  }

  async function handleDeleteCompany(orgId: string, label: string) {
    setDeletingKey("org-" + orgId);
    setNotice(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/organizations/" + encodeURIComponent(orgId), {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(asText(data?.error, "Could not delete company"));
        return;
      }
      setNotice("Deleted company '" + label + "'.");
      router.refresh();
    } finally {
      setDeletingKey(null);
    }
  }

  async function handleCreateBranch(e: React.FormEvent) {
    e.preventDefault();
    if (!branchName.trim()) return;
    setSavingBranch(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/org/branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: branchName, address: branchAddress }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(asText(data?.error, "Could not create location"));
        return;
      }
      const newId = data?.data?.id ? String(data.data.id) : "";
      setBranchName("");
      setBranchAddress("");
      if (newId) {
        if (!selectedBranchId) setSelectedBranchId(newId);
        if (!shiftBranchId) setShiftBranchId(newId);
      }
      setNotice("Location / business unit added.");
      router.refresh();
    } finally {
      setSavingBranch(false);
    }
  }

  async function handleCreateDepartment(e: React.FormEvent) {
    e.preventDefault();
    if (!deptName.trim() || !selectedBranchId) return;
    setSavingDept(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/org/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branchId: selectedBranchId, name: deptName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(asText(data?.error, "Could not create department"));
        return;
      }
      setDeptName("");
      setNotice("Department added to selected location.");
      router.refresh();
    } finally {
      setSavingDept(false);
    }
  }

  async function handleDeleteDepartment(deptId: string, label: string) {
    setDeletingKey("dept-" + deptId);
    setNotice(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/org/departments/" + encodeURIComponent(deptId), {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(asText(data?.error, "Could not delete department"));
        return;
      }
      setNotice("Deleted department '" + label + "'.");
      router.refresh();
    } finally {
      setDeletingKey(null);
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
          name: shiftName,
          startTime,
          endTime,
          breakMinutes,
          graceMinutes,
          isOvernight,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(asText(data?.error, "Could not create shift"));
        return;
      }
      setShiftName("");
      setNotice("Shift timing added for selected location.");
      router.refresh();
    } finally {
      setSavingShift(false);
    }
  }

  async function handleDeleteShift(shiftId: string, label: string) {
    setDeletingKey("shift-" + shiftId);
    setNotice(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/shifts/" + encodeURIComponent(shiftId), {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(asText(data?.error, "Could not delete shift schedule"));
        return;
      }
      setNotice("Deleted shift schedule '" + label + "'.");
      router.refresh();
    } finally {
      setDeletingKey(null);
    }
  }

  const branchNameById = new Map(branches.map((b) => [b.id, b.name]));

  return (
    <div className="space-y-6">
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

      {isSuperAdmin && (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-5">
          <form onSubmit={handleOnboardClient} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#260D29]" />
                <h2 className="text-sm font-bold text-gray-900">
                  Super Admin: Onboard Client Company & Create HR Account
                </h2>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#260D29]/10 text-[#260D29]">
                SUPER_ADMIN
              </span>
            </div>
            <p className="text-[11px] text-gray-500">
              Create a new client workspace and provision their HR Manager login credentials right away.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Delmela Trading"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                  Sector Type
                </label>
                <select
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
                >
                  <option value="RESTAURANT_HOSPITALITY">Restaurant & Hospitality</option>
                  <option value="RETAIL_SUPERMARKET">Supermarket & Retail</option>
                  <option value="HOTEL_RESORT">Hotel & Spa</option>
                  <option value="CORPORATE_OFFICE">Corporate Office</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                  HR First Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ruhama"
                  value={hrFirstName}
                  onChange={(e) => setHrFirstName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                  HR Last Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Manager"
                  value={hrLastName}
                  onChange={(e) => setHrLastName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                  HR Login Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="ruhamadelmela@gmail.com"
                  value={hrEmail}
                  onChange={(e) => setHrEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="w-64">
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                  Initial HR Password (min 6 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Set HR password"
                  value={hrPassword}
                  onChange={(e) => setHrPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
                />
              </div>

              <button
                type="submit"
                disabled={onboarding}
                className="px-5 py-2 rounded-lg bg-[#260D29] hover:bg-[#3A143E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {onboarding ? "Creating Company & HR Login..." : "Create Company & HR Account"}
              </button>
            </div>
          </form>

          {clientOrgs.length > 0 && (
            <div className="pt-4 border-t border-gray-100 space-y-2">
              <h3 className="text-xs font-bold text-gray-800">Provisioned Client Companies</h3>
              <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-gray-50/40 px-3">
                {clientOrgs.map((co) => {
                  const isCurrent = co.id === currentOrgId;
                  const busy = deletingKey === "org-" + co.id;
                  return (
                    <div
                      key={asText(co.id)}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-gray-900">{asText(co.name)}</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600">
                            {asText(co.slug)}
                          </span>
                          {isCurrent && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                              Active Workspace
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-gray-500 mt-0.5">
                          {Number(co._count?.branches ?? 0)} locations •{" "}
                          {Number(co._count?.departments ?? 0)} departments •{" "}
                          {Number(co._count?.employees ?? 0)} staff
                        </div>
                      </div>

                      {!isCurrent && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteCompany(co.id, co.name)}
                          className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {busy ? "Deleting..." : "Delete Company"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {canManage && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* 1. Add Location / Business Unit */}
          <form
            onSubmit={handleCreateBranch}
            className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#260D29]" />
              <h2 className="text-sm font-bold text-gray-900">1. Add Location / Unit</h2>
            </div>
            <p className="text-[11px] text-gray-500">
              Create branches, outlets, or offices (e.g., Supermarket, Restaurant, Spa, Office).
            </p>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                Location / Unit Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Bole Branch"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                Address / Area (optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Bole Medhanialem"
                value={branchAddress}
                onChange={(e) => setBranchAddress(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={savingBranch}
              className="w-full py-2 rounded-lg bg-[#260D29] hover:bg-[#3A143E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              {savingBranch ? "Adding..." : "Add Location"}
            </button>
          </form>

          {/* 2. Add Department for Chosen Location */}
          <form
            onSubmit={handleCreateDepartment}
            className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <FolderTree className="w-4 h-4 text-[#260D29]" />
              <h2 className="text-sm font-bold text-gray-900">2. Add Department</h2>
            </div>
            <p className="text-[11px] text-gray-500">
              Add a department specifically for the chosen location or branch.
            </p>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                Target Location / Unit
              </label>
              <select
                required
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="">Choose location...</option>
                {branches.map((b) => (
                  <option key={asText(b.id)} value={asText(b.id)}>
                    {asText(b.name)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                Department Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Cashier, Kitchen, Finance"
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={savingDept || branches.length === 0}
              className="w-full py-2 rounded-lg bg-[#260D29] hover:bg-[#3A143E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              {savingDept ? "Adding..." : "Add Department"}
            </button>
          </form>

          {/* 3. Add Custom Shift for Chosen Location */}
          <form
            onSubmit={handleCreateShift}
            className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#260D29]" />
              <h2 className="text-sm font-bold text-gray-900">3. Add Location Shift Timing</h2>
            </div>
            <p className="text-[11px] text-gray-500">
              Curate shift timings specifically for a chosen location or branch.
            </p>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                Target Location / Unit
              </label>
              <select
                required
                value={shiftBranchId}
                onChange={(e) => setShiftBranchId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="">Choose location...</option>
                {branches.map((b) => (
                  <option key={asText(b.id)} value={asText(b.id)}>
                    {asText(b.name)}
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
                placeholder="e.g., Morning Shift"
                value={shiftName}
                onChange={(e) => setShiftName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Start</label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">End</label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg"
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
                  className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg"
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
                  className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg"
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
              disabled={savingShift || branches.length === 0}
              className="w-full py-2 rounded-lg bg-[#260D29] hover:bg-[#3A143E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              {savingShift ? "Adding..." : "Add Shift to Location"}
            </button>
          </form>
        </div>
      )}

      {/* Existing Locations with Their Own Departments & Shifts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-gray-900">Locations & Branch Departments</h3>
          {branches.length === 0 ? (
            <p className="text-xs text-gray-400">
              No locations yet. Add your first location and departments above.
            </p>
          ) : (
            <div className="space-y-3">
              {branches.map((b) => (
                <div
                  key={asText(b.id)}
                  className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/50"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-gray-900">{asText(b.name)}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600">
                      {asText(b.code)}
                    </span>
                  </div>
                  {b.address && (
                    <div className="text-[11px] text-gray-500 mt-0.5">{asText(b.address)}</div>
                  )}
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {b.departments.length === 0 ? (
                      <span className="text-[11px] text-gray-400 italic">
                        No departments for this location yet
                      </span>
                    ) : (
                      b.departments.map((d) => {
                        const busy = deletingKey === "dept-" + d.id;
                        return (
                          <span
                            key={asText(d.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-medium text-gray-700"
                          >
                            <span>{asText(d.name)}</span>
                            {canManage && (
                              <button
                                type="button"
                                disabled={busy}
                                title={"Delete " + d.name}
                                onClick={() => handleDeleteDepartment(d.id, d.name)}
                                className="text-gray-400 hover:text-rose-600 disabled:opacity-40"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-gray-900">Shift Timings by Location</h3>
          {shifts.length === 0 ? (
            <p className="text-xs text-gray-400">
              No shifts yet. Create shift timings for a location using the form above.
            </p>
          ) : (
            <div className="divide-y divide-gray-100">
              {shifts.map((s) => {
                const locLabel = s.branchId
                  ? branchNameById.get(s.branchId) || "Location"
                  : "Unassigned";
                const busy = deletingKey === "shift-" + s.id;
                return (
                  <div
                    key={asText(s.id)}
                    className="py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900">{asText(s.name)}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                          {asText(locLabel)}
                        </span>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        Grace: {Number(s.graceMinutes ?? 0)}m • Break:{" "}
                        {Number(s.breakMinutes ?? 0)}m
                        {s.isOvernight ? " • Overnight" : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="font-semibold text-[#260D29] bg-[#260D29]/5 px-3 py-1 rounded-lg">
                        {asText(s.startTime)} – {asText(s.endTime)}
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          disabled={busy}
                          title={"Delete " + s.name}
                          onClick={() => handleDeleteShift(s.id, s.name)}
                          className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 disabled:opacity-40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
