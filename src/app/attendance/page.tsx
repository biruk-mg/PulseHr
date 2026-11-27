import Link from "next/link";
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
      where: isManager
        ? { employee: { organizationId: session.organizationId } }
        : { employeeId: session.userId },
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
      },
      orderBy: [{ workDate: "desc" }, { updatedAt: "desc" }],
      take: 40,
    }),
  ]);

  const serializedRecords = records.map((r) => ({
    id: r.id,
    workDate: r.workDate.toISOString(),
    workedMinutes: r.workedMinutes,
    otDay150Minutes: r.otDay150Minutes,
    otNight175Mins: r.otNight175Mins,
    otRestDay200Mins: r.otRestDay200Mins,
    otHoliday250Mins: r.otHoliday250Mins,
    status: r.status,
    employee: r.employee,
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
