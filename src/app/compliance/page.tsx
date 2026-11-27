import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { PulseHrShell } from "@/components/PulseHrShell";
import { ComplianceConsole } from "@/components/ComplianceConsole";

export const dynamic = "force-dynamic";

export default async function CompliancePage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const isManager = ["SUPER_ADMIN", "HR_MANAGER", "BRANCH_MANAGER", "DEPARTMENT_MANAGER"].includes(
    session.role
  );

  const [org, employees, leaves, certs, audits] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.employee.findMany({
      where: { organizationId: session.organizationId },
      select: {
        id: true,
        employeeCode: true,
        firstName: true,
        lastName: true,
        jobTitle: true,
      },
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
    prisma.healthCertificate.findMany({
      where: { organizationId: session.organizationId },
      include: {
        employee: {
          select: { id: true, employeeCode: true, firstName: true, lastName: true, jobTitle: true },
        },
      },
      orderBy: { expiresAt: "asc" },
    }),
    isManager
      ? prisma.auditLog.findMany({
          where: { organizationId: session.organizationId },
          orderBy: { createdAt: "desc" },
          take: 40,
        })
      : Promise.resolve([]),
  ]);

  return (
    <PulseHrShell
      fullName={session.fullName}
      role={session.role}
      orgName={org?.name ?? "Organization"}
      headcount={employees.length}
      attendanceCount={leaves.filter((l) => l.status === "PENDING").length}
    >
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Leave, Health Certificates & Audit Logs
        </h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Time-off approvals, food-handler / health certificate tracking & accountability logs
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
        initialCerts={certs.map((c) => ({
          ...c,
          issuedDate: c.issuedDate.toISOString(),
          expiresAt: c.expiresAt.toISOString(),
        }))}
        initialAudits={audits.map((a) => ({
          ...a,
          createdAt: a.createdAt.toISOString(),
        })) as any}
      />
    </PulseHrShell>
  );
}
