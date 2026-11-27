import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { PulseHrShell } from "@/components/PulseHrShell";
import { AttendanceConsole } from "@/components/AttendanceConsole";

export const dynamic = "force-dynamic";

export default async function AttendancePage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const [org, headcount, attendanceCount, employees, records] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.employee.count({ where: { organizationId: session.organizationId } }),
    prisma.attendanceRecord.count({
      where: { employee: { organizationId: session.organizationId } },
    }),
    prisma.employee.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { firstName: "asc" },
    }),
    prisma.attendanceRecord.findMany({
      where: { employee: { organizationId: session.organizationId } },
      include: { employee: true },
      orderBy: { workDate: "desc" },
      take: 50,
    }),
  ]);

  const safeEmployees = employees.map((e) => ({
    id: String(e.id),
    biometricUserId: String(e.biometricUserId ?? ""),
    employeeCode: String(e.employeeCode ?? ""),
    firstName: String(e.firstName ?? ""),
    lastName: String(e.lastName ?? ""),
    fullName: [e.firstName, e.lastName].filter(Boolean).join(" "),
  }));

  const safeRecords = records.map((r) => ({
    id: String(r.id),
    employeeId: String(r.employeeId),
    employeeName: r.employee
      ? [r.employee.firstName, r.employee.lastName].filter(Boolean).join(" ")
      : "Employee",
    biometricUserId: String(r.employee?.biometricUserId ?? ""),
    workDate: r.workDate instanceof Date ? r.workDate.toISOString().slice(0, 10) : String(r.workDate),
    clockInAt: r.firstIn ? (r.firstIn instanceof Date ? r.firstIn.toISOString() : String(r.firstIn)) : null,
    clockOutAt: r.lastOut ? (r.lastOut instanceof Date ? r.lastOut.toISOString() : String(r.lastOut)) : null,
    workedMinutes: Number(r.workedMinutes ?? 0),
    ot15Minutes: Number(r.otDay150Minutes ?? 0),
    ot175Minutes: Number(r.otNight175Mins ?? 0),
    ot20Minutes: Number(r.otRestDay200Mins ?? 0),
    ot25Minutes: Number(r.otHoliday250Mins ?? 0),
    status: String(r.status ?? "PRESENT"),
  }));

  return (
    <PulseHrShell
      fullName={String(session.fullName ?? "User")}
      role={String(session.role ?? "HR_MANAGER")}
      orgName={String(org?.name ?? "Organization")}
      headcount={Number(headcount ?? 0)}
      attendanceCount={Number(attendanceCount ?? 0)}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Biometric Attendance & Ethiopian Overtime Engine
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            ZKTeco punch ingestion, custom shift matching, and Proclamation OT multipliers (1.5x / 1.75x / 2.0x / 2.5x)
          </p>
        </div>

        <AttendanceConsole employees={safeEmployees} records={safeRecords as any} />
      </div>
    </PulseHrShell>
  );
}
