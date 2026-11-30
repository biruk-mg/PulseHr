import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { PulseHrShell } from "@/components/PulseHrShell";
import { ComplianceConsole } from "@/components/ComplianceConsole";

export const dynamic = "force-dynamic";

export default async function LeavePage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const isManager = ["SUPER_ADMIN", "HR_MANAGER", "BRANCH_MANAGER", "DEPARTMENT_MANAGER"].includes(
    session.role
  );

  const [org, employees, leaves] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.employee.findMany({
      where: { organizationId: session.organizationId },
      select: { id: true, employeeCode: true, firstName: true, lastName: true, jobTitle: true },
      orderBy: { employeeCode: "asc" },
    }),
    prisma.leaveRequest.findMany({
      where: isManager
        ? { employee: { organizationId: session.organizationId } }
        : { employeeId: session.userId },
      include: {
        employee: {
          select: { id: true, employeeCode: true, firstName: true, lastName: true, jobTitle: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
  ]);

  return (
    <PulseHrShell
      fullName={session.fullName}
      role={session.role}
      orgName={org?.name ?? "Organization"}
      headcount={employees.length}
      attendanceCount={0}
    >
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Leave</h1>
        <p className="text-sm text-gray-600 mt-1">
          Approved leave counts as &ldquo;on leave&rdquo; instead of &ldquo;absent&rdquo; in attendance and payroll.
        </p>
      </div>

      <ComplianceConsole
        role={session.role}
        currentUserId={session.userId}
        employees={employees}
        initialLeaves={leaves.map((l) => ({
          id: l.id,
          employeeId: l.employeeId,
          leaveType: String(l.leaveType),
          startDate: l.startDate.toISOString(),
          endDate: l.endDate.toISOString(),
          daysCount: l.totalDays,
          reason: l.reason,
          status: String(l.status),
          employee: l.employee,
        }))}
      />
    </PulseHrShell>
  );
}
