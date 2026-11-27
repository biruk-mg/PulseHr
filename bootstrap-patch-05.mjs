import fs from "node:fs";
import path from "node:path";

const pkgPath = path.join(process.cwd(), "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
pkg.version = "0.5.0";
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");
console.log("✔ Updated package.json to v0.5.0");

const files = {
  "src/server/modules/attendance/overtime-engine.ts": `import { DayOfWeek } from "@prisma/client";

export interface OvertimeBreakdown {
  workedMinutes: number;
  regularMinutes: number;
  ot15Minutes: number; // 1.5x standard overtime
  ot175Minutes: number; // 1.75x night overtime (22:00 - 06:00)
  ot20Minutes: number; // 2.0x weekly rest day work
  ot25Minutes: number; // 2.5x public holiday work
  isRestDay: boolean;
  isHoliday: boolean;
  shiftName: string | null;
}

const JS_DAY_TO_ENUM: DayOfWeek[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

export function dateToDayOfWeek(date: Date): DayOfWeek {
  return JS_DAY_TO_ENUM[date.getUTCDay()];
}

function parseHHMMToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function getScheduledMinutesForShift(shift: {
  startTime: string;
  endTime: string;
  isSplitShift: boolean;
  secondStartTime: string | null;
  secondEndTime: string | null;
  isOvernight: boolean;
  unpaidBreakMinutes: number;
}): number {
  let start = parseHHMMToMinutes(shift.startTime);
  let end = parseHHMMToMinutes(shift.endTime);
  if (shift.isOvernight && end <= start) end += 24 * 60;
  let total = Math.max(0, end - start);

  if (shift.isSplitShift && shift.secondStartTime && shift.secondEndTime) {
    let s2 = parseHHMMToMinutes(shift.secondStartTime);
    let e2 = parseHHMMToMinutes(shift.secondEndTime);
    if (e2 <= s2) e2 += 24 * 60;
    total += Math.max(0, e2 - s2);
  }

  return Math.max(60, total - (shift.unpaidBreakMinutes || 0));
}

/**
 * Checks whether a given UTC minute-of-day falls in Ethiopian night window (22:00 - 06:00).
 * Note: For Addis Ababa (UTC+3), 22:00 EAT is 19:00 UTC and 06:00 EAT is 03:00 UTC.
 * We evaluate using local/EAT offset (+3h) so night shift rules match Addis Ababa clock time.
 */
function isNightMinuteInAddis(utcDate: Date): boolean {
  const addisMs = utcDate.getTime() + 3 * 60 * 60 * 1000;
  const addisDate = new Date(addisMs);
  const hour = addisDate.getUTCHours();
  return hour >= 22 || hour < 6;
}

/**
 * Computes Ethiopian Labour Proclamation overtime buckets from chronological punch timestamps.
 * Pair punches sequentially: (IN, OUT), (IN, OUT) — supporting split shifts & extra OT punches.
 */
export function calculateEthiopianOvertime(params: {
  punches: Date[];
  scheduledMinutes: number;
  isRestDay: boolean;
  isHoliday: boolean;
  shiftName: string | null;
}): OvertimeBreakdown {
  const { punches, scheduledMinutes, isRestDay, isHoliday, shiftName } = params;
  const sorted = [...punches].sort((a, b) => a.getTime() - b.getTime());

  let workedMinutes = 0;
  let nightWorkedMinutes = 0;

  for (let i = 0; i + 1 < sorted.length; i += 2) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (end <= start) continue;

    const spanMinutes = Math.round((end.getTime() - start.getTime()) / 60000);
    // Guard against accidental duplicate/erroneous >18h single punch span
    if (spanMinutes <= 0 || spanMinutes > 18 * 60) continue;

    workedMinutes += spanMinutes;

    // Walk minute-by-minute (or 5-min steps for speed) to count night window minutes
    const step = 5;
    let nightSteps = 0;
    let totalSteps = 0;
    for (let t = start.getTime(); t < end.getTime(); t += step * 60000) {
      totalSteps++;
      if (isNightMinuteInAddis(new Date(t))) {
        nightSteps++;
      }
    }
    if (totalSteps > 0) {
      nightWorkedMinutes += Math.round((nightSteps / totalSteps) * spanMinutes);
    }
  }

  // Public holiday (2.5x) takes highest priority
  if (isHoliday) {
    return {
      workedMinutes,
      regularMinutes: 0,
      ot15Minutes: 0,
      ot175Minutes: 0,
      ot20Minutes: 0,
      ot25Minutes: workedMinutes,
      isRestDay,
      isHoliday: true,
      shiftName,
    };
  }

  // Weekly rest day (2.0x) applies to all hours worked on assigned rest day
  if (isRestDay) {
    return {
      workedMinutes,
      regularMinutes: 0,
      ot15Minutes: 0,
      ot175Minutes: 0,
      ot20Minutes: workedMinutes,
      ot25Minutes: 0,
      isRestDay: true,
      isHoliday: false,
      shiftName,
    };
  }

  // Standard working day
  const regularMinutes = Math.min(workedMinutes, scheduledMinutes);
  const totalOvertimeMinutes = Math.max(0, workedMinutes - scheduledMinutes);

  // Night overtime (1.75x) applies to overtime / night hours (22:00 - 06:00)
  const ot175Minutes = Math.min(totalOvertimeMinutes, nightWorkedMinutes);
  const ot15Minutes = Math.max(0, totalOvertimeMinutes - ot175Minutes);

  return {
    workedMinutes,
    regularMinutes,
    ot15Minutes,
    ot175Minutes,
    ot20Minutes: 0,
    ot25Minutes: 0,
    isRestDay: false,
    isHoliday: false,
    shiftName,
  };
}
`,

  "src/server/modules/attendance/recompute-day.ts": `import { prisma } from "@/server/db/prisma";
import {
  calculateEthiopianOvertime,
  dateToDayOfWeek,
  getScheduledMinutesForShift,
} from "./overtime-engine";

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
}

function endOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
}

export async function recomputeEmployeeDayAttendance(params: {
  organizationId: string;
  employeeId: string;
  workDate: Date;
}) {
  const { organizationId, employeeId, workDate } = params;
  const dayStart = startOfUtcDay(workDate);
  const dayEnd = endOfUtcDay(workDate);
  const dayEnum = dateToDayOfWeek(dayStart);

  const [employee, schedule, holiday, punchLogs] = await Promise.all([
    prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
    }),
    prisma.employeeWeeklySchedule.findUnique({
      where: {
        employeeId_dayOfWeek: {
          employeeId,
          dayOfWeek: dayEnum,
        },
      },
      include: { shiftTemplate: true },
    }),
    prisma.publicHoliday.findFirst({
      where: {
        organizationId,
        date: { gte: dayStart, lte: dayEnd },
      },
    }),
    prisma.biometricPunchLog.findMany({
      where: {
        organizationId,
        employeeId,
        punchTime: { gte: dayStart, lte: dayEnd },
      },
      orderBy: { punchTime: "asc" },
    }),
  ]);

  if (!employee) return null;

  const isRestDay = schedule?.isWeeklyRestDay ?? false;
  const isHoliday = Boolean(holiday);
  const scheduledMinutes = schedule?.shiftTemplate
    ? getScheduledMinutesForShift(schedule.shiftTemplate)
    : 8 * 60;

  const breakdown = calculateEthiopianOvertime({
    punches: punchLogs.map((p) => p.punchTime),
    scheduledMinutes,
    isRestDay,
    isHoliday,
    shiftName: schedule?.shiftTemplate?.name ?? null,
  });

  const firstIn = punchLogs[0]?.punchTime ?? null;
  const lastOut = punchLogs.length >= 2 ? punchLogs[punchLogs.length - 1]?.punchTime ?? null : null;

  const status =
    punchLogs.length === 0
      ? isRestDay || isHoliday
        ? "REST_DAY"
        : "ABSENT"
      : breakdown.ot15Minutes + breakdown.ot175Minutes + breakdown.ot20Minutes + breakdown.ot25Minutes > 0
      ? "OVERTIME"
      : "PRESENT";

  const record = await prisma.attendanceRecord.upsert({
    where: {
      employeeId_workDate: {
        employeeId,
        workDate: dayStart,
      },
    },
    update: {
      shiftTemplateId: schedule?.shiftTemplateId ?? null,
      firstPunchIn: firstIn,
      lastPunchOut: lastOut,
      workedMinutes: breakdown.workedMinutes,
      regularMinutes: breakdown.regularMinutes,
      ot15Minutes: breakdown.ot15Minutes,
      ot175Minutes: breakdown.ot175Minutes,
      ot20Minutes: breakdown.ot20Minutes,
      ot25Minutes: breakdown.ot25Minutes,
      status,
      isHoliday,
      isRestDay,
    },
    create: {
      organizationId,
      employeeId,
      workDate: dayStart,
      shiftTemplateId: schedule?.shiftTemplateId ?? null,
      firstPunchIn: firstIn,
      lastPunchOut: lastOut,
      workedMinutes: breakdown.workedMinutes,
      regularMinutes: breakdown.regularMinutes,
      ot15Minutes: breakdown.ot15Minutes,
      ot175Minutes: breakdown.ot175Minutes,
      ot20Minutes: breakdown.ot20Minutes,
      ot25Minutes: breakdown.ot25Minutes,
      status,
      isHoliday,
      isRestDay,
    },
    include: {
      employee: {
        select: {
          id: true,
          employeeCode: true,
          biometricUserId: true,
          firstName: true,
          lastName: true,
          jobTitle: true,
        },
      },
      shiftTemplate: {
        select: { name: true, code: true },
      },
    },
  });

  return { record, breakdown };
}
`,

  "src/app/api/biometric/webhook/route.ts": `import { z } from "zod";
import { PunchType } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { recomputeEmployeeDayAttendance } from "@/server/modules/attendance/recompute-day";
import { AppError, UnauthorizedError } from "@/server/shared/errors";
import { handleApiError, ok } from "@/server/shared/http";

const singlePunchSchema = z.object({
  biometricUserId: z.string().min(1),
  punchTime: z.string().datetime(),
  punchType: z.nativeEnum(PunchType).optional().default("AUTO"),
  deviceSerial: z.string().optional().default("ZK-SIM-01"),
  organizationSlug: z.string().optional().default("habesha-table-group"),
});

const webhookPayloadSchema = z.union([
  singlePunchSchema,
  z.object({
    deviceSerial: z.string().optional().default("ZK-SIM-01"),
    organizationSlug: z.string().optional().default("habesha-table-group"),
    punches: z.array(singlePunchSchema).min(1),
  }),
]);

export async function POST(request: Request) {
  try {
    const configuredSecret = process.env.BIOMETRIC_WEBHOOK_SECRET;
    if (configuredSecret && configuredSecret !== "change-me-biometric-secret") {
      const providedSecret = request.headers.get("x-biometric-secret");
      if (providedSecret !== configuredSecret) {
        throw new UnauthorizedError("Invalid x-biometric-secret header");
      }
    }

    const rawBody = await request.json();
    const parsed = webhookPayloadSchema.parse(rawBody);

    const orgSlug = "punches" in parsed ? parsed.organizationSlug : parsed.organizationSlug;
    const org = await prisma.organization.findUnique({ where: { slug: orgSlug } });
    if (!org) {
      throw new AppError(404, "NOT_FOUND", \`Organization "\${orgSlug}" not found\`);
    }

    const deviceSerial = "punches" in parsed ? parsed.deviceSerial : parsed.deviceSerial;
    let device = await prisma.biometricDevice.findFirst({
      where: { organizationId: org.id, serialNumber: deviceSerial },
    });

    if (!device) {
      const branch = await prisma.branch.findFirst({ where: { organizationId: org.id } });
      if (branch) {
        device = await prisma.biometricDevice.create({
          data: {
            organizationId: org.id,
            branchId: branch.id,
            name: \`Terminal \${deviceSerial}\`,
            serialNumber: deviceSerial,
            vendor: "ZKTeco",
            lastSeenAt: new Date(),
          },
        });
      }
    } else {
      await prisma.biometricDevice.update({
        where: { id: device.id },
        data: { lastSeenAt: new Date() },
      });
    }

    const punchList = "punches" in parsed ? parsed.punches : [parsed];
    const results = [];

    for (const item of punchList) {
      const employee = await prisma.employee.findUnique({
        where: {
          organizationId_biometricUserId: {
            organizationId: org.id,
            biometricUserId: item.biometricUserId.trim(),
          },
        },
      });

      const punchDate = new Date(item.punchTime);

      const log = await prisma.biometricPunchLog.create({
        data: {
          organizationId: org.id,
          deviceId: device?.id ?? null,
          employeeId: employee?.id ?? null,
          biometricUserId: item.biometricUserId.trim(),
          punchTime: punchDate,
          punchType: item.punchType,
          rawPayload: item,
        },
      });

      let computed = null;
      if (employee) {
        computed = await recomputeEmployeeDayAttendance({
          organizationId: org.id,
          employeeId: employee.id,
          workDate: punchDate,
        });
      }

      results.push({
        logId: log.id,
        matchedEmployee: employee ? \`\${employee.firstName} \${employee.lastName}\` : null,
        attendanceRecord: computed?.record ?? null,
      });
    }

    return ok({ ingested: results.length, results }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
`,

  "src/app/api/attendance/route.ts": `import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import { recomputeEmployeeDayAttendance } from "@/server/modules/attendance/recompute-day";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const recomputeSchema = z.object({
  employeeId: z.string().optional(),
  workDate: z.string().optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    const isManager = ["SUPER_ADMIN", "HR_MANAGER", "BRANCH_MANAGER", "DEPARTMENT_MANAGER"].includes(
      session.role
    );

    const records = await prisma.attendanceRecord.findMany({
      where: {
        organizationId: session.organizationId,
        ...(isManager ? {} : { employeeId: session.userId }),
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            biometricUserId: true,
            firstName: true,
            lastName: true,
            jobTitle: true,
          },
        },
        shiftTemplate: {
          select: { name: true, code: true },
        },
      },
      orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
      take: 50,
    });

    return ok(records);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("DEPARTMENT_MANAGER");
    const body = await request.json().catch(() => ({}));
    const { employeeId, workDate } = recomputeSchema.parse(body);
    const targetDate = workDate ? new Date(workDate) : new Date();

    const employees = employeeId
      ? await prisma.employee.findMany({ where: { id: employeeId, organizationId: session.organizationId } })
      : await prisma.employee.findMany({ where: { organizationId: session.organizationId } });

    const updated = [];
    for (const emp of employees) {
      const res = await recomputeEmployeeDayAttendance({
        organizationId: session.organizationId,
        employeeId: emp.id,
        workDate: targetDate,
      });
      if (res?.record) updated.push(res.record);
    }

    return ok({ recomputedCount: updated.length, records: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
`,

  "src/components/AttendanceConsole.tsx": `"use client";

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
  regularMinutes: number;
  ot15Minutes: number;
  ot175Minutes: number;
  ot20Minutes: number;
  ot25Minutes: number;
  status: string;
  isRestDay: boolean;
  isHoliday: boolean;
  employee: {
    employeeCode: string;
    biometricUserId: string;
    firstName: string;
    lastName: string;
    jobTitle: string;
  };
  shiftTemplate: { name: string; code: string } | null;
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
      const startIso = new Date(\`\${workDateStr}T\${inTime}:00+03:00\`).toISOString();
      const endIso = new Date(\`\${workDateStr}T\${outTime}:00+03:00\`).toISOString();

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
        setMessage(\`Ingested IN (\${inTime}) & OUT (\${outTime}) for Bio ID \${bioUserId} and calculated Ethiopian OT\`);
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
        setMessage(\`Recorded \${punchType} punch for Bio ID \${bioUserId}\`);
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
        body: JSON.stringify({ workDate: new Date(\`\${workDateStr}T12:00:00+03:00\`).toISOString() }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setMessage(\`Recomputed attendance & overtime for \${json.data.recomputedCount} staff\`);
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
              className={\`px-3 py-1.5 rounded-lg text-xs font-semibold \${
                mode === "pair" ? "bg-brand-plum text-white" : "bg-gray-100 text-gray-700"
              }\`}
            >
              Simulate Shift Pair
            </button>
            <button
              type="button"
              onClick={() => setMode("single")}
              className={\`px-3 py-1.5 rounded-lg text-xs font-semibold \${
                mode === "single" ? "bg-brand-plum text-white" : "bg-gray-100 text-gray-700"
              }\`}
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
              <th className="py-3 px-4 font-semibold">Shift</th>
              <th className="py-3 px-4 font-semibold">Worked</th>
              <th className="py-3 px-4 font-semibold">Regular</th>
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
                <td colSpan={10} className="py-8 text-center text-gray-400">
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
                  <td className="py-3 px-4 text-gray-600">
                    {rec.shiftTemplate?.name ?? (rec.isRestDay ? "Weekly Rest Day" : "Standard")}
                  </td>
                  <td className="py-3 px-4 font-semibold">{fmtHours(rec.workedMinutes)}</td>
                  <td className="py-3 px-4">{fmtHours(rec.regularMinutes)}</td>
                  <td className="py-3 px-4 font-semibold text-amber-700">{fmtHours(rec.ot15Minutes)}</td>
                  <td className="py-3 px-4 font-semibold text-purple-700">{fmtHours(rec.ot175Minutes)}</td>
                  <td className="py-3 px-4 font-semibold text-blue-700">{fmtHours(rec.ot20Minutes)}</td>
                  <td className="py-3 px-4 font-semibold text-rose-700">{fmtHours(rec.ot25Minutes)}</td>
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
`,

  "src/app/attendance/page.tsx": `import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { Navbar } from "@/components/Navbar";
import { AttendanceConsole } from "@/components/AttendanceConsole";

export const dynamic = "force-dynamic";

export default async function AttendancePage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const isManager = ["SUPER_ADMIN", "HR_MANAGER", "BRANCH_MANAGER", "DEPARTMENT_MANAGER"].includes(
    session.role
  );

  const [org, employees, records] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.employee.findMany({
      where: { organizationId: session.organizationId },
      select: {
        id: true,
        biometricUserId: true,
        employeeCode: true,
        firstName: true,
        lastName: true,
      },
      orderBy: { employeeCode: "asc" },
    }),
    prisma.attendanceRecord.findMany({
      where: {
        organizationId: session.organizationId,
        ...(isManager ? {} : { employeeId: session.userId }),
      },
      include: {
        employee: {
          select: {
            employeeCode: true,
            biometricUserId: true,
            firstName: true,
            lastName: true,
            jobTitle: true,
          },
        },
        shiftTemplate: {
          select: { name: true, code: true },
        },
      },
      orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
      take: 40,
    }),
  ]);

  const serializedRecords = records.map((r) => ({
    id: r.id,
    workDate: r.workDate.toISOString(),
    workedMinutes: r.workedMinutes,
    regularMinutes: r.regularMinutes,
    ot15Minutes: r.ot15Minutes,
    ot175Minutes: r.ot175Minutes,
    ot20Minutes: r.ot20Minutes,
    ot25Minutes: r.ot25Minutes,
    status: r.status,
    isRestDay: r.isRestDay,
    isHoliday: r.isHoliday,
    employee: r.employee,
    shiftTemplate: r.shiftTemplate,
  }));

  return (
    <div className="min-h-screen bg-brand-canvas">
      <Navbar
        fullName={session.fullName}
        role={session.role}
        orgName={org?.name ?? "Organization"}
      />

      <main className="p-8 max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-plum hover:underline mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Workforce & Shift Directory
            </Link>
            <h1 className="text-2xl font-bold text-gray-900">
              Biometric Attendance & Ethiopian Overtime Engine
            </h1>
            <p className="text-sm text-gray-600">
              ZKTeco punch ingestion, custom shift matching, and Proclamation OT multipliers (1.5x / 1.75x / 2.0x / 2.5x)
            </p>
          </div>
        </div>

        <AttendanceConsole employees={employees} records={serializedRecords} />
      </main>
    </div>
  );
}
`,

  "src/app/page.tsx": `import Link from "next/link";
import { redirect } from "next/navigation";
import { Fingerprint } from "lucide-react";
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
              Patch 05 Active • Biometric Punch & Ethiopian Overtime Engine
            </span>
            <h1 className="text-xl font-bold text-gray-900 mt-1">
              Welcome back, {session.fullName}
            </h1>
            <p className="text-sm text-gray-600">
              Industry Profile: <span className="font-medium">{org?.industry}</span> • Timezone: {org?.timezone}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/attendance"
              className="px-4 py-2 rounded-lg bg-brand-plum hover:bg-brand-plumHover text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <Fingerprint className="w-4 h-4 text-brand-amber" />
              Attendance & OT Console
            </Link>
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

console.log("\n✅ Patch 05 files written!");
