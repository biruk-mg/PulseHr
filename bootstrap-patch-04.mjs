import fs from "node:fs";
import path from "node:path";

// Update package.json version to 0.4.0
const pkgPath = path.join(process.cwd(), "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
pkg.version = "0.4.0";
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");
console.log("✔ Updated package.json to v0.4.0");

const files = {
  "src/app/api/shifts/route.ts": `import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const timeRegex = /^([01]\\d|2[0-3]):([0-5]\\d)$/;

const createShiftSchema = z.object({
  name: z.string().min(2, "Shift name is required"),
  code: z.string().min(2, "Shift code is required").max(20),
  startTime: z.string().regex(timeRegex, "Use HH:MM 24h format"),
  endTime: z.string().regex(timeRegex, "Use HH:MM 24h format"),
  isSplitShift: z.boolean().optional().default(false),
  secondStartTime: z.string().regex(timeRegex).nullable().optional(),
  secondEndTime: z.string().regex(timeRegex).nullable().optional(),
  isOvernight: z.boolean().optional().default(false),
  graceMinutesIn: z.coerce.number().int().min(0).max(120).optional().default(15),
  unpaidBreakMinutes: z.coerce.number().int().min(0).max(240).optional().default(60),
});

export async function GET() {
  try {
    const session = await requireSession();
    const shifts = await prisma.shiftTemplate.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { createdAt: "asc" },
    });
    return ok(shifts);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const body = await request.json();
    const parsed = createShiftSchema.parse(body);

    const shift = await prisma.shiftTemplate.create({
      data: {
        organizationId: session.organizationId,
        name: parsed.name.trim(),
        code: parsed.code.trim().toUpperCase(),
        startTime: parsed.startTime,
        endTime: parsed.endTime,
        isSplitShift: parsed.isSplitShift,
        secondStartTime: parsed.isSplitShift ? parsed.secondStartTime || null : null,
        secondEndTime: parsed.isSplitShift ? parsed.secondEndTime || null : null,
        isOvernight: parsed.isOvernight,
        graceMinutesIn: parsed.graceMinutesIn,
        unpaidBreakMinutes: parsed.unpaidBreakMinutes,
      },
    });

    return ok(shift, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
`,

  "src/app/api/employees/route.ts": `import bcrypt from "bcryptjs";
import { z } from "zod";
import { DayOfWeek, SystemRole } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { canViewCompensation, requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import { AppError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const ALL_DAYS: DayOfWeek[] = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];

const createEmployeeSchema = z.object({
  employeeCode: z.string().min(2),
  biometricUserId: z.string().min(1),
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  jobTitle: z.string().min(2),
  role: z.nativeEnum(SystemRole).default("EMPLOYEE"),
  branchId: z.string().min(1),
  departmentId: z.string().min(1),
  baseSalaryEtb: z.coerce.number().min(0),
  transportAllowanceEtb: z.coerce.number().min(0).default(0),
  serviceChargePoints: z.coerce.number().min(0).default(1),
  shiftTemplateId: z.string().min(1),
  weeklyRestDay: z.nativeEnum(DayOfWeek).default("SUNDAY"),
  initialPassword: z.string().min(6).default("Pass1234!"),
});

export async function GET() {
  try {
    const session = await requireSession();
    const employees = await prisma.employee.findMany({
      where: { organizationId: session.organizationId },
      include: {
        branch: true,
        department: true,
        weeklySchedules: { include: { shiftTemplate: true } },
      },
      orderBy: { employeeCode: "asc" },
    });

    const sanitized = employees.map((emp) => {
      const showPay = canViewCompensation(session, emp.id);
      return {
        ...emp,
        passwordHash: undefined,
        baseSalaryEtb: showPay ? emp.baseSalaryEtb : null,
        transportAllowanceEtb: showPay ? emp.transportAllowanceEtb : null,
      };
    });

    return ok(sanitized);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const body = await request.json();
    const parsed = createEmployeeSchema.parse(body);

    const existing = await prisma.employee.findFirst({
      where: {
        OR: [
          { email: parsed.email.toLowerCase().trim() },
          { organizationId: session.organizationId, employeeCode: parsed.employeeCode.trim().toUpperCase() },
          { organizationId: session.organizationId, biometricUserId: parsed.biometricUserId.trim() },
        ],
      },
    });

    if (existing) {
      throw new AppError(409, "CONFLICT", "Email, Employee Code, or Biometric ID is already in use");
    }

    const passwordHash = await bcrypt.hash(parsed.initialPassword, 10);

    const created = await prisma.employee.create({
      data: {
        organizationId: session.organizationId,
        branchId: parsed.branchId,
        departmentId: parsed.departmentId,
        employeeCode: parsed.employeeCode.trim().toUpperCase(),
        biometricUserId: parsed.biometricUserId.trim(),
        firstName: parsed.firstName.trim(),
        lastName: parsed.lastName.trim(),
        email: parsed.email.toLowerCase().trim(),
        phone: parsed.phone?.trim() || null,
        jobTitle: parsed.jobTitle.trim(),
        role: parsed.role,
        passwordHash,
        hireDate: new Date(),
        baseSalaryEtb: parsed.baseSalaryEtb,
        transportAllowanceEtb: parsed.transportAllowanceEtb,
        serviceChargePoints: parsed.serviceChargePoints,
        weeklySchedules: {
          create: ALL_DAYS.map((day) => ({
            dayOfWeek: day,
            isWeeklyRestDay: day === parsed.weeklyRestDay,
            shiftTemplateId: day === parsed.weeklyRestDay ? null : parsed.shiftTemplateId,
          })),
        },
      },
      include: {
        branch: true,
        department: true,
        weeklySchedules: { include: { shiftTemplate: true } },
      },
    });

    return ok({ ...created, passwordHash: undefined }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
`,

  "src/app/api/employees/[id]/schedule/route.ts": `import { z } from "zod";
import { DayOfWeek } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { requireMinRole } from "@/server/modules/auth/rbac";
import { NotFoundError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

const scheduleEntrySchema = z.object({
  dayOfWeek: z.nativeEnum(DayOfWeek),
  isWeeklyRestDay: z.boolean(),
  shiftTemplateId: z.string().nullable().optional(),
});

const updateScheduleSchema = z.object({
  schedules: z.array(scheduleEntrySchema).length(7, "Provide all 7 days of the week"),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const { id } = await context.params;
    const body = await request.json();
    const { schedules } = updateScheduleSchema.parse(body);

    const employee = await prisma.employee.findFirst({
      where: { id, organizationId: session.organizationId },
    });

    if (!employee) {
      throw new NotFoundError("Employee not found in your organization");
    }

    await prisma.$transaction(
      schedules.map((entry) =>
        prisma.employeeWeeklySchedule.upsert({
          where: {
            employeeId_dayOfWeek: {
              employeeId: employee.id,
              dayOfWeek: entry.dayOfWeek,
            },
          },
          update: {
            isWeeklyRestDay: entry.isWeeklyRestDay,
            shiftTemplateId: entry.isWeeklyRestDay ? null : entry.shiftTemplateId || null,
          },
          create: {
            employeeId: employee.id,
            dayOfWeek: entry.dayOfWeek,
            isWeeklyRestDay: entry.isWeeklyRestDay,
            shiftTemplateId: entry.isWeeklyRestDay ? null : entry.shiftTemplateId || null,
          },
        })
      )
    );

    const updated = await prisma.employeeWeeklySchedule.findMany({
      where: { employeeId: employee.id },
      include: { shiftTemplate: true },
    });

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
`,

  "src/components/WorkforceManager.tsx": `"use client";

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
        setBanner(\`Created custom shift "\${json.data.name}" (\${json.data.code})\`);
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
        setBanner(\`Added \${json.data.firstName} \${json.data.lastName} (\${json.data.employeeCode}) with \${weeklyRestDay} rest day\`);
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
      const res = await fetch(\`/api/employees/\${employeeId}/schedule\`, {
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
          className={\`px-4 py-2 rounded-lg text-xs font-semibold transition \${
            activeTab === "directory"
              ? "bg-brand-plum text-white"
              : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
          }\`}
        >
          Workforce & Weekly Rosters ({initialEmployees.length})
        </button>

        <button
          onClick={() => setActiveTab("shifts")}
          className={\`px-4 py-2 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 \${
            activeTab === "shifts"
              ? "bg-brand-plum text-white"
              : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
          }\`}
        >
          <Clock className="w-3.5 h-3.5" />
          Shift Templates ({initialShifts.length})
        </button>

        {canCreateStaff && (
          <button
            onClick={() => setActiveTab("onboard")}
            className={\`px-4 py-2 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 \${
              activeTab === "onboard"
                ? "bg-brand-plum text-white"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
            }\`}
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
`,

  "src/app/page.tsx": `import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { canViewCompensation } from "@/server/modules/auth/rbac";
import { Navbar } from "@/components/Navbar";
import { WorkforceManager } from "@/components/WorkforceManager";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const [org, branches, departments, shifts, employees] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.branch.findMany({
      where: { organizationId: session.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.department.findMany({
      where: { organizationId: session.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.shiftTemplate.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { createdAt: "asc" },
    }),
    prisma.employee.findMany({
      where: { organizationId: session.organizationId },
      include: {
        department: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        weeklySchedules: {
          include: { shiftTemplate: { select: { id: true, name: true } } },
        },
      },
      orderBy: { employeeCode: "asc" },
    }),
  ]);

  const serializedEmployees = employees.map((emp) => ({
    id: emp.id,
    employeeCode: emp.employeeCode,
    biometricUserId: emp.biometricUserId,
    firstName: emp.firstName,
    lastName: emp.lastName,
    jobTitle: emp.jobTitle,
    role: emp.role,
    baseSalaryEtb: canViewCompensation(session, emp.id) ? emp.baseSalaryEtb : null,
    department: emp.department,
    branch: emp.branch,
    weeklySchedules: emp.weeklySchedules.map((s) => ({
      dayOfWeek: s.dayOfWeek,
      isWeeklyRestDay: s.isWeeklyRestDay,
      shiftTemplateId: s.shiftTemplateId,
      shiftTemplate: s.shiftTemplate,
    })),
  }));

  return (
    <div className="min-h-screen bg-brand-canvas">
      <Navbar
        fullName={session.fullName}
        role={session.role}
        orgName={org?.name ?? "Organization"}
      />

      <main className="p-8 max-w-6xl mx-auto space-y-6">
        <div className="bg-white border border-gray-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-plum">
              Patch 04 Active • Custom Shift Builder & Roster Engine
            </span>
            <h1 className="text-xl font-bold text-gray-900 mt-1">
              Welcome back, {session.fullName}
            </h1>
            <p className="text-sm text-gray-600">
              Industry Profile: <span className="font-medium">{org?.industry}</span> • Timezone: {org?.timezone}
            </p>
          </div>
          <div className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-2 rounded-lg">
            Compensation visibility:{" "}
            <strong>
              {session.role === "SUPER_ADMIN" || session.role === "HR_MANAGER"
                ? "All Staff (Admin/HR)"
                : "Restricted (Own Salary Only)"}
            </strong>
          </div>
        </div>

        <WorkforceManager
          role={session.role}
          branches={branches}
          departments={departments}
          initialShifts={shifts}
          initialEmployees={serializedEmployees}
        />
      </main>
    </div>
  );
}
`,
};

for (const [relPath, content] of Object.entries(files)) {
  const fullPath = path.join(process.cwd(), relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, "utf8");
  console.log(`✔ Wrote ${relPath}`);
}

console.log("\n✅ Patch 04 files written!");
