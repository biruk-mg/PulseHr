import Link from "next/link";
import { redirect } from "next/navigation";
import { Fingerprint, Wallet } from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { canViewCompensation } from "@/server/modules/auth/rbac";
import { Navbar } from "@/components/Navbar";
import { WorkforceManager } from "@/components/WorkforceManager";

export const dynamic = "force-dynamic";

export default async function WorkspacePage() {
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
              PulseHr Workspace • Custom Shifts, Attendance & Ethiopian Payroll
            </span>
            <h1 className="text-xl font-bold text-gray-900 mt-1">
              Welcome back, {session.fullName}
            </h1>
            <p className="text-sm text-gray-600">
              Industry Profile: <span className="font-medium">{org?.industry}</span> • Timezone: {org?.timezone}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/attendance"
              className="px-4 py-2 rounded-lg border border-gray-300 hover:bg-gray-50 text-gray-800 text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <Fingerprint className="w-4 h-4 text-brand-plum" />
              Attendance & OT
            </Link>
            <Link
              href="/payroll"
              className="px-4 py-2 rounded-lg bg-brand-plum hover:bg-brand-plumHover text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <Wallet className="w-4 h-4 text-brand-amber" />
              Ethiopian Payroll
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
