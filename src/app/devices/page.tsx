import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentSession } from "@/server/modules/auth/session";
import { isKeyHash } from "@/server/modules/biometric/device-auth";
import { PulseHrShell } from "@/components/PulseHrShell";
import { DevicesManager } from "@/components/DevicesManager";

export const dynamic = "force-dynamic";

export default async function DevicesPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPER_ADMIN" && session.role !== "HR_MANAGER") redirect("/workspace");

  const [org, headcount, attendanceCount, devices, branches] = await Promise.all([
    prisma.organization.findUnique({ where: { id: session.organizationId } }),
    prisma.employee.count({ where: { organizationId: session.organizationId } }),
    prisma.attendanceRecord.count({ where: { employee: { organizationId: session.organizationId } } }),
    prisma.biometricDevice.findMany({
      where: { organizationId: session.organizationId, NOT: { serialNumber: { startsWith: "MANUAL-" } } },
      include: { branch: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.branch.findMany({
      where: { organizationId: session.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <PulseHrShell
      fullName={session.fullName}
      role={session.role}
      orgName={org?.name ?? "Organization"}
      headcount={headcount}
      attendanceCount={attendanceCount}
    >
      <DevicesManager
        branches={branches}
        devices={devices.map((d) => ({
          id: d.id,
          serialNumber: d.serialNumber,
          deviceName: d.deviceName,
          branchName: d.branch?.name ?? null,
          lastHeartbeat: d.lastHeartbeat ? d.lastHeartbeat.toISOString() : null,
          hasKey: isKeyHash(d.apiKeyHash),
        }))}
      />
    </PulseHrShell>
  );
}
