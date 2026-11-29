import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { PulseHrShell } from "@/components/PulseHrShell";
import { RosterGrid, type RosterEmployee } from "@/components/RosterGrid";
import { mondayOf, weekDays } from "@/server/modules/roster/roster";
import { dbDateToYmd, eatDayOfWeekName, isValidYmd, todayEatYmd, ymdToDbDate } from "@/server/shared/eat-time";

export const dynamic = "force-dynamic";

export default async function RosterPage({ searchParams }: { searchParams: Promise<{ week?: string; branch?: string }> }) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (session.role === "EMPLOYEE") redirect("/workspace");

  const sp = await searchParams;
  const weekStart = mondayOf(sp.week && isValidYmd(sp.week) ? sp.week : todayEatYmd());
  const days = weekDays(weekStart);
  const orgId = session.organizationId;

  const [org, headcount, attendanceCount, branches, shifts, employees, overrides, runs] = await Promise.all([
    prisma.organization.findUnique({ where: { id: orgId } }),
    prisma.employee.count({ where: { organizationId: orgId } }),
    prisma.attendanceRecord.count({ where: { employee: { organizationId: orgId } } }),
    prisma.branch.findMany({ where: { organizationId: orgId }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.shiftTemplate.findMany({ where: { organizationId: orgId }, select: { id: true, name: true, colorHex: true }, orderBy: { createdAt: "asc" } }),
    prisma.employee.findMany({
      where: {
        organizationId: orgId,
        status: { in: ["ACTIVE", "ONBOARDING"] },
        ...(sp.branch ? { branchId: sp.branch } : {}),
      },
      include: { branch: { select: { name: true } }, weeklySchedules: true },
      orderBy: { employeeCode: "asc" },
    }),
    prisma.shiftAssignmentOverride.findMany({
      where: { employee: { organizationId: orgId }, targetDate: { gte: ymdToDbDate(days[0]!), lte: ymdToDbDate(days[6]!) } },
    }),
    prisma.payrollRun.findMany({
      where: { organizationId: orgId, status: "FINALIZED", periodMonth: { in: [...new Set(days.map((d) => d.slice(0, 7)))] } },
      select: { periodMonth: true },
    }),
  ]);

  const lockedMonths = new Set(runs.map((r) => r.periodMonth));
  const lockedDates = days.filter((d) => lockedMonths.has(d.slice(0, 7)));

  const rows: RosterEmployee[] = employees.map((e) => {
    const cells: RosterEmployee["cells"] = {};
    for (const ymd of days) {
      const dow = eatDayOfWeekName(ymd);
      const w = e.weeklySchedules.find((s) => s.dayOfWeek === dow);
      const o = overrides.find((x) => x.employeeId === e.id && dbDateToYmd(x.targetDate) === ymd);
      cells[ymd] = {
        weekly: w ? (w.isWeeklyRestDay ? "REST" : w.shiftTemplateId ? `S:${w.shiftTemplateId}` : "CLEAR") : "CLEAR",
        override: o ? (o.isRestDay ? "REST" : o.shiftTemplateId ? `S:${o.shiftTemplateId}` : "CLEAR") : null,
        note: o?.note ?? null,
      };
    }
    return { id: e.id, name: `${e.firstName} ${e.lastName}`, code: e.employeeCode, branchName: e.branch?.name ?? null, cells };
  });

  return (
    <PulseHrShell fullName={session.fullName} role={session.role} orgName={org?.name ?? "Organization"} headcount={headcount} attendanceCount={attendanceCount}>
      <RosterGrid
        weekStart={weekStart}
        days={days}
        employees={rows}
        shifts={shifts}
        branches={branches}
        branchId={sp.branch ?? ""}
        lockedDates={lockedDates}
      />
    </PulseHrShell>
  );
}
