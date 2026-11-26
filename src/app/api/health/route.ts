import { prisma } from "@/server/db/prisma";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const start = Date.now();
    const [orgCount, employeeCount] = await Promise.all([
      prisma.organization.count(),
      prisma.employee.count(),
    ]);
    const dbLatencyMs = Date.now() - start;

    return ok({
      status: "healthy",
      patch: "02",
      database: "neon-postgresql",
      dbLatencyMs,
      seededOrganizations: orgCount,
      seededEmployees: employeeCount,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
