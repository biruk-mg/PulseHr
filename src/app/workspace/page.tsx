import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { canViewCompensation } from "@/server/modules/auth/rbac";
import { CommandCenterView } from "@/components/CommandCenterView";

export const dynamic = "force-dynamic";

export default async function WorkspacePage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const isManager = ["SUPER_ADMIN", "HR_MANAGER", "BRANCH_MANAGER", "DEPARTMENT_MANAGER"].includes(
    session.role
  );

  const org = await prisma.organization.findUnique({ where: { id: session.organizationId } });
  const branches = await prisma.branch.findMany({
      where: { organizationId: session.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  const departments = await prisma.department.findMany({
      where: { organizationId: session.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  const shifts = await prisma.shiftTemplate.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { createdAt: "asc" },
    });
  const employees = await prisma.employee.findMany({
      where: { organizationId: session.organizationId },
      include: {
        department: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        weeklySchedules: {
          include: { shiftTemplate: { select: { id: true, name: true } } },
        },
      },
      orderBy: { employeeCode: "asc" },
    });
  const recentAttendance = await prisma.attendanceRecord.findMany({
      where: isManager
        ? { employee: { organizationId: session.organizationId } }
        : { employeeId: session.userId },
      include: {
        employee: {
          select: {
            firstName: true,
            lastName: true,
            biometricUserId: true,
            jobTitle: true,
          },
        },
      },
      orderBy: [{ workDate: "desc" }, { updatedAt: "desc" }],
      take: 10,
    });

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

  const serializedAttendance = recentAttendance.map((r) => ({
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
    <CommandCenterView
      fullName={session.fullName}
      role={session.role}
      orgName={org?.name ?? "Organization"}
      industry={org?.industry ?? "HOSPITALITY"}
      timezone={org?.timezone ?? "Africa/Addis_Ababa"}
      branches={branches}
      departments={departments}
      initialShifts={shifts as any}
      initialEmployees={serializedEmployees as any}
      recentAttendance={serializedAttendance as any}
    />
  );
}
