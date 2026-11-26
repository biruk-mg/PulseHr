import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let employees: Awaited<ReturnType<typeof prisma.employee.findMany>> = [];
  let dbConnected = false;

  try {
    employees = await prisma.employee.findMany({
      include: { department: true, branch: true, weeklySchedules: { include: { shiftTemplate: true } } },
      orderBy: { employeeCode: "asc" },
    });
    dbConnected = true;
  } catch {
    dbConnected = false;
  }

  return (
    <main className="min-h-screen p-8 max-w-6xl mx-auto">
      <div className="bg-brand-plum text-white rounded-2xl p-6 mb-8 flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-amber">
            Patch 02 • Multi-Industry Schema & Custom Per-Employee Shifts
          </span>
          <h1 className="text-2xl font-bold mt-1">RippleSync HRIS Workspace</h1>
          <p className="text-sm text-white/75 mt-1">
            Configured for Restaurants, Hotels & Corporate Offices • Neon PostgreSQL
          </p>
        </div>
        <div className="text-right">
          <span
            className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
              dbConnected ? "bg-emerald-500/20 text-emerald-200" : "bg-amber-500/20 text-amber-200"
            }`}
          >
            {dbConnected ? `Neon DB Connected (${employees.length} Staff)` : "Awaiting .env Neon URL"}
          </span>
        </div>
      </div>

      {!dbConnected ? (
        <div className="bg-white border border-amber-300 rounded-xl p-6 text-sm text-gray-700 space-y-2">
          <p className="font-semibold text-gray-900">Next Step: Connect your Neon PostgreSQL Database</p>
          <p>1. Copy <code>.env.example</code> to <code>.env</code> and paste your Neon <code>DATABASE_URL</code> and <code>DIRECT_URL</code>.</p>
          <p>2. Run <code>npm run db:push && npm run db:seed</code> in Bash, then refresh this page.</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Seeded Workforce & Custom Shift Profiles</h2>
            <span className="text-xs text-gray-500">Ethiopian Labour Proclamation Overtime Ready</span>
          </div>
          <div className="divide-y divide-gray-100">
            {employees.map((emp) => {
              const restDay = emp.weeklySchedules.find((s) => s.isWeeklyRestDay)?.dayOfWeek ?? "NONE";
              const primaryShift = emp.weeklySchedules.find((s) => s.shiftTemplate)?.shiftTemplate?.name ?? "Custom";
              return (
                <div key={emp.id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-gray-900">
                      {emp.firstName} {emp.lastName}{" "}
                      <span className="text-xs font-normal text-gray-500">({emp.employeeCode} • Bio ID: {emp.biometricUserId})</span>
                    </p>
                    <p className="text-sm text-gray-600">
                      {emp.jobTitle} • {emp.department?.name} • {emp.branch?.name}
                    </p>
                  </div>
                  <div className="text-right text-xs space-y-1">
                    <div className="font-medium text-brand-plum">{primaryShift}</div>
                    <div className="text-gray-500">
                      Rest Day: <span className="font-semibold text-gray-700">{restDay}</span> • Base: ETB {emp.baseSalaryEtb.toLocaleString()}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </main>
  );
}
