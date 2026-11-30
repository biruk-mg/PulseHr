import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { PulseHrShell } from "@/components/PulseHrShell";
import { AttendanceConsole } from "@/components/AttendanceConsole";
import { monthRangeYmd, todayEatYmd, ymdToDbDate } from "@/server/shared/eat-time";

export const dynamic = "force-dynamic";

function shiftMonth(ym: string, delta: number) {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; filter?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const sp = await searchParams;
  const month = sp.month && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month) ? sp.month : todayEatYmd().slice(0, 7);
  const { start, end } = monthRangeYmd(month);
  const isManager = ["SUPER_ADMIN", "HR_MANAGER", "BRANCH_MANAGER", "DEPARTMENT_MANAGER"].includes(session.role);
  const orgId = session.organizationId;

  const [org, headcount, employees, records] = await Promise.all([
    prisma.organization.findUnique({ where: { id: orgId } }),
    prisma.employee.count({ where: { organizationId: orgId } }),
    isManager
      ? prisma.employee.findMany({
          where: { organizationId: orgId, status: { in: ["ACTIVE", "ONBOARDING"] } },
          select: { id: true, firstName: true, lastName: true, employeeCode: true, biometricUserId: true },
          orderBy: { firstName: "asc" },
        })
      : Promise.resolve([]),
    prisma.attendanceRecord.findMany({
      where: {
        employee: { organizationId: orgId },
        ...(isManager ? {} : { employeeId: session.userId }),
        workDate: { gte: ymdToDbDate(start), lte: ymdToDbDate(end) },
      },
      include: {
        employee: {
          select: { firstName: true, lastName: true, employeeCode: true, biometricUserId: true, branch: { select: { name: true } } },
        },
      },
      orderBy: [{ workDate: "desc" }, { employee: { employeeCode: "asc" } }],
    }),
  ]);

  return (
    <PulseHrShell
      fullName={session.fullName}
      role={session.role}
      orgName={org?.name ?? "Organization"}
      headcount={headcount}
      attendanceCount={0}
    >
      <AttendanceConsole
        month={month}
        prevMonth={shiftMonth(month, -1)}
        nextMonth={shiftMonth(month, 1)}
        problemsOnly={sp.filter === "problems"}
        canEdit={isManager}
        title={isManager ? "Attendance" : "My attendance"}
        employees={employees
          .filter((e) => e.biometricUserId)
          .map((e) => ({ id: e.id, name: `${e.firstName} ${e.lastName}`, bioId: String(e.biometricUserId) }))}
        records={records.map((r) => ({
          id: r.id,
          date: r.workDate.toISOString().slice(0, 10),
          name: `${r.employee.firstName} ${r.employee.lastName}`,
          code: r.employee.employeeCode,
          branch: r.employee.branch?.name ?? "",
          bioId: r.employee.biometricUserId ?? "",
          inAt: r.firstIn ? r.firstIn.toISOString() : null,
          outAt: r.lastOut ? r.lastOut.toISOString() : null,
          workedMinutes: r.workedMinutes,
          lateMinutes: r.lateMinutes,
          status: String(r.status),
          locked: r.isLocked,
        }))}
      />
    </PulseHrShell>
  );
}
