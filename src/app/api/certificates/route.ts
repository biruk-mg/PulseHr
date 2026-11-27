import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireMinRole, requireSession } from "@/server/modules/auth/rbac";
import { recordAuditLog } from "@/server/modules/audit/logger";
import { handleApiError, ok } from "@/server/shared/http";

export const dynamic = "force-dynamic";

const createCertSchema = z.object({
  employeeId: z.string().min(1),
  certificateNo: z.string().min(2),
  issuingAuthority: z.string().min(2).default("AAFDA / Addis Ababa Health Bureau"),
  issuedDate: z.string().min(4),
  expiresAt: z.string().min(4),
});

export async function GET() {
  try {
    const session = await requireSession();
    const certs = await prisma.healthCertificate.findMany({
      where: { organizationId: session.organizationId },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            jobTitle: true,
          },
        },
      },
      orderBy: { expiresAt: "asc" },
    });
    return ok(certs);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMinRole("HR_MANAGER");
    const body = await request.json();
    const parsed = createCertSchema.parse(body);

    const expiresDate = new Date(parsed.expiresAt);
    const now = new Date();
    const daysLeft = (expiresDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    const status = daysLeft < 0 ? "EXPIRED" : daysLeft <= 30 ? "EXPIRING_SOON" : "ACTIVE";

    const created = await prisma.healthCertificate.create({
      data: {
        organizationId: session.organizationId,
        employeeId: parsed.employeeId,
        certificateNo: parsed.certificateNo.trim().toUpperCase(),
        issuingAuthority: parsed.issuingAuthority.trim(),
        issuedDate: new Date(parsed.issuedDate),
        expiresAt: expiresDate,
        status,
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            jobTitle: true,
          },
        },
      },
    });

    await recordAuditLog({
      organizationId: session.organizationId,
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "HEALTH_CERT_RECORDED",
      entityType: "HealthCertificate",
      entityId: created.id,
      details: `Cert ${created.certificateNo} (${status}) for ${created.employee.firstName} ${created.employee.lastName}`,
    });

    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
