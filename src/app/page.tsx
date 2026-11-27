import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { canViewCompensation } from "@/server/modules/auth/rbac";
import { Navbar } from "@/components/Navbar";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const [org, employees] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.employee.findMany({
      where: { organizationId: session.organizationId },
      include: {
        department: true,
        branch: true,
        weeklySchedules: { include: { shiftTemplate: true } },
      },
      orderBy: { employeeCode: "asc" },
    }),
  ]);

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
              Patch 03 Active • Signed Session & RBAC Enforced
            </span>
            <h1 className="text-xl font-bold text-gray-900 mt-1">
              Welcome back, {session.fullName}
            </h1>
            <p className="text-sm text-gray-600">
              Industry Profile: <span className="font-medium">{org?.industry}</span> • Timezone: {org?.timezone}
            </p>
          </div>
          <div className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-2 rounded-lg">
            Compensation visibility: <strong>{session.role === "SUPER_ADMIN" || session.role === "HR_MANAGER" ? "All Staff (Admin/HR)" : "Restricted (Own Salary Only)"}</strong>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Workforce & Custom Shift Profiles ({employees.length})</h2>
            <span className="text-xs text-gray-500">RBAC Protected Directory</span>
          </div>
          <div className="divide-y divide-gray-100">
            {employees.map((emp) => {
              const restDay = emp.weeklySchedules.find((s) => s.isWeeklyRestDay)?.dayOfWeek ?? "NONE";
              const primaryShift = emp.weeklySchedules.find((s) => s.shiftTemplate)?.shiftTemplate?.name ?? "Custom";
              const showPay = canViewCompensation(session, emp.id);

              return (
                <div key={emp.id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-gray-900">
                      {emp.firstName} {emp.lastName}{" "}
                      <span className="text-xs font-normal text-gray-500">
                        ({emp.employeeCode} • Bio ID: {emp.biometricUserId})
                      </span>
                    </p>
                    <p className="text-sm text-gray-600">
                      {emp.jobTitle} • {emp.department?.name} • {emp.branch?.name}
                    </p>
                  </div>
                  <div className="text-right text-xs space-y-1">
                    <div className="font-medium text-brand-plum">{primaryShift}</div>
                    <div className="text-gray-500">
                      Rest Day: <span className="font-semibold text-gray-700">{restDay}</span> •{" "}
                      {showPay ? (
                        <span className="font-semibold text-gray-800">Base: ETB {emp.baseSalaryEtb.toLocaleString()}</span>
                      ) : (
                        <span className="italic text-gray-400">Salary Masked (RBAC)</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
