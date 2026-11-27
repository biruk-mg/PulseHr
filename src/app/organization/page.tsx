import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { PulseHrShell } from "@/components/PulseHrShell";
import { OrgSetupManager } from "@/components/OrgSetupManager";

export const dynamic = "force-dynamic";

function toMins(hhmm: string): number {
  const parts = hhmm.split(":").map(Number);
  return (parts[0] || 0) * 60 + (parts[1] || 0);
}

export default async function OrganizationPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const canManage = ["SUPER_ADMIN", "HR_MANAGER"].includes(session.role);
  const isSuperAdmin = session.role === "SUPER_ADMIN";

  const [org, headcount, branches, departments, shifts, clientOrgs] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.employee.count({ where: { organizationId: session.organizationId } }),
    prisma.branch.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { name: "asc" },
    }),
    prisma.department.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { name: "asc" },
    }),
    prisma.shiftTemplate.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { name: "asc" },
    }),
    isSuperAdmin
      ? prisma.organization.findMany({
          orderBy: { createdAt: "desc" },
          include: {
            _count: {
              select: {
                employees: true,
                branches: true,
                departments: true,
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const safeShifts = shifts.map((s) => {
    const segs = Array.isArray(s.segments)
      ? (s.segments as Array<{ start?: string; end?: string; isOvernight?: boolean }>)
      : [];
    const first = segs[0] ?? {};
    const startTime = String(first.start ?? "08:00");
    const endTime = String(first.end ?? "17:00");
    const isOvernight = Boolean(first.isOvernight ?? s.crossesMidnight);
    let endM = toMins(endTime);
    const startM = toMins(startTime);
    if (isOvernight || endM <= startM) endM += 24 * 60;
    const breakMinutes = Math.max(0, endM - startM - Number(s.expectedWorkMins ?? 0));

    return {
      id: String(s.id),
      name: String(s.name ?? ""),
      startTime,
      endTime,
      breakMinutes,
      graceMinutes: Number(s.gracePeriodMinutes ?? 0),
      isOvernight,
      branchId: (s as { branchId?: string | null }).branchId ?? null,
    };
  });

  const enrichedBranches = branches.map((b) => ({
    id: String(b.id),
    name: String(b.name ?? ""),
    code: String(b.location ?? "UNIT"),
    address: b.location ? String(b.location) : null,
    departments: departments
      .filter((d) => d.branchId === b.id)
      .map((d) => ({
        id: String(d.id),
        name: String(d.name ?? ""),
        branchId: d.branchId ? String(d.branchId) : null,
      })),
    shifts: safeShifts.filter((s) => s.branchId === b.id),
  }));

  const safeClientOrgs = clientOrgs.map((co) => ({
    id: String(co.id),
    name: String(co.name ?? ""),
    slug: String(co.slug ?? ""),
    industry: String(co.industry ?? ""),
    _count: {
      employees: Number(co._count?.employees ?? 0),
      branches: Number(co._count?.branches ?? 0),
      departments: Number(co._count?.departments ?? 0),
    },
  }));

  return (
    <PulseHrShell
      fullName={String(session.fullName ?? "")}
      role={String(session.role ?? "")}
      orgName={String(org?.name ?? "Organization")}
      headcount={Number(headcount ?? 0)}
      attendanceCount={0}
    >
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Locations, Departments & Shifts
        </h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Onboard clients, configure location-specific departments & shifts, and manage schedules
        </p>
      </div>

      <OrgSetupManager
        canManage={Boolean(canManage)}
        isSuperAdmin={Boolean(isSuperAdmin)}
        branches={enrichedBranches}
        shifts={safeShifts}
        clientOrgs={safeClientOrgs}
        currentOrgId={String(session.organizationId ?? "")}
      />
    </PulseHrShell>
  );
}
