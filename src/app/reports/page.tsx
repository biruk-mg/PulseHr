import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { PulseHrShell } from "@/components/PulseHrShell";
import { ReportsAndPolicyView } from "@/components/ReportsAndPolicyView";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const canManagePolicy = ["SUPER_ADMIN", "HR_MANAGER"].includes(session.role);
  const isManager = ["SUPER_ADMIN", "HR_MANAGER", "BRANCH_MANAGER", "DEPARTMENT_MANAGER"].includes(
    session.role
  );

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 7);

  const [org, branches, departments, employees, weekAttendance, latestPayslips] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.branch.findMany({
      where: { organizationId: session.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.department.findMany({
      where: { organizationId: session.organizationId },
      select: { id: true, name: true, branchId: true },
      orderBy: { name: "asc" },
    }),
    prisma.employee.findMany({
      where: {
        organizationId: session.organizationId,
        ...(isManager ? {} : { id: session.userId }),
      },
      include: {
        branch: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
      },
      orderBy: { employeeCode: "asc" },
    }),
    prisma.attendanceRecord.findMany({
      where: {
        employee: { organizationId: session.organizationId },
        workDate: { gte: sevenDaysAgo },
      },
    }),
    prisma.payslip.findMany({
      where: {
        payrollRun: { organizationId: session.organizationId },
        ...(isManager ? {} : { employeeId: session.userId }),
      },
      include: {
        payrollRun: { select: { periodMonth: true } },
        employee: {
          select: {
            employeeCode: true,
            firstName: true,
            lastName: true,
            jobTitle: true,
            branchId: true,
            departmentId: true,
            branch: { select: { name: true } },
            department: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
  ]);

  const weeklyRows = employees.map((emp) => {
    const recs = weekAttendance.filter((a) => a.employeeId === emp.id);
    const presentDays = recs.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
    const lateDays = recs.filter((a) => (a.lateMinutes || 0) > 0).length;
    const lateMinutes = recs.reduce((s, a) => s + (a.lateMinutes || 0), 0);
    const absentDays = recs.filter((a) => a.status === "ABSENT").length;
    const workedHours = Number(
      (recs.reduce((s, a) => s + (a.workedMinutes || 0), 0) / 60).toFixed(1)
    );

    return {
      employeeCode: emp.employeeCode,
      fullName: emp.firstName + " " + emp.lastName,
      jobTitle: emp.jobTitle,
      branchId: emp.branchId || "",
      branchName: emp.branch?.name || "",
      departmentId: emp.departmentId || "",
      departmentName: emp.department?.name || "",
      presentDays,
      lateDays,
      lateMinutes,
      absentDays,
      workedHours,
    };
  });

  return (
    <PulseHrShell
      fullName={session.fullName}
      role={session.role}
      orgName={org?.name ?? "Organization"}
      headcount={employees.length}
      attendanceCount={weekAttendance.length}
    >
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Weekly & Monthly Reports
        </h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Filter by location or department • Attendance, late minutes, absence & salary reports
        </p>
      </div>

      <ReportsAndPolicyView
        canManagePolicy={canManagePolicy}
        initialPolicy={{
          gracePeriodMinutes: org?.gracePeriodMinutes ?? 10,
          deductLateMinutes: org?.deductLateMinutes ?? false,
          deductAbsentDays: org?.deductAbsentDays ?? true,
          overtimeEnabled: org?.overtimeEnabled ?? true,
        }}
        branches={branches}
        departments={departments.map((d) => ({
          id: d.id,
          name: d.name,
          branchId: (d as { branchId?: string | null }).branchId || undefined,
        }))}
        weeklyRows={weeklyRows}
        monthlyPayslips={latestPayslips.map((p) => ({
          id: p.id,
          periodMonth: p.payrollRun.periodMonth,
          employeeCode: p.employee.employeeCode,
          fullName: p.employee.firstName + " " + p.employee.lastName,
          jobTitle: p.employee.jobTitle,
          branchId: p.employee.branchId || "",
          branchName: p.employee.branch?.name || "",
          departmentId: p.employee.departmentId || "",
          departmentName: p.employee.department?.name || "",
          baseSalaryEtb: p.baseSalaryEtb,
          allowancesEtb: p.allowancesEtb,
          overtimePayEtb: p.overtimePayEtb,
          serviceChargePayEtb: p.serviceChargePayEtb,
          lateMinutesCount: p.lateMinutesCount,
          absentDaysCount: p.absentDaysCount,
          lateDeductionEtb: p.lateDeductionEtb,
          absenceDeductionEtb: p.absenceDeductionEtb,
          incomeTaxEtb: p.incomeTaxEtb,
          employeePensionEtb: p.employeePensionEtb,
          netPayEtb: p.netPayEtb,
        }))}
      />
    </PulseHrShell>
  );
}
